-- BiBuru · Afiliados automáticos de punta a punta (17/12). Solo añade (y cambia el valor por defecto y una comprobación).
--
-- · Alta al instante: `affiliate_apply` crea el afiliado ya «aprobado» (sin revisión). El dueño puede pausar a alguien
--   (`paused`) o rechazarlo (`rejected`) desde /afiliados#gestion, pero no hace falta. Las solicitudes pendientes se aprueban.
-- · Antifraude automático: nunca cuenta un referido con el mismo usuario o el mismo correo normalizado (`normalize_email`:
--   minúsculas, sin «+etiqueta» y, en Gmail, sin puntos); el webhook y el cron comprueban además el mismo cliente de Stripe
--   y la misma tarjeta (huella en `billing_fingerprints`).
-- · Estados de una comisión: `pending` (periodo de garantía, `available_at` = pago + AFFILIATE_HOLD_DAYS) → `available`
--   → `applied` (saldo a favor en su suscripción de BiBuru, customer balance de Stripe) o `paid` (transferencia de Stripe
--   Connect, opcional). `void` = anulada (reembolso, contracargo o autorreferido; `void_reason`).
-- · `affiliate_payouts`: cada abono o transferencia, reclamado en SQL antes de llamar a Stripe y con su id como clave de
--   idempotencia (un reintento nunca abona dos veces).

-- ---------------------------------------------------------------- 1. Alta automática
alter table public.affiliates alter column status set default 'approved';
update public.affiliates set status = 'approved' where status = 'pending';

alter table public.affiliates
  add column if not exists payout_method text not null default 'credit' check (payout_method in ('credit', 'connect')),
  add column if not exists connect_account_id text check (connect_account_id is null or char_length(connect_account_id) <= 255),
  add column if not exists connect_ready boolean not null default false;

-- ---------------------------------------------------------------- 2. Estados de las comisiones
alter table public.affiliate_commissions drop constraint if exists affiliate_commissions_status_check;
alter table public.affiliate_commissions add constraint affiliate_commissions_status_check
  check (status in ('pending', 'available', 'applied', 'paid', 'void'));
alter table public.affiliate_commissions
  add column if not exists available_at timestamptz,
  add column if not exists applied_at timestamptz,
  add column if not exists payout_id uuid,
  add column if not exists void_reason text check (void_reason is null or void_reason in ('refund', 'dispute', 'self_referral', 'manual'));
update public.affiliate_commissions set available_at = paid_on + interval '30 days' where available_at is null;
create index if not exists affiliate_commissions_due_idx on public.affiliate_commissions (status, available_at) where status in ('pending', 'available');

