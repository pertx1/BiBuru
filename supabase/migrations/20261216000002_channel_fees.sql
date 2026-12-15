-- Comisiones por canal de venta (beneficio real sin pensar) y «Recordar pago» desde «Quién me debe». Solo añade.
--
-- Al dueño no le cambia nada: sin reglas configuradas, orders.fee_cents = 0 en todos los pedidos y todas las cifras
-- (stats_*) salen idénticas a antes (lo comprueba tests/channel-fees.test.ts contra las funciones anteriores).

-- ------------------------------------------------------------------ reglas de comisión
-- Clave de canal: sin mayúsculas, sin acentos y con lo que no sea letra o número como un espacio («Tienda-Web» = «tienda web»).
-- Mismo algoritmo en src/lib/orders/fees.ts (channelKey). translate() antes de lower(): lower() de letras no ASCII
-- depende de la configuración regional de la base; así no.
create or replace function public.fee_channel_key(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(
    lower(translate(coalesce(p, ''),
      'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
      'AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc')),
    '[^a-z0-9]+', ' ', 'g')), '');
$$;

create table public.channel_fees (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id),
  business_id  uuid not null,
  channel      text not null check (char_length(btrim(channel)) between 1 and 60),
  channel_key  text generated always as (public.fee_channel_key(channel)) stored,
  percent_bp   integer not null default 0 check (percent_bp between 0 and 5000),    -- 0–50 % (0,01 % = 1)
  fixed_cents  integer not null default 0 check (fixed_cents between 0 and 10000),  -- 0–100 € por pedido
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (public.fee_channel_key(channel) is not null),
  unique (business_id, channel_key),
  foreign key (business_id, workspace_id) references public.businesses (id, workspace_id) on delete cascade
);
create index channel_fees_workspace_idx on public.channel_fees (workspace_id);
select public.apply_workspace_policies('channel_fees');

-- Comisión de un pedido: la regla del negocio cuyo canal aparece (como palabras completas) en el canal del pedido;
-- si encajan varias, la más larga («Tienda web Shopify» antes que «web»). percent redondeado al céntimo (mitad hacia
-- arriba) + fijo, nunca más que el total; pedido de 0 € = sin comisión. Igual que feeForOrder en src/lib/orders/fees.ts.
create or replace function public.order_fee_for(p_ws uuid, p_business uuid, p_channel text, p_total bigint)
returns bigint
language sql
stable
security definer   -- la llaman los triggers; nadie más puede ejecutarla (revoke abajo)
set search_path = ''
as $$
  select case when coalesce(p_total, 0) <= 0 or public.fee_channel_key(p_channel) is null then 0::bigint else coalesce((
    select least(p_total, round(p_total::numeric * f.percent_bp / 10000) + f.fixed_cents)::bigint
      from public.channel_fees f
     where f.workspace_id = p_ws and f.business_id = p_business
       and (' ' || public.fee_channel_key(p_channel) || ' ') like ('% ' || f.channel_key || ' %')
     order by char_length(f.channel_key) desc, f.channel_key collate "C"
     limit 1), 0::bigint) end;
$$;
revoke all on function public.order_fee_for(uuid, uuid, text, bigint) from public, anon, authenticated;

-- La comisión la mantiene la base de datos (vale igual desde la app, la IA, el conector o una importación):
-- se recalcula en cada alta o cambio del pedido (también cuando el trigger de líneas cambia el total).
alter table public.orders add column if not exists fee_cents bigint not null default 0 check (fee_cents >= 0);

create or replace function public.orders_set_fee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.fee_cents := public.order_fee_for(new.workspace_id, new.business_id, new.channel, new.total_cents);
  return new;
end;
$$;
revoke all on function public.orders_set_fee() from public, anon, authenticated;
create trigger orders_set_fee before insert or update on public.orders
  for each row execute function public.orders_set_fee();

-- Cambiar, añadir o borrar una regla recalcula los pedidos de ese negocio (solo los que cambian).
-- Las cifras siempre reflejan las reglas actuales.
create or replace function public.channel_fees_refresh_orders()
returns trigger
language plpgsql
security definer   -- solo toca pedidos del negocio de la regla (que RLS ya ha dejado tocar)
set search_path = ''
as $$
declare
  biz uuid;
