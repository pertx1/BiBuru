-- Reparto de gastos: los céntimos que sobran al redondear van, de uno en uno, a las partes con mayor decimal
-- (método del resto mayor). Así 90 € «a partes iguales» entre 3 son 30 + 30 + 30, y no 30,02 + 29,99 + 29,99.
-- A igualdad de decimal, al de más porcentaje y luego al de id menor (igual que src/lib/expenses/split.ts).
create or replace function public.expense_shares(ws uuid, p_from date, p_to date)
returns table (expense_id uuid, business_id uuid, origin_business_id uuid, expense_date date, category_id uuid, amount_cents bigint, percent_bp integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with raw as (
    select e.id as expense_id, e.business_id as origin, e.expense_date, e.category_id, e.amount_cents::bigint as amount,
           coalesce(s.business_id, e.business_id) as business_id,
           coalesce(s.percent_bp, 10000) as pct,
           case when s.id is null then e.amount_cents::numeric
                else e.amount_cents::numeric * s.percent_bp / sum(s.percent_bp) over (partition by e.id) end as exact
    from public.expenses e
    left join public.expense_splits s on s.expense_id = e.id
    where e.workspace_id = ws and e.expense_date between p_from and p_to
  ), based as (
    select r.*, floor(r.exact)::bigint as base from raw r
  ), ranked as (
    select b.*, sum(b.base) over (partition by b.expense_id) as sum_base,
           row_number() over (partition by b.expense_id order by (b.exact - b.base) desc, b.pct desc, b.business_id) as rk
    from based b
  )
  select k.expense_id, k.business_id, k.origin, k.expense_date, k.category_id,
         (k.base + case when k.rk <= k.amount - k.sum_base then 1 else 0 end)::bigint,
         k.pct
  from ranked k;
$$;
