-- BiBuru · Facturación: la prueba gratis pasa a ser CON TARJETA y solo al elegir un plan de pago (16/12, decisión del dueño).
-- Solo añade. Ver src/lib/billing/trial.ts y docs/STRIPE.md.
--   · Básico/Pro/Max se pagan en Stripe Checkout con `trial_period_days` (15; 30 si llegó por un afiliado) y tarjeta obligatoria.
--     Al acabar la prueba, Stripe cobra solo. El plan Gratis no pide tarjeta ni tiene prueba.
--   · Se acaba la prueba automática SIN tarjeta («starter»: Max hasta el primer logro, y el mes de afiliado gratis): `billing_sync`
--     ya no concede ninguna nueva. Las que estaban en curso respetan su fecha (siguen en `billing_state.trial_ends_at`, que leen
--     `resolvePlan` y `billing_plan_of`), y la de «starter» se sigue terminando con el primer logro.
--   · Una sola prueba por persona: el webhook apunta `paid_trial_used_at` en cuanto Stripe crea una suscripción con prueba,
--     y el servidor no ofrece otra (tampoco a quien ya tuvo la antigua o ya se suscribió).

alter table public.billing_state add column if not exists paid_trial_used_at timestamptz;

create or replace function public.billing_sync()
returns public.billing_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  st  public.billing_state;
begin
  if uid is null then return null; end if;
  insert into public.billing_state (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.billing_state where user_id = uid for update;

  -- Prueba antigua de «starter» aún en curso: se termina con el primer logro (y la app lo celebra una vez).
  if st.trial_reason = 'starter' and st.first_win_at is null and st.trial_ends_at > now() and public.billing_has_win(uid) then
    update public.billing_state set first_win_at = now(), trial_ends_at = now() where user_id = uid returning * into st;
  end if;
  return st;
end;
$$;
revoke all on function public.billing_sync() from public, anon;
grant execute on function public.billing_sync() to authenticated;
