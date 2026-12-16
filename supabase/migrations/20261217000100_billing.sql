-- BiBuru · Facturación (Stripe en la web) y pruebas de Max. Ver src/lib/billing/ y docs/STRIPE.md.
-- Solo añade. Excepción deliberada a la convención por espacio: el plan es de la PERSONA (como user_ui_prefs), así que
-- todo va con RLS por `user_id` y la app solo LEE. Escribe el servidor: el webhook de Stripe con la clave de servicio
-- y funciones `security definer` que deciden ellas mismas los valores (nadie puede darse días de prueba a mano).

-- ---------------------------------------------------------------- 1. Suscripciones (espejo de Stripe)
create table public.subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references auth.users (id) on delete cascade,
  plan                   text not null check (plan in ('basico', 'pro', 'max')),
  billing_interval       text not null check (billing_interval in ('month', 'year')),
  status                 text not null check (status in ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused')),
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  trial_end              timestamptz,
  founder                boolean not null default false,
  stripe_customer_id     text not null check (char_length(stripe_customer_id) <= 255),
  stripe_subscription_id text not null unique check (char_length(stripe_subscription_id) <= 255),
  stripe_price_id        text check (char_length(stripe_price_id) <= 255),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id);
create index subscriptions_customer_idx on public.subscriptions (stripe_customer_id);
create trigger subscriptions_set_updated_at before update on public.subscriptions for each row execute function public.set_updated_at();
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
create policy subscriptions_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 2. Estado de facturación por persona (prueba y cliente de Stripe)
create table public.billing_state (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text unique check (char_length(stripe_customer_id) <= 255),
  -- Prueba de Max: «starter» (empieza de cero, hasta su primer logro o 30 días) o «affiliate» (mes gratis por un enlace).
  trial_reason       text check (trial_reason in ('starter', 'affiliate')),
  trial_started_at   timestamptz,
  trial_ends_at      timestamptz,
  -- Primer logro (primer pedido o colaboración cobrada) y si ya se le enseñó la celebración.
  first_win_at       timestamptz,
  celebrated_at      timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger billing_state_set_updated_at before update on public.billing_state for each row execute function public.set_updated_at();
alter table public.billing_state enable row level security;
revoke all on public.billing_state from anon, authenticated;
grant select on public.billing_state to authenticated;
create policy billing_state_own on public.billing_state for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 3. Eventos de Stripe ya procesados (idempotencia del webhook)
create table public.stripe_events (
  id           text primary key check (char_length(id) <= 255),
  type         text not null check (char_length(type) <= 120),
  received_at  timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- ---------------------------------------------------------------- 4. Oferta Fundador: 100 plazas contadas en la base de datos
create table public.billing_counters (
  key   text primary key,
  used  integer not null default 0 check (used >= 0),
  cap   integer not null check (cap >= 0),
  check (used <= cap)
);
insert into public.billing_counters (key, used, cap) values ('founder', 0, 100);
alter table public.billing_counters enable row level security;
revoke all on public.billing_counters from anon, authenticated;

-- Una plaza por persona. Se reserva al abrir el pago; se confirma con la suscripción y se libera si el pago caduca sin hacerse.
create table public.founder_claims (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  claimed_at             timestamptz not null default now(),
  released_at            timestamptz,
  stripe_subscription_id text check (char_length(stripe_subscription_id) <= 255)
);
alter table public.founder_claims enable row level security;
revoke all on public.founder_claims from anon, authenticated;

-- Reserva atómica (un candado por persona + UPDATE condicionado: nunca más de `cap`). true = tiene plaza.
create or replace function public.claim_founder_seat(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare c public.founder_claims;
begin
  perform pg_advisory_xact_lock(hashtext('founder:' || p_user::text));
  select * into c from public.founder_claims where user_id = p_user;
  if found and c.released_at is null then return true; end if;
  update public.billing_counters set used = used + 1 where key = 'founder' and used < cap;
  if not found then return false; end if;
  insert into public.founder_claims (user_id) values (p_user)
    on conflict (user_id) do update set claimed_at = now(), released_at = null, stripe_subscription_id = null;
  return true;
end;
$$;

-- Libera la plaza si no llegó a pagar (checkout caducado). Una plaza confirmada no se libera.
create or replace function public.release_founder_seat(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('founder:' || p_user::text));
  update public.founder_claims set released_at = now()
    where user_id = p_user and released_at is null and stripe_subscription_id is null;
  if not found then return false; end if;
  update public.billing_counters set used = greatest(used - 1, 0) where key = 'founder';
  return true;
end;
$$;

create or replace function public.confirm_founder_seat(p_user uuid, p_subscription text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.founder_claims set stripe_subscription_id = p_subscription
    where user_id = p_user and released_at is null returning 1
  ) select exists (select from u);
$$;

-- Plazas que quedan (la portada de precios la enseña: sin datos personales).
create or replace function public.founder_seats_left()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select greatest(cap - used, 0) from public.billing_counters where key = 'founder'), 0);
$$;

revoke all on function public.claim_founder_seat(uuid) from public, anon, authenticated;
revoke all on function public.release_founder_seat(uuid) from public, anon, authenticated;
revoke all on function public.confirm_founder_seat(uuid, text) from public, anon, authenticated;
revoke all on function public.founder_seats_left() from public;
grant execute on function public.founder_seats_left() to anon, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.subscriptions, public.billing_state, public.stripe_events, public.billing_counters, public.founder_claims to service_role;
    grant execute on function public.claim_founder_seat(uuid), public.release_founder_seat(uuid), public.confirm_founder_seat(uuid, text), public.founder_seats_left() to service_role;
  end if;
end $$;

-- ---------------------------------------------------------------- 5. ¿Ya tiene su primer logro? (pedido cobrado o colaboración cobrada)
-- Pedidos de los espacios de la persona con algo cobrado. Si existe la tabla `collabs` con `paid_at`, también cuenta.
create or replace function public.billing_has_win(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v boolean;
begin
  select exists (
    select 1 from public.orders o
    where o.paid_cents > 0 and o.status <> 'cancelado'
      and o.workspace_id in (select m.workspace_id from public.workspace_members m where m.user_id = p_user)
  ) into v;
  if not v and to_regclass('public.collabs') is not null and exists (
    select from information_schema.columns where table_schema = 'public' and table_name = 'collabs' and column_name = 'paid_at'
  ) then
    execute 'select exists (select 1 from public.collabs c where c.paid_at is not null and c.workspace_id in '
         || '(select m.workspace_id from public.workspace_members m where m.user_id = $1))' into v using p_user;
  end if;
  return coalesce(v, false);
end;
$$;
revoke all on function public.billing_has_win(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 6. Sincronizar la prueba (la llama la app con la sesión)
-- Concede UNA vez la prueba que toque y termina la de «starter» con el primer logro. Los días van fijos aquí
-- (iguales que STARTER_TRIAL_MAX_DAYS y AFFILIATE_FREE_DAYS en src/lib/billing/plans.ts) para que nadie pueda pedir más.
-- El mes gratis de afiliado lo concede esta misma función en cuanto existe la tabla `referrals` (migración siguiente).
create or replace function public.billing_sync()
returns public.billing_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  st  public.billing_state;
  prof record;
  ref_at timestamptz;
begin
  if uid is null then return null; end if;
  insert into public.billing_state (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.billing_state where user_id = uid for update;

  -- Mes gratis por afiliado (gana a la de «starter»; se concede una vez).
  if st.trial_reason is distinct from 'affiliate' and to_regclass('public.referrals') is not null then
    execute 'select created_at from public.referrals where referred_user_id = $1' into ref_at using uid;
    if ref_at is not null and not exists (select from public.subscriptions s where s.user_id = uid) then
      update public.billing_state
        set trial_reason = 'affiliate', trial_started_at = now(),
            trial_ends_at = greatest(coalesce(st.trial_ends_at, ref_at), ref_at + interval '30 days')
        where user_id = uid returning * into st;
    end if;
  end if;

  -- Prueba de quien empieza de cero: desde que termina la bienvenida, hasta el primer logro o 30 días.
  if st.trial_started_at is null then
    select p.onboarded_at, p.onboarding ->> 'start' as start into prof from public.profiles p where p.user_id = uid;
    if prof.start = 'zero' and prof.onboarded_at is not null and not public.billing_has_win(uid) then
      update public.billing_state
        set trial_reason = 'starter', trial_started_at = now(), trial_ends_at = prof.onboarded_at + interval '30 days'
        where user_id = uid returning * into st;
    end if;
  end if;

  -- Primer logro durante la prueba de «starter»: se termina (y la app lo celebra una vez).
  if st.trial_reason = 'starter' and st.first_win_at is null and st.trial_ends_at > now() and public.billing_has_win(uid) then
    update public.billing_state set first_win_at = now(), trial_ends_at = now() where user_id = uid returning * into st;
  end if;
  return st;
end;
$$;
revoke all on function public.billing_sync() from public, anon;
grant execute on function public.billing_sync() to authenticated;

-- La persona ya ha visto la celebración del primer logro.
create or replace function public.billing_celebrated()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.billing_state set celebrated_at = now()
  where user_id = (select auth.uid()) and first_win_at is not null and celebrated_at is null;
$$;
revoke all on function public.billing_celebrated() from public, anon;
grant execute on function public.billing_celebrated() to authenticated;
