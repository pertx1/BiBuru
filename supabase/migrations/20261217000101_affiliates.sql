-- BiBuru · Afiliados: enlace bi-buru.vercel.app/r/<código>, mes gratis de Max para quien llega y comisión recurrente
-- por cada pago. Solo añade. Excepción deliberada a la convención por espacio: son datos de la PERSONA (RLS por `user_id`).
-- La app solo lee; escriben funciones `security definer` (hacerse afiliado, registrar quién llegó) y el servidor con la
-- clave de servicio (webhook de Stripe y panel del dueño). Los pagos a afiliados se hacen a mano (Bizum o transferencia).

-- ---------------------------------------------------------------- 1. Afiliados
create table public.affiliates (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null unique references auth.users (id) on delete cascade,
  code         text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{2,23}$'),
  percent_bp   integer not null default 3000 check (percent_bp between 0 and 10000),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'paused')),
  -- Cómo quiere cobrar (Bizum, IBAN…). Lo ve solo él y el dueño.
  payout_note  text check (payout_note is null or char_length(payout_note) <= 200),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger affiliates_set_updated_at before update on public.affiliates for each row execute function public.set_updated_at();
alter table public.affiliates enable row level security;
revoke all on public.affiliates from anon, authenticated;
grant select on public.affiliates to authenticated;
create policy affiliates_own on public.affiliates for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 2. Quién trajo a quién
create table public.referrals (
  id                uuid primary key default gen_random_uuid(),
  affiliate_id      uuid not null references public.affiliates (id) on delete cascade,
  referred_user_id  uuid not null unique references auth.users (id) on delete cascade,
  code              text not null,
  created_at        timestamptz not null default now()
);
create index referrals_affiliate_idx on public.referrals (affiliate_id);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;
-- El afiliado ve sus registros (solo ids: nunca correos) y cada persona ve si llegó por alguien.
create policy referrals_read on public.referrals for select to authenticated using (
  referred_user_id = (select auth.uid())
  or affiliate_id in (select a.id from public.affiliates a where a.user_id = (select auth.uid()))
);

-- ---------------------------------------------------------------- 3. Comisiones (una por factura pagada)
create table public.affiliate_commissions (
  id                 uuid primary key default gen_random_uuid(),
  affiliate_id       uuid not null references public.affiliates (id) on delete cascade,
  referral_id        uuid not null references public.referrals (id) on delete cascade,
  stripe_invoice_id  text not null unique check (char_length(stripe_invoice_id) <= 255),
  stripe_charge_id   text check (char_length(stripe_charge_id) <= 255),
  stripe_payment_intent_id text check (char_length(stripe_payment_intent_id) <= 255),
  amount_cents       integer not null check (amount_cents >= 0),
  commission_cents   integer not null check (commission_cents >= 0),
  currency           text not null default 'eur' check (char_length(currency) = 3),
  -- Cuándo se pagó la factura: la primera de cada referido abre los 12 meses con comisión (AFFILIATE_COMMISSION_MONTHS).
  paid_on            timestamptz not null default now(),
  status             text not null default 'pending' check (status in ('pending', 'paid', 'void')),
  paid_at            timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index affiliate_commissions_affiliate_idx on public.affiliate_commissions (affiliate_id);
create index affiliate_commissions_referral_idx on public.affiliate_commissions (referral_id, paid_on);
create index affiliate_commissions_charge_idx on public.affiliate_commissions (stripe_charge_id);
create index affiliate_commissions_pi_idx on public.affiliate_commissions (stripe_payment_intent_id);
create trigger affiliate_commissions_set_updated_at before update on public.affiliate_commissions for each row execute function public.set_updated_at();
alter table public.affiliate_commissions enable row level security;
revoke all on public.affiliate_commissions from anon, authenticated;
grant select on public.affiliate_commissions to authenticated;
create policy affiliate_commissions_own on public.affiliate_commissions for select to authenticated using (
  affiliate_id in (select a.id from public.affiliates a where a.user_id = (select auth.uid()))
);

-- ---------------------------------------------------------------- 4. Hacerse afiliado (cualquier cuenta; el dueño aprueba o no)
-- El código solo se puede cambiar mientras la solicitud está pendiente o rechazada; «cómo cobrar», siempre.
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
    insert into public.affiliates (user_id, code, payout_note) values (uid, v_code, v_note) returning * into a;
  elsif a.status in ('pending', 'rejected') then
    update public.affiliates set code = v_code, payout_note = v_note, status = 'pending' where user_id = uid returning * into a;
  else
    update public.affiliates set payout_note = v_note where user_id = uid returning * into a;
  end if;
  return a;
end;
$$;
revoke all on function public.affiliate_apply(text, text) from public, anon;
grant execute on function public.affiliate_apply(text, text) to authenticated;

-- ---------------------------------------------------------------- 5. Registrar quién llegó por un enlace (al entrar tras registrarse)
-- Solo cuentas nuevas (perfil de menos de 3 días), sin suscripción, una vez, con un afiliado aprobado y que no sea uno mismo.
create or replace function public.referral_claim(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  a public.affiliates;
begin
  if uid is null then return false; end if;
  if exists (select from public.referrals where referred_user_id = uid) then return false; end if;
  select * into a from public.affiliates where code = lower(btrim(coalesce(p_code, ''))) and status = 'approved';
  if not found or a.user_id = uid then return false; end if;
  if not exists (select from public.profiles p where p.user_id = uid and p.created_at > now() - interval '3 days') then return false; end if;
  if exists (select from public.subscriptions s where s.user_id = uid) then return false; end if;
  insert into public.referrals (affiliate_id, referred_user_id, code) values (a.id, uid, a.code) on conflict (referred_user_id) do nothing;
  return found;
end;
$$;
revoke all on function public.referral_claim(text) from public, anon;
grant execute on function public.referral_claim(text) to authenticated;

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.affiliates, public.referrals, public.affiliate_commissions to service_role;
  end if;
end $$;
