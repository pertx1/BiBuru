-- BiBuru · Crear: colaboraciones con marcas, banco de ideas y guiones, y atribución contenido → ventas. Solo añade.
--
-- Al dueño y a quien no use estas funciones no les cambia ninguna cifra: las stats_* NO se tocan. Un cobro de una
-- colaboración se apunta como un ingreso más en `incomes` (external_id = 'collab:<id del cobro>'), que las stats_* ya
-- suman; sin colaboraciones no hay ingresos nuevos (lo comprueba tests/creator-tools.test.ts).

-- ------------------------------------------------------------------ 1. Colaboraciones con marcas
-- Solo seguimiento: el cobro no pasa por BiBuru. Estado: propuesta › aceptada › entregada › facturada › cobrada / perdida.
create table public.brand_deals (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete cascade,
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  business_id        uuid,   -- en qué negocio cuenta el ingreso (sin negocio: no suma en las cifras)
  brand              text not null check (char_length(btrim(brand)) between 1 and 80),
  contact_name       text check (contact_name is null or char_length(contact_name) <= 80),
  contact_email      text check (contact_email is null or char_length(contact_email) <= 254),
  contact_instagram  text check (contact_instagram is null or char_length(contact_instagram) <= 31),
  contact_phone      text check (contact_phone is null or char_length(contact_phone) <= 20),
  amount_cents       bigint not null default 0 check (amount_cents between 0 and 100000000),
  currency           text not null default 'EUR' check (currency = 'EUR'),
  expected_pay_date  date,
  status             text not null default 'propuesta'
                       check (status in ('propuesta', 'aceptada', 'entregada', 'facturada', 'cobrada', 'perdida')),
  networks           text[] not null default '{}'
                       check (networks <@ array['instagram', 'tiktok', 'youtube', 'otra']::text[] and cardinality(networks) <= 4),
  notes              text check (notes is null or char_length(notes) <= 2000),
  paid_cents         bigint not null default 0 check (paid_cents >= 0),   -- suma de sus cobros (trigger)
  -- Lo que la marca debe: solo cuando ya has entregado (o facturado). Propuestas y aceptadas aún no son deuda.
  due_cents          bigint generated always as (
                       case when status in ('entregada', 'facturada') then greatest(amount_cents - paid_cents, 0) else 0 end) stored,
  last_reminder_at   timestamptz,
  status_changed_at  timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (business_id, workspace_id) references public.businesses (id, workspace_id) on delete set null (business_id)
);
create index brand_deals_workspace_idx on public.brand_deals (workspace_id, status);
create index brand_deals_due_idx on public.brand_deals (workspace_id) where due_cents > 0;
select public.apply_workspace_policies('brand_deals');

create or replace function public.brand_deals_status_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then new.status_changed_at := now(); end if;
  return new;
end;
$$;
create trigger brand_deals_status_stamp before update on public.brand_deals
  for each row execute function public.brand_deals_status_stamp();

-- Entregables: reel, story, post, tiktok o UGC, con su fecha. Cada uno crea un borrador en social_posts (post_id).
create table public.brand_deal_deliverables (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deal_id       uuid not null,
  kind          text not null check (kind in ('reel', 'story', 'post', 'tiktok', 'ugc')),
  due_on        date,
  status        text not null default 'pendiente' check (status in ('pendiente', 'hecho')),
  post_id       uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (deal_id, workspace_id) references public.brand_deals (id, workspace_id) on delete cascade,
  foreign key (post_id, workspace_id) references public.social_posts (id, workspace_id) on delete set null (post_id)
);
create index brand_deal_deliverables_deal_idx on public.brand_deal_deliverables (deal_id);
create index brand_deal_deliverables_workspace_idx on public.brand_deal_deliverables (workspace_id);
select public.apply_workspace_policies('brand_deal_deliverables');

