-- BiBuru · Stock parado («Sin moverse») + colchón de contenido y modo descanso.
-- Solo añade: columnas nulas o con valor por defecto, una tabla nueva y una función de lectura.

-- ---------------------------------------------------------------- 1. Stock parado
-- Coste por unidad opcional (céntimos). null = «sin coste» (en los artículos se usa el coste del producto vinculado si lo tiene).
alter table public.tshirt_stocks add column unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents between 0 and 10000000);
alter table public.dtf_stocks    add column unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents between 0 and 10000000);
alter table public.stock_items   add column unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents between 0 and 10000000);

-- Para «última salida» por artículo: movimientos negativos (salidas a mano y de pedidos).
create index stock_movements_out_idx on public.stock_movements (workspace_id, item_key, moved_on desc) where delta < 0;

-- Artículos con existencias (> 0) y cuándo salió la última unidad (movimiento negativo, sea a mano o de un pedido).
-- Si nunca salió, `entered_on` = cuándo entró (alta del artículo o primer movimiento, lo que sea antes).
-- Prendas y DTF solo de negocios con Producción activa y, los DTF, solo los del catálogo (igual que la pantalla de Stock).
-- security invoker: RLS decide qué se ve.
create or replace function public.stock_idle(ws uuid, p_business uuid default null)
returns table (
  business_id uuid, item_key text, kind text, name text, variant text, quantity integer,
  unit_cost_cents integer, product_cost_cents integer, entered_on date, last_out_on date
)
language sql
stable
security invoker
set search_path = ''
as $$
  with biz as (
    select b.id, b.production_enabled from public.businesses b
    where b.workspace_id = ws and not b.archived and (p_business is null or b.id = p_business)
  ), items as (
    select t.business_id, 'tshirt|' || t.model || '|' || t.size as k, 'tshirt' as kind, t.model as name, t.size as variant, t.quantity,
           t.unit_cost_cents, null::integer as product_cost_cents, (t.created_at at time zone 'Europe/Madrid')::date as created_on
    from public.tshirt_stocks t join biz on biz.id = t.business_id and biz.production_enabled
    where t.workspace_id = ws and t.quantity > 0
    union all
    select d.business_id, 'dtf|' || d.name || '|' || d.variant, 'dtf', d.name, d.variant, d.quantity,
           d.unit_cost_cents, null, (d.created_at at time zone 'Europe/Madrid')::date
    from public.dtf_stocks d join biz on biz.id = d.business_id and biz.production_enabled
    where d.workspace_id = ws and d.quantity > 0
      and exists (select 1 from public.dtf_designs g where g.business_id = d.business_id and g.name = d.name and (g.kind = 'standalone') = (d.variant = 'UNICO'))
    union all
    select i.business_id, 'item|' || i.id, 'item', i.name, i.variant, i.quantity,
           i.unit_cost_cents,
           (select nullif(p.cost_cents, 0) from public.products p
             where p.workspace_id = ws and p.business_id = i.business_id
               and (case when i.product_id is not null then p.id = i.product_id else lower(btrim(p.name)) = lower(btrim(i.name)) end)
             order by (p.id = i.product_id) desc nulls last limit 1),
           (i.created_at at time zone 'Europe/Madrid')::date
    from public.stock_items i join biz on biz.id = i.business_id
    where i.workspace_id = ws and i.quantity > 0
  ), moves as (
    select m.business_id, m.item_key, max(m.moved_on) filter (where m.delta < 0) as last_out, min(m.moved_on) as first_move
    from public.stock_movements m
    where m.workspace_id = ws and (p_business is null or m.business_id = p_business)
      and m.item_key in (select k from items)
    group by 1, 2
  )
  select it.business_id, it.k, it.kind, it.name, it.variant, it.quantity, it.unit_cost_cents, it.product_cost_cents,
         least(it.created_on, coalesce(mv.first_move, it.created_on)), mv.last_out
  from items it left join moves mv on mv.business_id = it.business_id and mv.item_key = it.k;
$$;
revoke all on function public.stock_idle(uuid, uuid) from public, anon;
grant execute on function public.stock_idle(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- 2. Colchón de contenido
-- Objetivo de días cubiertos por delante (preferencia personal, como la disposición de Inicio).
alter table public.user_ui_prefs add column content_buffer_days smallint not null default 7 check (content_buffer_days between 1 and 60);

-- ---------------------------------------------------------------- 3. Modo descanso
-- Días u horas en que BiBuru no pide publicar: no cuentan como huecos, no hay avisos de redes y la Revisión no los cuenta.
-- Por PERSONA (RLS por user_id, como user_ui_prefs): descansar es de quien descansa; un socio del mismo espacio no lo ve ni lo cambia,
-- y los avisos son por persona. Horas «de pared» en la zona del perfil: null = todo el día (desde las 00:00 / hasta las 24:00).
create table public.rest_periods (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  starts_on     date not null,
  ends_on       date not null,
  start_time    time,
  end_time      time,
  note          text check (note is null or char_length(note) <= 120),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 366),
  check (starts_on < ends_on or start_time is null or end_time is null or end_time > start_time)
);
create index rest_periods_user_idx on public.rest_periods (user_id, workspace_id, ends_on);
create trigger rest_periods_set_updated_at before update on public.rest_periods for each row execute function public.set_updated_at();
alter table public.rest_periods enable row level security;
revoke all on public.rest_periods from anon, authenticated;
grant select, insert, update, delete on public.rest_periods to authenticated;
create policy rest_periods_own on public.rest_periods for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
