-- Gasto de IA de TODAS las cuentas en un periodo (micro-euros). Con el registro abierto, todas comparten
-- la misma clave de Gemini: el servidor lo usa para el tope global (AI_GLOBAL_MONTHLY_CENTS). Solo service_role.
create or replace function public.ai_spend_total(p_from timestamptz, p_to timestamptz default now())
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(u.cost_micros), 0)::bigint from public.ai_usage u where u.created_at >= p_from and u.created_at < p_to;
$$;
revoke execute on function public.ai_spend_total(timestamptz, timestamptz) from public, anon, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.ai_spend_total(timestamptz, timestamptz) to service_role;
  end if;
end $$;