begin
  for biz in select distinct x from unnest(array[case when tg_op <> 'INSERT' then old.business_id end,
                                                 case when tg_op <> 'DELETE' then new.business_id end]) x where x is not null loop
    update public.orders o
       set fee_cents = public.order_fee_for(o.workspace_id, o.business_id, o.channel, o.total_cents)
     where o.business_id = biz
       and o.fee_cents is distinct from public.order_fee_for(o.workspace_id, o.business_id, o.channel, o.total_cents);
  end loop;
  return null;
end;
$$;
revoke all on function public.channel_fees_refresh_orders() from public, anon, authenticated;
create trigger channel_fees_refresh_orders after insert or update or delete on public.channel_fees
  for each row execute function public.channel_fees_refresh_orders();

-- ------------------------------------------------------------------ cifras: la comisión es un gasto más
-- Mismas funciones que en 20261130000001 (y misma firma); solo se suma o.fee al gasto. Sin reglas, fee = 0.
create or replace function public.stats_totals(
  ws uuid, p_from date, p_to date, p_business uuid default null)
returns table (business_id uuid, income_cents bigint, expense_cents bigint, orders_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with o as (
    select business_id, sum(total_cents) as inc, sum(fee_cents) as fee, count(*) as n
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
         (coalesce(e.exp, 0) + coalesce(o.fee, 0))::bigint,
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
    select date_trunc('month', order_date)::date as month, sum(total_cents) as v, sum(fee_cents) as fee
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
  select m.month, coalesce(o.v, 0) + coalesce(i.v, 0), (coalesce(e.v, 0) + coalesce(o.fee, 0))::bigint
  from months m
  left join o on o.month = m.month
  left join i on i.month = m.month
  left join e on e.month = m.month
  order by m.month;
$$;

-- Desglose por categoría: las comisiones salen como una categoría más, «Comisiones» (solo si hay).
create or replace function public.stats_expenses_by_category(
  ws uuid, p_from date, p_to date, p_business uuid default null, max_rows integer default 8)
returns table (label text, color text, amount_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.label, x.color, sum(x.amount)::bigint
  from (
    select coalesce(c.name, 'Sin categoría') as label, coalesce(c.color, '#64748b') as color, e.amount_cents::bigint as amount
    from public.expense_shares(ws, p_from, p_to) e
    left join public.expense_categories c on c.id = e.category_id
    where (p_business is null or e.business_id = p_business)
    union all
    select 'Comisiones', '#8b5cf6', o.fee_cents
    from public.orders o
    where o.workspace_id = ws and o.status <> 'cancelado' and o.fee_cents > 0
      and o.order_date between p_from and p_to
      and (p_business is null or o.business_id = p_business)
  ) x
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
    select order_date as day, sum(total_cents) as v, sum(fee_cents) as fee, count(*) as n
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
         (coalesce(e.v, 0) + coalesce(o.fee, 0))::bigint,
         coalesce(o.n, 0)::bigint
  from days d
  left join o on o.day = d.day
  left join i on i.day = d.day
  left join e on e.day = d.day
  where p_to - p_from <= 400   -- tope: como mucho ~13 meses de días
  order by d.day;
$$;

-- ------------------------------------------------------------------ «Recordar pago»
-- «Cómo pagarme» del negocio (Bizum, IBAN…): se añade al mensaje si está. Texto libre corto.
alter table public.businesses add column if not exists payment_note text
  check (payment_note is null or char_length(payment_note) <= 200);

-- Contacto del cliente en el pedido (opcional; validado con Zod en la app) y último recordatorio de pago.
alter table public.orders
  add column if not exists customer_phone     text check (customer_phone is null or char_length(customer_phone) <= 20),
  add column if not exists customer_instagram text check (customer_instagram is null or char_length(customer_instagram) <= 31),
  add column if not exists customer_email     text check (customer_email is null or char_length(customer_email) <= 254),
  add column if not exists last_reminder_at   timestamptz;
