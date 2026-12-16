-- BiBuru · Tablón de marcas: comisión del 10 % a la MARCA al aceptar a un creador (16/12, decisión del dueño). Solo añade.
-- Ver src/lib/marketplace/fee.ts y docs/STRIPE.md.
--   · Publicar una oferta sigue siendo gratis (`listing_fee_cents` se queda en null).
--   · Con la facturación encendida (`billing_settings.live`), aceptar deja la solicitud en «awaiting_payment» con su comisión
--     (`fee_cents` = 10 % de `pay_cents`, mínimo 5 €; solo producto = 5 €). La marca la paga en Stripe Checkout (pago único);
--     el webhook la confirma con `marketplace_fee_paid` (idempotente) y solo entonces pasa a «accepted», se crea la colaboración
--     en el espacio del creador y se le avisa. El creador cobra su importe íntegro directamente de la marca, como antes.
--   · Mientras no se paga, la marca NO ve los enlaces del creador (link in bio y media kit): pasan a `brand_offer_application_links`,
--     que la marca solo lee con la solicitud aceptada (o con la facturación apagada, como hasta ahora).
--   · Con la facturación apagada, aceptar funciona como antes, sin comisión. El dueño de la app tampoco paga comisión.

-- ---------------------------------------------------------------- 1. Comisión en la solicitud
alter table public.brand_offer_applications
  add column if not exists fee_cents integer check (fee_cents is null or fee_cents >= 0),
  add column if not exists fee_status text check (fee_status is null or fee_status in ('due', 'paid', 'canceled')),
  add column if not exists fee_session_id text check (fee_session_id is null or char_length(fee_session_id) <= 255),
  add column if not exists fee_payment_intent text check (fee_payment_intent is null or char_length(fee_payment_intent) <= 255),
  add column if not exists fee_paid_cents integer check (fee_paid_cents is null or fee_paid_cents >= 0),
  add column if not exists fee_paid_at timestamptz;
create index if not exists brand_offer_applications_fee_idx on public.brand_offer_applications (fee_status) where fee_status is not null;

-- Nuevo estado «aceptada · pendiente de pago de la marca».
alter table public.brand_offer_applications drop constraint if exists brand_offer_applications_status_check;
alter table public.brand_offer_applications add constraint brand_offer_applications_status_check
  check (status in ('pending', 'awaiting_payment', 'accepted', 'rejected', 'withdrawn'));

-- 10 % del importe pactado (redondeado al céntimo), mínimo 5 €. Igual que `marketFeeCents` en TypeScript.
create or replace function public.marketplace_fee_cents(p_pay integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select greatest(500, round(greatest(coalesce(p_pay, 0), 0)::numeric * 1000 / 10000))::integer;
$$;
grant execute on function public.marketplace_fee_cents(integer) to authenticated;

-- ¿Se cobra? (copia de `billingLive()` que escribe el servidor) y ¿es el dueño de la app? Sin exponer la tabla.
create or replace function public.billing_is_live()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.live from public.billing_settings s where s.id), false);
$$;
revoke all on function public.billing_is_live() from public, anon;
grant execute on function public.billing_is_live() to authenticated;

