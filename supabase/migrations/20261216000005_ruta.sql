-- BiBuru · Ruta guiada y racha real (ver src/lib/ruta/).
-- Solo añade: una tabla por persona, dos columnas del perfil y dos funciones de lectura.
-- Al dueño no le cambia nada: el aviso de racha queda APAGADO en los perfiles que ya existen (las cuentas nuevas lo tienen encendido)
-- y solo se envía a quien ya tiene una ruta empezada (fila en ruta_progress).

-- ---------------------------------------------------------------- 1. Progreso de la ruta (por persona y espacio)
-- Como user_ui_prefs y rest_periods: la ruta y la racha son de quien las sigue; un socio del mismo espacio no las ve.
create table public.ruta_progress (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  route_id      text not null check (char_length(route_id) between 1 and 40),
  -- id de misión → día «de pared» (AAAA-MM-DD) en que se hizo (a mano o detectada sola). Cuenta para la racha ese día.
  missions      jsonb not null default '{}'::jsonb check (jsonb_typeof(missions) = 'object' and pg_column_size(missions) < 32000),
  -- id de misión → pasos de su guía marcados (índices). Solo comodidad: no cuenta para la racha.
  steps         jsonb not null default '{}'::jsonb check (jsonb_typeof(steps) = 'object' and pg_column_size(steps) < 32000),
  best_streak   integer not null default 0 check (best_streak between 0 and 100000),
  started_on    date not null default current_date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, workspace_id)
);
create index ruta_progress_ws_idx on public.ruta_progress (workspace_id);
create trigger ruta_progress_set_updated_at before update on public.ruta_progress for each row execute function public.set_updated_at();
alter table public.ruta_progress enable row level security;
revoke all on public.ruta_progress from anon, authenticated;
grant select, insert, update, delete on public.ruta_progress to authenticated;
create policy ruta_progress_own on public.ruta_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));

-- ---------------------------------------------------------------- 2. Aviso «tu racha está en peligro»
-- Existentes: apagado (al dueño no le llega nada nuevo). Nuevas: encendido por defecto (se puede apagar en Ajustes → Avisos).
alter table public.profiles add column streak_alert_enabled boolean not null default false;
alter table public.profiles alter column streak_alert_enabled set default true;
alter table public.profiles add column streak_alert_time time not null default '20:30';

-- ---------------------------------------------------------------- 3. Días con actividad (racha)
-- Días «de pared» en la zona `p_tz` en que la persona apuntó algo: pedido, gasto, nota, captura, publicación o tarea completada.
-- security invoker: con sesión, RLS decide; el cron (clave de servicio) la llama para cada persona.
create or replace function public.ruta_activity_days(ws uuid, p_user uuid, p_since date, p_tz text default 'Europe/Madrid')
returns table (day date)
language sql
stable
security invoker
set search_path = ''
as $$
  with lim as (select (p_since::timestamp at time zone p_tz) as ts)
  select distinct x.d from (
    select (o.created_at at time zone p_tz)::date as d from public.orders o, lim
      where o.workspace_id = ws and o.user_id = p_user and o.created_at >= lim.ts
    union all
    select (e.created_at at time zone p_tz)::date from public.expenses e, lim
      where e.workspace_id = ws and e.user_id = p_user and e.created_at >= lim.ts
    union all
    select (n.created_at at time zone p_tz)::date from public.notes n, lim
      where n.workspace_id = ws and n.user_id = p_user and n.created_at >= lim.ts
    union all
    select (i.captured_at at time zone p_tz)::date from public.inbox_items i, lim  -- cuándo se apuntó en el dispositivo (sin conexión también)
      where i.workspace_id = ws and i.user_id = p_user and i.captured_at >= lim.ts
    union all
    select (s.created_at at time zone p_tz)::date from public.social_posts s, lim
      where s.workspace_id = ws and s.user_id = p_user and s.created_at >= lim.ts
    union all
    select (t.completed_at at time zone p_tz)::date from public.tasks t, lim
      where t.workspace_id = ws and t.user_id = p_user and t.status = 'done' and t.completed_at >= lim.ts
  ) x
  order by 1;
$$;
revoke all on function public.ruta_activity_days(uuid, uuid, date, text) from public, anon;
grant execute on function public.ruta_activity_days(uuid, uuid, date, text) to authenticated, service_role;

-- ---------------------------------------------------------------- 4. Hechos para las misiones automáticas
-- Recuentos del espacio (y de la persona en lo que es personal: avisos y huchas, por su RLS). security invoker.
create or replace function public.ruta_facts(ws uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'notes',            (select count(*) from public.notes where workspace_id = ws),
    'goals',            (select count(*) from public.goals where workspace_id = ws),
    'products',         (select count(*) from public.products where workspace_id = ws),
    'products_priced',  (select count(*) from public.products where workspace_id = ws and price_cents > 0),
    'products_margin',  (select count(*) from public.products where workspace_id = ws and cost_cents > 0 and price_cents > cost_cents),
    'expenses',         (select count(*) from public.expenses where workspace_id = ws),
    'expenses_30d',     (select count(*) from public.expenses where workspace_id = ws and created_at >= now() - interval '30 days'),
    'channel_fees',     (select count(*) from public.channel_fees where workspace_id = ws),
    'payment_note',     (select count(*) from public.businesses where workspace_id = ws and not archived and coalesce(btrim(payment_note), '') <> ''),
    'social_accounts',  (select count(*) from public.social_accounts where workspace_id = ws),
    'social_posts',     (select count(*) from public.social_posts where workspace_id = ws and status <> 'error'),
    'social_posts_published', (select count(*) from public.social_posts where workspace_id = ws and status = 'publicada'),
    'orders',           (select count(*) from public.orders where workspace_id = ws and status <> 'cancelado'),
    'orders_paid',      (select count(*) from public.orders where workspace_id = ws and status <> 'cancelado' and paid_cents > 0),
    'orders_30d',       (select count(*) from public.orders where workspace_id = ws and status <> 'cancelado' and order_date >= current_date - 30),
    'customers',        (select count(distinct lower(btrim(customer))) from public.orders where workspace_id = ws and status <> 'cancelado' and coalesce(btrim(customer), '') <> ''),
    'incomes',          (select count(*) from public.incomes where workspace_id = ws),
    'reviews',          (select count(*) from public.reviews where workspace_id = ws and reviewed_at is not null),
    'events',           (select count(*) from public.events where workspace_id = ws),
    'saved_videos',     (select count(*) from public.saved_videos where workspace_id = ws),
    'stock',            (select (select count(*) from public.stock_items where workspace_id = ws)
                              + (select count(*) from public.tshirt_stocks where workspace_id = ws)
                              + (select count(*) from public.dtf_stocks where workspace_id = ws)),
    'stock_min',        (select count(*) from public.stock_items where workspace_id = ws and min_quantity > 0),
    'reminded',         (select count(*) from public.orders where workspace_id = ws and last_reminder_at is not null),
    'push',             (select count(*) from public.push_subscriptions),
    'savings_jars',     (select count(*) from public.savings_jars where workspace_id = ws),
    'inbox',            (select count(*) from public.inbox_items where workspace_id = ws),
    'tasks_done',       (select count(*) from public.tasks where workspace_id = ws and status = 'done')
  );
$$;
revoke all on function public.ruta_facts(uuid) from public, anon;
grant execute on function public.ruta_facts(uuid) to authenticated, service_role;
