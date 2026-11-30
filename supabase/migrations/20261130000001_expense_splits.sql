-- Gastos repartidos entre negocios por porcentajes + negocio «Gastos generales».
-- Un gasto sin reparto cuenta entero en su negocio (como antes). Con reparto, cuenta en cada negocio su parte
-- (porcentaje en puntos básicos: 10000 = 100 %); el céntimo que sobre al redondear va al negocio con más porcentaje.
-- Todas las cifras (stats_*) pasan a usar expense_shares, así Inicio, Estadísticas, Revisión y el conector cuadran.

create table public.expense_splits (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id),
  expense_id   uuid not null,
  business_id  uuid not null,
  percent_bp   integer not null check (percent_bp between 1 and 10000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (expense_id, business_id),
  foreign key (expense_id, workspace_id) references public.expenses (id, workspace_id) on delete cascade,
  foreign key (business_id, workspace_id) references public.businesses (id, workspace_id) on delete cascade
);
create index expense_splits_workspace_idx on public.expense_splits (workspace_id);
create index expense_splits_business_idx on public.expense_splits (business_id);
select public.apply_workspace_policies('expense_splits');

-- Los gastos recurrentes generados copian el reparto del gasto original.
create or replace function public.copy_expense_splits()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.recurring_parent_id is not null then
    insert into public.expense_splits (workspace_id, user_id, expense_id, business_id, percent_bp)
    select new.workspace_id, new.user_id, new.id, s.business_id, s.percent_bp
      from public.expense_splits s where s.expense_id = new.recurring_parent_id
    on conflict (expense_id, business_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger expenses_copy_splits after insert on public.expenses
  for each row execute function public.copy_expense_splits();

-- Parte de cada negocio en los gastos de un periodo (una fila por gasto y negocio).
create or replace function public.expense_shares(ws uuid, p_from date, p_to date)
returns table (expense_id uuid, business_id uuid, origin_business_id uuid, expense_date date, category_id uuid, amount_cents bigint, percent_bp integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.expense_id, x.business_id, x.origin, x.expense_date, x.category_id,
         (x.base + case when x.rn = 1 then x.amount - sum(x.base) over (partition by x.expense_id) else 0 end)::bigint,
         x.pct
  from (
    select e.id as expense_id, e.business_id as origin, e.expense_date, e.category_id, e.amount_cents::bigint as amount,
           coalesce(s.business_id, e.business_id) as business_id,
           coalesce(s.percent_bp, 10000) as pct,
           case when s.id is null then e.amount_cents::bigint
                else floor(e.amount_cents::numeric * s.percent_bp / sum(s.percent_bp) over (partition by e.id))::bigint end as base,
           row_number() over (partition by e.id order by coalesce(s.percent_bp, 10000) desc, coalesce(s.business_id, e.business_id)) as rn
    from public.expenses e
    left join public.expense_splits s on s.expense_id = e.id
    where e.workspace_id = ws and e.expense_date between p_from and p_to
  ) x;
$$;
revoke all on function public.expense_shares(uuid, date, date) from public, anon;
grant execute on function public.expense_shares(uuid, date, date) to authenticated;

create or replace function public.stats_totals(
  ws uuid, p_from date, p_to date, p_business uuid default null)
returns table (business_id uuid, income_cents bigint, expense_cents bigint, orders_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with o as (
    select business_id, sum(total_cents) as inc, count(*) as n
    from public.orders
    where workspace_id = ws and status <> 'cancelado'
      and order_date between p_from and p_to
      and (p_business is null or business_id = p_business)
    group by business_id
  ), i as (
    select business_id, sum(amount_cents) as inc
    from public.incomes
    where workspace_id = ws and income_date between p_from and p_to
      and (p_business is null or business_id = p_business)
    group by business_id
  ), e as (
    select business_id, sum(amount_cents)::bigint as exp
    from public.expense_shares(ws, p_from, p_to)
    where (p_business is null or business_id = p_business)
    group by business_id
  )
  select b.id,
         coalesce(o.inc, 0) + coalesce(i.inc, 0),
         coalesce(e.exp, 0),
         coalesce(o.n, 0)
  from public.businesses b
  left join o on o.business_id = b.id
  left join i on i.business_id = b.id
  left join e on e.business_id = b.id
  where b.workspace_id = ws and (p_business is null or b.id = p_business);
$$;

create or replace function public.stats_monthly(
  ws uuid, p_from date, p_to date, p_business uuid default null)
returns table (month date, income_cents bigint, expense_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with months as (
    select generate_series(date_trunc('month', p_from)::date, date_trunc('month', p_to)::date, interval '1 month')::date as month
  ), o as (
    select date_trunc('month', order_date)::date as month, sum(total_cents) as v
    from public.orders
    where workspace_id = ws and status <> 'cancelado' and order_date between p_from and p_to
      and (p_business is null or business_id = p_business)
    group by 1
  ), i as (
    select date_trunc('month', income_date)::date as month, sum(amount_cents) as v
    from public.incomes
    where workspace_id = ws and income_date between p_from and p_to
      and (p_business is null or business_id = p_business)
    group by 1
  ), e as (
    select date_trunc('month', expense_date)::date as month, sum(amount_cents)::bigint as v
    from public.expense_shares(ws, p_from, p_to)
    where (p_business is null or business_id = p_business)
    group by 1
  )
  select m.month, coalesce(o.v, 0) + coalesce(i.v, 0), coalesce(e.v, 0)
  from months m
  left join o on o.month = m.month
  left join i on i.month = m.month
  left join e on e.month = m.month
  order by m.month;
$$;

create or replace function public.stats_expenses_by_category(
  ws uuid, p_from date, p_to date, p_business uuid default null, max_rows integer default 8)
returns table (label text, color text, amount_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(c.name, 'Sin categoría'), coalesce(c.color, '#64748b'), sum(e.amount_cents)::bigint
  from public.expense_shares(ws, p_from, p_to) e
  left join public.expense_categories c on c.id = e.category_id
  where (p_business is null or e.business_id = p_business)
  group by 1, 2
  order by 3 desc
  limit greatest(max_rows, 1);
$$;

create or replace function public.stats_daily(
  ws uuid, p_from date, p_to date, p_business uuid default null)
returns table (day date, income_cents bigint, expense_cents bigint, orders_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with days as (
    select generate_series(p_from, p_to, interval '1 day')::date as day
  ), o as (
    select order_date as day, sum(total_cents) as v, count(*) as n
    from public.orders
    where workspace_id = ws and status <> 'cancelado' and order_date between p_from and p_to
      and (p_business is null or business_id = p_business)
    group by 1
  ), i as (
    select income_date as day, sum(amount_cents) as v
    from public.incomes
    where workspace_id = ws and income_date between p_from and p_to
      and (p_business is null or business_id = p_business)
    group by 1
  ), e as (
    select expense_date as day, sum(amount_cents)::bigint as v
    from public.expense_shares(ws, p_from, p_to)
    where (p_business is null or business_id = p_business)
    group by 1
  )
  select d.day,
         (coalesce(o.v, 0) + coalesce(i.v, 0))::bigint,
         coalesce(e.v, 0)::bigint,
         coalesce(o.n, 0)::bigint
  from days d
  left join o on o.day = d.day
  left join i on i.day = d.day
  left join e on e.day = d.day
  where p_to - p_from <= 400   -- tope: como mucho ~13 meses de días
  order by d.day;
$$;

-- Negocio «Gastos generales» (alquiler, gestoría, móvil…: lo que se reparte entre negocios). Uno por espacio que ya
-- tenga negocios; al final de la lista.
alter table public.businesses add column if not exists is_general boolean not null default false;
insert into public.businesses (workspace_id, user_id, name, color, icon, sort_order, is_general)
select w.id, w.owner_id, 'Gastos generales', '#475569', 'home', 9999, true
  from public.workspaces w
 where exists (select 1 from public.businesses b where b.workspace_id = w.id)
   and not exists (select 1 from public.businesses b where b.workspace_id = w.id and (b.is_general or lower(b.name) = 'gastos generales'));
update public.businesses set is_general = true where lower(btrim(name)) = 'gastos generales' and not is_general;

-- Gastos que tocan a un negocio: los suyos y los repartidos en los que tiene parte (para la lista de Gastos y el CSV).
create or replace function public.business_expenses(ws uuid, biz uuid)
returns setof public.expenses
language sql
stable
security invoker
set search_path = ''
as $$
  select e.* from public.expenses e
   where e.workspace_id = ws
     and (e.business_id = biz or exists (select 1 from public.expense_splits s where s.expense_id = e.id and s.business_id = biz));
$$;
revoke all on function public.business_expenses(uuid, uuid) from public, anon;
grant execute on function public.business_expenses(uuid, uuid) to authenticated;