create or replace function public.billing_is_owner(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p_user = any (s.owner_ids) from public.billing_settings s where s.id), false);
$$;
revoke all on function public.billing_is_owner(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 2. Aceptar / rechazar con comisión
create or replace function public.marketplace_decide(p_app uuid, p_accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_app public.brand_offer_applications;
  v_offer public.brand_offers;
  v_taken integer;
begin
  select * into v_app from public.brand_offer_applications where id = p_app;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into v_offer from public.brand_offers where id = v_app.offer_id for update;
  if v_offer.user_id is distinct from uid then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_app from public.brand_offer_applications where id = p_app for update;

  if p_accept then
    if v_app.status in ('accepted', 'awaiting_payment') then return v_app.status; end if;
    if v_app.status not in ('pending', 'rejected') then raise exception 'already_decided' using errcode = 'P0001'; end if;
    select count(*) into v_taken from public.brand_offer_applications
      where offer_id = v_offer.id and status in ('accepted', 'awaiting_payment');
    if v_taken >= v_offer.slots then raise exception 'no_slots' using errcode = 'P0001'; end if;
    if public.billing_is_live() and not public.billing_is_owner(uid) and v_app.fee_status is distinct from 'paid' then
      update public.brand_offer_applications
         set status = 'awaiting_payment', decided_at = now(), fee_cents = public.marketplace_fee_cents(v_offer.pay_cents), fee_status = 'due'
       where id = p_app;
      return 'awaiting_payment';
    end if;
    update public.brand_offer_applications set status = 'accepted', decided_at = now() where id = p_app;
    return 'accepted';
  end if;

  if v_app.status = 'rejected' then return 'rejected'; end if;
  if v_app.status not in ('pending', 'awaiting_payment') then raise exception 'already_decided' using errcode = 'P0001'; end if;
  update public.brand_offer_applications
     set status = 'rejected', decided_at = now(), fee_status = case when fee_status = 'due' then 'canceled' else fee_status end
   where id = p_app;
  return 'rejected';
end $$;
revoke all on function public.marketplace_decide(uuid, boolean) from public, anon;
grant execute on function public.marketplace_decide(uuid, boolean) to authenticated;

-- Pago de la comisión confirmado por Stripe (webhook, clave de servicio). Idempotente: un segundo aviso no cambia nada.
-- Si estaba «awaiting_payment», pasa a «accepted». Devuelve el estado (null = no existe).
create or replace function public.marketplace_fee_paid(p_app uuid, p_session text, p_payment_intent text, p_amount integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_app public.brand_offer_applications;
begin
  select * into v_app from public.brand_offer_applications where id = p_app for update;
  if not found then return null; end if;
  if v_app.fee_status = 'paid' then return v_app.status; end if;
  if coalesce(p_amount, 0) < coalesce(v_app.fee_cents, 0) then raise exception 'amount_mismatch' using errcode = 'P0001'; end if;
  update public.brand_offer_applications
     set fee_status = 'paid', fee_paid_at = now(), fee_paid_cents = p_amount,
         fee_session_id = coalesce(left(p_session, 255), fee_session_id), fee_payment_intent = left(p_payment_intent, 255),
         status = case when status = 'awaiting_payment' then 'accepted' else status end,
         decided_at = case when status = 'awaiting_payment' then now() else decided_at end
   where id = p_app
  returning status into v_app.status;
  return v_app.status;
end $$;
revoke all on function public.marketplace_fee_paid(uuid, text, text, integer) from public, anon, authenticated;

-- Plazas: las pendientes de pago también ocupan.
create or replace function public.marketplace_offer_counts(p_offers uuid[])
returns table (offer_id uuid, accepted integer, applied integer)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id,
         (select count(*)::int from public.brand_offer_applications a where a.offer_id = o.id and a.status in ('accepted', 'awaiting_payment')),
         (select count(*)::int from public.brand_offer_applications a where a.offer_id = o.id and a.status in ('pending', 'awaiting_payment', 'accepted'))
  from public.brand_offers o
  where o.id = any (p_offers)
    and (o.user_id = (select auth.uid())
         or (o.status = 'open' and exists (select 1 from public.brand_profiles b where b.id = o.brand_id and b.status = 'approved')));
$$;
revoke all on function public.marketplace_offer_counts(uuid[]) from public, anon;
grant execute on function public.marketplace_offer_counts(uuid[]) to authenticated;

-- ---------------------------------------------------------------- 3. Enlaces del creador (su contacto), aparte de la foto
create table public.brand_offer_application_links (
  application_id uuid primary key references public.brand_offer_applications (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bio            text check (bio is null or (bio ~ '^/@[a-z0-9._-]+$' and char_length(bio) <= 60)),
  kit            text check (kit is null or (kit ~ '^/@[a-z0-9._-]+/kit$' and char_length(kit) <= 60)),
  created_at     timestamptz not null default now()
);
alter table public.brand_offer_application_links enable row level security;
revoke all on public.brand_offer_application_links from anon, authenticated;
grant select on public.brand_offer_application_links to authenticated;
grant insert (application_id, bio, kit) on public.brand_offer_application_links to authenticated;
-- El creador ve los suyos; la marca, solo con la solicitud aceptada (pagada) o con la facturación apagada.
create policy brand_offer_application_links_select on public.brand_offer_application_links for select to authenticated using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.brand_offer_applications a join public.brand_offers o on o.id = a.offer_id
    where a.id = application_id and o.user_id = (select auth.uid())
      and (a.status = 'accepted' or not public.billing_is_live())
  )
);
create policy brand_offer_application_links_insert on public.brand_offer_application_links for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.brand_offer_applications a where a.id = application_id and a.user_id = (select auth.uid()))
);

-- Las solicitudes de antes: sus enlaces pasan a la tabla nueva (no se pierde nada) y salen de la foto que la marca ya ve.
insert into public.brand_offer_application_links (application_id, user_id, bio, kit)
select a.id, a.user_id,
       case when a.profile ->> 'bio' ~ '^/@[a-z0-9._-]+$' then a.profile ->> 'bio' end,
       case when a.profile ->> 'kit' ~ '^/@[a-z0-9._-]+/kit$' then a.profile ->> 'kit' end
  from public.brand_offer_applications a
 where (a.profile ? 'bio' or a.profile ? 'kit')
on conflict (application_id) do nothing;
update public.brand_offer_applications set profile = profile - 'bio' - 'kit' where profile ? 'bio' or profile ? 'kit';

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.brand_offer_application_links to service_role;
    grant execute on function public.marketplace_fee_paid(uuid, text, text, integer), public.billing_is_owner(uuid), public.billing_is_live() to service_role;
  end if;
end $$;
