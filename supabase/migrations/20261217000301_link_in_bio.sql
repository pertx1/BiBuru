-- BiBuru · Link in bio y media kit (página pública /@usuario; ver src/lib/bio/).
-- EXCEPCIÓN DELIBERADA a «todo por espacio»: la página es de UNA persona (como user_ui_prefs): RLS por user_id.
-- Lectura pública: SOLO con la función bio_public(slug) (security definer) y solo de páginas publicadas; nunca devuelve
-- ids de persona ni de espacio. Los clics se cuentan por día y enlace (sin IP ni nada personal) con bio_click.
-- Las consultas «Trabaja conmigo» entran solo por el servidor (bio_inquiry_submit, clave de servicio) con honeypot y límite.
-- Que la página esté ACTIVA depende además del plan (función linkInBio): lo decide el servidor al pintarla.

-- ---------------------------------------------------------------- 0. Nombres reservados (rutas de la app y palabras de la marca)
-- Mismo listado en src/lib/bio/slug.ts (RESERVED_SLUGS); un test comprueba que cubre todas las rutas de src/app.
create or replace function public.bio_slug_reserved(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(p_slug) = any (array[
    'admin','administrador','ahorro','ajustes','api','app','auth','aviso','ayuda','bandeja','bienvenida','bio','biburu','blog','buru','buscar',
    'calendario','chat','colabs','colaboraciones','conoce','contacto','correo','crea','crear','cuenta','dueno','empieza','equipo','favoritos',
    'help','inicio','legal','login','logout','marca','marcas','mas','media','mediakit','negocios','notas','noticias','objetivos','offline',
    'ofertas','oficial','planes','precios','privacidad','proyectos','redes','registro','revision','root','ruta','soporte','static','support',
    'tareas','terminos','test','tienda','u','vende','vender','www','calculadoras','centros','embudo','tiendas','v','aprender'
  ]);
$$;
grant execute on function public.bio_slug_reserved(text) to anon, authenticated;

-- ---------------------------------------------------------------- 1. Página
create table public.bio_pages (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  slug            text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$' and slug !~ '\.\.' and not public.bio_slug_reserved(slug)),
  display_name    text not null check (char_length(btrim(display_name)) between 1 and 60),
  bio             text check (bio is null or char_length(bio) <= 200),
  avatar_url      text check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 2000)),
  theme           text not null default 'cristal' check (theme in ('cristal', 'noche', 'cielo')),
  whatsapp        text check (whatsapp is null or whatsapp ~ '^[0-9]{6,15}$'),   -- con prefijo de país, sin «+»
  published       boolean not null default false,
  show_media_kit  boolean not null default false,
  show_contact    boolean not null default true,
  -- Cuentas de redes que salen en el media kit (null = todas las del espacio).
  kit_account_ids uuid[] check (kit_account_ids is null or cardinality(kit_account_ids) <= 10),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, workspace_id)
);
create index bio_pages_ws_idx on public.bio_pages (workspace_id);
create trigger bio_pages_set_updated_at before update on public.bio_pages for each row execute function public.set_updated_at();
alter table public.bio_pages enable row level security;
revoke all on public.bio_pages from anon, authenticated;
grant select, insert, update, delete on public.bio_pages to authenticated;
create policy bio_pages_own on public.bio_pages for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));

-- ---------------------------------------------------------------- 2. Botones (enlaces y productos destacados)
create table public.bio_links (
  id            uuid primary key default gen_random_uuid(),
  page_id       uuid not null,
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('link', 'whatsapp', 'instagram', 'tiktok', 'youtube', 'shop', 'product')),
  label         text not null check (char_length(btrim(label)) between 1 and 60),
  url           text check (url is null or (url ~ '^https://' and char_length(url) <= 2000)),
  price_cents   integer check (price_cents is null or price_cents between 0 and 100000000),
  image_url     text check (image_url is null or (image_url ~ '^https://' and char_length(image_url) <= 2000)),
  position      integer not null default 0,
  enabled       boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Un producto sin enlace se pide por WhatsApp (el número de la página); el resto necesita su enlace.
  check (kind = 'product' or url is not null),
  foreign key (page_id, workspace_id) references public.bio_pages (id, workspace_id) on delete cascade
);
create index bio_links_page_idx on public.bio_links (page_id, position);
create trigger bio_links_set_updated_at before update on public.bio_links for each row execute function public.set_updated_at();
alter table public.bio_links enable row level security;
revoke all on public.bio_links from anon, authenticated;
grant select, insert, update, delete on public.bio_links to authenticated;
create policy bio_links_own on public.bio_links for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.bio_pages p where p.id = page_id and p.user_id = (select auth.uid())));