-- Cobros parciales (como order_payments).
create table public.brand_deal_payments (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deal_id       uuid not null,
  paid_on       date not null,
  amount_cents  bigint not null check (amount_cents > 0 and amount_cents <= 100000000),
  method        text not null default 'transferencia' check (method in ('bizum', 'efectivo', 'transferencia', 'tarjeta', 'paypal', 'otro')),
  note          text check (note is null or char_length(note) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (deal_id, workspace_id) references public.brand_deals (id, workspace_id) on delete cascade
);
create index brand_deal_payments_deal_idx on public.brand_deal_payments (deal_id);
create index brand_deal_payments_workspace_idx on public.brand_deal_payments (workspace_id, paid_on);
select public.apply_workspace_policies('brand_deal_payments');

-- Ingreso de un cobro: una fila en incomes (la que suman las stats_*) en el negocio de la colaboración.
-- Sin negocio, no hay ingreso (y se borra si lo había). security definer: la llaman los triggers (el cobro ya pasó la RLS).
create or replace function public.brand_payment_income_sync(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
begin
  select bp.id, bp.workspace_id, bp.user_id, bp.paid_on, bp.amount_cents, bp.method, d.business_id, d.brand
    into p
    from public.brand_deal_payments bp join public.brand_deals d on d.id = bp.deal_id
   where bp.id = p_payment;
  if not found or p.business_id is null then
    delete from public.incomes where external_id = 'collab:' || p_payment::text;
    return;
  end if;
  insert into public.incomes (workspace_id, user_id, business_id, income_date, source, concept, amount_cents, method, external_id)
  values (p.workspace_id, p.user_id, p.business_id, p.paid_on, 'Colaboración', left(btrim(p.brand), 120), p.amount_cents, p.method, 'collab:' || p.id::text)
  on conflict (workspace_id, external_id) where external_id is not null do update
    set business_id = excluded.business_id, income_date = excluded.income_date, concept = excluded.concept,
        amount_cents = excluded.amount_cents, method = excluded.method;
end;
$$;
revoke all on function public.brand_payment_income_sync(uuid) from public, anon, authenticated;

-- Mantiene brand_deals.paid_cents, el ingreso de cada cobro y pasa a «cobrada» al cobrarlo todo.
create or replace function public.brand_deal_payments_after()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.incomes where workspace_id = old.workspace_id and external_id = 'collab:' || old.id::text;
  else
    perform public.brand_payment_income_sync(new.id);
  end if;
  for d in select distinct x from unnest(array[case when tg_op <> 'INSERT' then old.deal_id end,
                                               case when tg_op <> 'DELETE' then new.deal_id end]) x where x is not null loop
    update public.brand_deals b
       set paid_cents = coalesce((select sum(p.amount_cents) from public.brand_deal_payments p where p.deal_id = d), 0)
     where b.id = d;
    update public.brand_deals b set status = 'cobrada'
     where b.id = d and b.amount_cents > 0 and b.paid_cents >= b.amount_cents and b.status in ('aceptada', 'entregada', 'facturada');
    -- Deshacer un cobro de una «cobrada» que ya no lo está del todo: vuelve a «entregada» (vuelve a ser deuda).
    update public.brand_deals b set status = 'entregada'
     where b.id = d and tg_op = 'DELETE' and b.status = 'cobrada' and b.paid_cents < b.amount_cents;
  end loop;
  return null;
end;
$$;
revoke all on function public.brand_deal_payments_after() from public, anon, authenticated;
create trigger brand_deal_payments_after after insert or update or delete on public.brand_deal_payments
  for each row execute function public.brand_deal_payments_after();

-- Cambiar el negocio o la marca de una colaboración mueve sus ingresos.
create or replace function public.brand_deals_income_resync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pid uuid;
begin
  for pid in select id from public.brand_deal_payments where deal_id = new.id loop
    perform public.brand_payment_income_sync(pid);
  end loop;
  return null;
end;
$$;
revoke all on function public.brand_deals_income_resync() from public, anon, authenticated;
create trigger brand_deals_income_resync after update of business_id, brand on public.brand_deals
  for each row when (old.business_id is distinct from new.business_id or old.brand is distinct from new.brand)
  execute function public.brand_deals_income_resync();

-- Borrar una colaboración borra (en cascada) sus cobros; el trigger de cobros quita sus ingresos.

-- ------------------------------------------------------------------ 2. Banco de ideas y guiones
create table public.content_ideas (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  business_id   uuid,
  title         text not null check (char_length(btrim(title)) between 1 and 140),
  notes         text check (notes is null or char_length(notes) <= 4000),
  network       text check (network is null or network in ('instagram', 'tiktok', 'youtube', 'otra')),
  format        text check (format is null or format in ('reel', 'carrusel', 'story', 'post', 'video', 'directo')),
  tags          text[] not null default '{}' check (cardinality(tags) <= 10),
  status        text not null default 'idea' check (status in ('idea', 'guion', 'grabado', 'programado')),
  -- Guion: gancho (0–2 s), desarrollo y llamada a la acción.
  hook          text check (hook is null or char_length(hook) <= 300),
  body          text check (body is null or char_length(body) <= 3000),
  cta           text check (cta is null or char_length(cta) <= 300),
  template_id   text check (template_id is null or char_length(template_id) <= 60),
  deal_id       uuid,
  post_id       uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (business_id, workspace_id) references public.businesses (id, workspace_id) on delete set null (business_id),
  foreign key (deal_id, workspace_id) references public.brand_deals (id, workspace_id) on delete set null (deal_id),
  foreign key (post_id, workspace_id) references public.social_posts (id, workspace_id) on delete set null (post_id)
);
create index content_ideas_workspace_idx on public.content_ideas (workspace_id, status, updated_at desc);
select public.apply_workspace_policies('content_ideas');

-- ------------------------------------------------------------------ 3. Atribución contenido → ventas
-- «¿De qué publicación vino?» en el pedido (opcional).
alter table public.orders add column if not exists source_post_id uuid;
alter table public.orders add constraint orders_source_post_fk
  foreign key (source_post_id, workspace_id) references public.social_posts (id, workspace_id) on delete set null (source_post_id);
create index if not exists orders_source_post_idx on public.orders (workspace_id, source_post_id) where source_post_id is not null;

-- Enlace de seguimiento por publicación: /v/<codigo> cuenta el clic y redirige a WhatsApp, Instagram o la tienda.
create table public.tracking_links (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id        uuid not null,
  code           text not null unique check (code ~ '^[a-z0-9]{6,12}$'),
  dest_kind      text not null check (dest_kind in ('whatsapp', 'instagram', 'url')),
  dest_value     text not null check (char_length(dest_value) between 1 and 500),
  clicks         bigint not null default 0 check (clicks >= 0),
  last_click_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, workspace_id),
  unique (post_id),
  foreign key (post_id, workspace_id) references public.social_posts (id, workspace_id) on delete cascade
);
create index tracking_links_workspace_idx on public.tracking_links (workspace_id);
select public.apply_workspace_policies('tracking_links');

-- Lo único que puede hacer quien no ha entrado: contar un clic de un código y saber adónde va. Nada más se lee.
create or replace function public.track_link_click(p_code text)
returns table (dest_kind text, dest_value text, code text)
language sql
volatile
security definer
set search_path = ''
as $$
  update public.tracking_links t
     set clicks = t.clicks + 1, last_click_at = now()
   where t.code = lower(btrim(p_code)) and p_code ~* '^[a-z0-9]{6,12}$'
  returning t.dest_kind, t.dest_value, t.code;
$$;
revoke all on function public.track_link_click(text) from public;
grant execute on function public.track_link_click(text) to anon, authenticated, service_role;

-- Pedidos y ventas que trajo cada publicación (pedidos no cancelados con «¿De qué publicación vino?»). RLS aplica.
create or replace function public.post_attribution(ws uuid, p_from date default null, p_to date default null)
returns table (post_id uuid, orders_count bigint, revenue_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.source_post_id, count(*)::bigint, coalesce(sum(o.total_cents), 0)::bigint
    from public.orders o
   where o.workspace_id = ws and o.source_post_id is not null and o.status <> 'cancelado'
     and (p_from is null or o.order_date >= p_from) and (p_to is null or o.order_date <= p_to)
   group by o.source_post_id;
$$;
revoke all on function public.post_attribution(uuid, date, date) from public, anon;
grant execute on function public.post_attribution(uuid, date, date) to authenticated, service_role;

-- ------------------------------------------------------------------ 4. Racha: crear ideas y programar cuentan
-- Igual que en 20261216000005 + ideas nuevas, ideas que avanzan, colaboraciones nuevas y publicaciones programadas.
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
    select (i.captured_at at time zone p_tz)::date from public.inbox_items i, lim
      where i.workspace_id = ws and i.user_id = p_user and i.captured_at >= lim.ts
    union all
    select (s.created_at at time zone p_tz)::date from public.social_posts s, lim
      where s.workspace_id = ws and s.user_id = p_user and s.created_at >= lim.ts
    union all
    select (s.updated_at at time zone p_tz)::date from public.social_posts s, lim   -- programar (o publicar) también cuenta
      where s.workspace_id = ws and s.user_id = p_user and s.status in ('programada', 'publicada') and s.updated_at >= lim.ts
    union all
    select (t.completed_at at time zone p_tz)::date from public.tasks t, lim
      where t.workspace_id = ws and t.user_id = p_user and t.status = 'done' and t.completed_at >= lim.ts
    union all
    select (c.created_at at time zone p_tz)::date from public.content_ideas c, lim
      where c.workspace_id = ws and c.user_id = p_user and c.created_at >= lim.ts
    union all
    select (c.updated_at at time zone p_tz)::date from public.content_ideas c, lim   -- pasar a guion, grabado o programado
      where c.workspace_id = ws and c.user_id = p_user and c.status <> 'idea' and c.updated_at >= lim.ts
    union all
    select (b.created_at at time zone p_tz)::date from public.brand_deals b, lim
      where b.workspace_id = ws and b.user_id = p_user and b.created_at >= lim.ts
  ) x
  order by 1;
$$;
revoke all on function public.ruta_activity_days(uuid, uuid, date, text) from public, anon;
grant execute on function public.ruta_activity_days(uuid, uuid, date, text) to authenticated, service_role;