-- ---------------------------------------------------------------- 3. Abonos y transferencias
create table public.affiliate_payouts (
  id            uuid primary key default gen_random_uuid(),
  affiliate_id  uuid not null references public.affiliates (id) on delete cascade,
  method        text not null check (method in ('credit', 'connect')),
  amount_cents  integer not null check (amount_cents > 0),
  currency      text not null default 'eur' check (char_length(currency) = 3),
  status        text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  stripe_id     text check (stripe_id is null or char_length(stripe_id) <= 255),
  error         text check (error is null or char_length(error) <= 300),
  attempts      integer not null default 0,
  done_at       timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- Como mucho un abono en marcha por afiliado.
create unique index affiliate_payouts_one_pending on public.affiliate_payouts (affiliate_id) where status = 'pending';
create index affiliate_payouts_affiliate_idx on public.affiliate_payouts (affiliate_id, created_at desc);
create trigger affiliate_payouts_set_updated_at before update on public.affiliate_payouts for each row execute function public.set_updated_at();
alter table public.affiliate_payouts enable row level security;
revoke all on public.affiliate_payouts from anon, authenticated;
grant select on public.affiliate_payouts to authenticated;
create policy affiliate_payouts_own on public.affiliate_payouts for select to authenticated using (
  affiliate_id in (select a.id from public.affiliates a where a.user_id = (select auth.uid()))
);
alter table public.affiliate_commissions
  add constraint affiliate_commissions_payout_fk foreign key (payout_id) references public.affiliate_payouts (id) on delete set null;

-- ---------------------------------------------------------------- 4. Huellas de tarjeta (antifraude; solo servidor)
-- Stripe da la misma huella a la misma tarjeta en cualquier cliente: si quien llega paga con la tarjeta del afiliado,
-- la comisión se anula al madurar. No es un dato de la tarjeta (no permite cobrar nada).
create table public.billing_fingerprints (
  user_id     uuid not null references auth.users (id) on delete cascade,
  fingerprint text not null check (char_length(fingerprint) between 4 and 64),
  created_at  timestamptz not null default now(),
  primary key (user_id, fingerprint)
);
create index billing_fingerprints_fp_idx on public.billing_fingerprints (fingerprint);
alter table public.billing_fingerprints enable row level security;
revoke all on public.billing_fingerprints from anon, authenticated;

-- ---------------------------------------------------------------- 5. Correo normalizado (misma regla que `normalizeEmail` en TS)
create or replace function public.normalize_email(p text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := lower(btrim(coalesce(p, '')));
  local text;
  domain text;
begin
  if position('@' in v) = 0 then return v; end if;
  local := split_part(v, '@', 1);
  domain := split_part(v, '@', 2);
  local := split_part(local, '+', 1);
  if domain in ('gmail.com', 'googlemail.com') then
    local := replace(local, '.', '');
    domain := 'gmail.com';
  end if;
  return local || '@' || domain;
end;
$$;

-- ---------------------------------------------------------------- 6. Hacerse afiliado: al instante
-- Nuevo = «aprobado» con su código. Una solicitud antigua pendiente ya se aprobó arriba. Rechazado o en pausa: lo decidió
-- el dueño y no cambia (solo «cómo cobrar»). El código no se cambia una vez creado (los enlaces compartidos seguirían rotos).
create or replace function public.affiliate_apply(p_code text, p_note text default null)
returns public.affiliates
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  a public.affiliates;
begin
  if uid is null then raise exception 'sin sesión'; end if;
  if v_note is not null and char_length(v_note) > 200 then raise exception 'nota demasiado larga'; end if;
  select * into a from public.affiliates where user_id = uid for update;
  if not found then
    insert into public.affiliates (user_id, code, payout_note, status) values (uid, v_code, v_note, 'approved') returning * into a;
  else
    update public.affiliates set payout_note = coalesce(v_note, payout_note) where user_id = uid returning * into a;
  end if;
  return a;
end;
$$;
revoke all on function public.affiliate_apply(text, text) from public, anon;
grant execute on function public.affiliate_apply(text, text) to authenticated;

-- ---------------------------------------------------------------- 7. Registrar quién llegó (ahora también con el antifraude por correo)
create or replace function public.referral_claim(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  a public.affiliates;
  v_me text;
begin
  if uid is null then return false; end if;
  if exists (select from public.referrals where referred_user_id = uid) then return false; end if;
  select * into a from public.affiliates where code = lower(btrim(coalesce(p_code, ''))) and status = 'approved';
  if not found or a.user_id = uid then return false; end if;
  -- Mismo correo con otra cuenta (ana+2@…, a.na@gmail.com…): no cuenta.
  v_me := public.normalize_email((select u.email from auth.users u where u.id = uid));
  if v_me <> '' and v_me = public.normalize_email((select u.email from auth.users u where u.id = a.user_id)) then
    return false;
  end if;
  if not exists (select from public.profiles p where p.user_id = uid and p.created_at > now() - interval '3 days') then return false; end if;
  if exists (select from public.subscriptions s where s.user_id = uid) then return false; end if;
  insert into public.referrals (affiliate_id, referred_user_id, code) values (a.id, uid, a.code) on conflict (referred_user_id) do nothing;
  return found;
end;
$$;
revoke all on function public.referral_claim(text) from public, anon;
grant execute on function public.referral_claim(text) to authenticated;

-- ---------------------------------------------------------------- 8. Abonos: reclamar y cerrar (solo servidor)
-- Reclama un abono para un afiliado: si hay uno en marcha (fallo temporal antes), lo devuelve tal cual (mismo id = misma
-- clave de idempotencia en Stripe); si no, junta todas sus comisiones disponibles y sin abono y, si llegan a `p_min_cents`,
-- crea el abono y las ata a él. null = nada que abonar.
create or replace function public.affiliate_payout_claim(p_affiliate uuid, p_method text, p_min_cents integer)
returns public.affiliate_payouts
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.affiliate_payouts;
  total integer;
begin
  perform 1 from public.affiliates where id = p_affiliate for update;
  if not found then return null; end if;
  select * into p from public.affiliate_payouts where affiliate_id = p_affiliate and status = 'pending' limit 1;
  if found then
    update public.affiliate_payouts set attempts = attempts + 1 where id = p.id returning * into p;
    return p;
  end if;
  select coalesce(sum(commission_cents), 0)::int into total from public.affiliate_commissions
   where affiliate_id = p_affiliate and status = 'available' and payout_id is null;
  if total <= 0 or total < coalesce(p_min_cents, 1) then return null; end if;
  insert into public.affiliate_payouts (affiliate_id, method, amount_cents, attempts) values (p_affiliate, p_method, total, 1) returning * into p;
  update public.affiliate_commissions set payout_id = p.id
   where affiliate_id = p_affiliate and status = 'available' and payout_id is null;
  return p;
end;
$$;
revoke all on function public.affiliate_payout_claim(uuid, text, integer) from public, anon, authenticated;

-- Cierra un abono: bien = comisiones `applied` (saldo) o `paid` (transferencia); fallo permanente = se sueltan (vuelven a
-- estar disponibles para el siguiente intento); fallo temporal = sigue `pending` con el error (se reintenta con el mismo id).
create or replace function public.affiliate_payout_finish(p_payout uuid, p_result text, p_stripe_id text, p_error text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.affiliate_payouts;
begin
  select * into p from public.affiliate_payouts where id = p_payout for update;
  if not found or p.status <> 'pending' then return; end if;
  if p_result = 'done' then
    update public.affiliate_payouts set status = 'done', stripe_id = left(p_stripe_id, 255), error = null, done_at = now() where id = p.id;
    update public.affiliate_commissions
       set status = case when p.method = 'credit' then 'applied' else 'paid' end, applied_at = now(),
           paid_at = case when p.method = 'connect' then now() else paid_at end
     where payout_id = p.id and status = 'available';
  elsif p_result = 'failed' then
    update public.affiliate_payouts set status = 'failed', error = left(p_error, 300) where id = p.id;
    update public.affiliate_commissions set payout_id = null where payout_id = p.id and status = 'available';
  else
    update public.affiliate_payouts set error = left(p_error, 300) where id = p.id;
  end if;
end;
$$;
revoke all on function public.affiliate_payout_finish(uuid, text, text, text) from public, anon, authenticated;

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.affiliate_payouts, public.billing_fingerprints to service_role;
    grant execute on function public.normalize_email(text), public.affiliate_payout_claim(uuid, text, integer),
      public.affiliate_payout_finish(uuid, text, text, text) to service_role;
  end if;
end $$;