-- ---------------------------------------------------------------- 3. Clics por enlace y día (agregado, sin datos personales)
create table public.bio_clicks (
  link_id  uuid not null references public.bio_links (id) on delete cascade,
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  clicks   integer not null default 0 check (clicks >= 0),
  primary key (link_id, day)
);
alter table public.bio_clicks enable row level security;
revoke all on public.bio_clicks from anon, authenticated;
grant select on public.bio_clicks to authenticated;
create policy bio_clicks_own on public.bio_clicks for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 4. Consultas «Trabaja conmigo»
create table public.bio_inquiries (
  id            uuid primary key default gen_random_uuid(),
  page_id       uuid not null,
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,  -- dueña de la página
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  email         text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  company       text check (company is null or char_length(company) <= 80),
  message       text not null check (char_length(btrim(message)) between 1 and 1500),
  budget        text check (budget is null or char_length(budget) <= 60),
  status        text not null default 'new' check (status in ('new', 'seen', 'archived')),
  deal_ref      text check (deal_ref is null or char_length(deal_ref) <= 120),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (page_id, workspace_id) references public.bio_pages (id, workspace_id) on delete cascade
);
create index bio_inquiries_page_idx on public.bio_inquiries (page_id, created_at desc);
create trigger bio_inquiries_set_updated_at before update on public.bio_inquiries for each row execute function public.set_updated_at();
alter table public.bio_inquiries enable row level security;
revoke all on public.bio_inquiries from anon, authenticated;
grant select, delete on public.bio_inquiries to authenticated;
grant update (status) on public.bio_inquiries to authenticated;
create policy bio_inquiries_select on public.bio_inquiries for select to authenticated using (user_id = (select auth.uid()));
create policy bio_inquiries_update on public.bio_inquiries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bio_inquiries_delete on public.bio_inquiries for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 5. Lectura pública
-- Página publicada con sus botones activos y, si lo pidió, el media kit (seguidores, alcance 30 días y lo que mejor funcionó en 90).
create or replace function public.bio_public(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with pg as (
    select * from public.bio_pages where slug = lower(p_slug) and published
  ), accs as (
    select a.id, a.platform, a.username from public.social_accounts a, pg
    where a.workspace_id = pg.workspace_id and (pg.kit_account_ids is null or a.id = any (pg.kit_account_ids))
  )
  select jsonb_build_object(
    'slug', pg.slug, 'display_name', pg.display_name, 'bio', pg.bio, 'avatar_url', pg.avatar_url, 'theme', pg.theme,
    'whatsapp', pg.whatsapp, 'show_contact', pg.show_contact, 'show_media_kit', pg.show_media_kit, 'updated_at', pg.updated_at,
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'kind', l.kind, 'label', l.label, 'url', l.url, 'price_cents', l.price_cents, 'image_url', l.image_url) order by l.position, l.created_at)
      from public.bio_links l where l.page_id = pg.id and l.enabled), '[]'::jsonb),
    'kit', case when pg.show_media_kit then jsonb_build_object(
      'accounts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'platform', a.platform, 'username', a.username,
          'followers', (select d.followers from public.social_daily d where d.account_id = a.id and d.followers is not null order by d.day desc limit 1),
          'reach_30d', (select sum(d.reach) from public.social_daily d where d.account_id = a.id and d.day > current_date - 30),
          'views_30d', (select sum(d.views) from public.social_daily d where d.account_id = a.id and d.day > current_date - 30)
        ) order by a.platform) from accs a), '[]'::jsonb),
      'declared', coalesce((select c.declared from public.creator_profiles c where c.user_id = pg.user_id), '{}'::jsonb),
      'top', coalesce((
        select jsonb_agg(t.j) from (
          select jsonb_build_object('platform', a.platform, 'thumbnail_url', m.thumbnail_url, 'permalink', m.permalink, 'views', m.views,
                   'likes', m.likes, 'interactions', coalesce(m.interactions, coalesce(m.likes, 0) + coalesce(m.comments, 0) + coalesce(m.shares, 0) + coalesce(m.saves, 0))) as j
          from public.social_media m join accs a on a.id = m.account_id
          where m.posted_at > now() - interval '90 days'
          order by coalesce(m.interactions, coalesce(m.likes, 0) + coalesce(m.comments, 0) + coalesce(m.shares, 0) + coalesce(m.saves, 0)) desc, coalesce(m.views, 0) desc
          limit 3
        ) t), '[]'::jsonb)
    ) else null end
  ) from pg;
$$;
revoke all on function public.bio_public(text) from public;
grant execute on function public.bio_public(text) to anon, authenticated;

-- Un clic más en un botón de una página publicada (día de pared en Madrid). Devuelve si contó.
create or replace function public.bio_click(p_link uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with l as (
    select l.id, l.user_id from public.bio_links l join public.bio_pages p on p.id = l.page_id
    where l.id = p_link and l.enabled and p.published
  ), up as (
    insert into public.bio_clicks (link_id, user_id, day, clicks)
    select l.id, l.user_id, (now() at time zone 'Europe/Madrid')::date, 1 from l
    on conflict (link_id, day) do update set clicks = public.bio_clicks.clicks + 1
    returning 1
  ) select exists (select 1 from up);
$$;
revoke all on function public.bio_click(uuid) from public;
grant execute on function public.bio_click(uuid) to anon, authenticated;

-- «Trabaja conmigo»: solo el servidor (después del honeypot y del plan). Límite por página: 5 por hora y 20 por día.
create or replace function public.bio_inquiry_submit(p_slug text, p_name text, p_email text, p_company text, p_message text, p_budget text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_page public.bio_pages;
  v_id uuid;
begin
  select * into v_page from public.bio_pages where slug = lower(p_slug) and published and show_contact;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtext('bio_inquiry:' || v_page.id::text));
  if (select count(*) from public.bio_inquiries where page_id = v_page.id and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.bio_inquiries where page_id = v_page.id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.bio_inquiries (page_id, workspace_id, user_id, name, email, company, message, budget)
  values (v_page.id, v_page.workspace_id, v_page.user_id, btrim(p_name), btrim(p_email), nullif(btrim(p_company), ''), btrim(p_message), nullif(btrim(p_budget), ''))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.bio_inquiry_submit(text, text, text, text, text, text) from public, anon, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.bio_inquiry_submit(text, text, text, text, text, text) to service_role;
  end if;
end $$;
