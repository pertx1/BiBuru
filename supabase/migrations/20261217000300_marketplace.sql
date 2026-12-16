-- BiBuru · Marketplace de publicidad y UGC: marcas que publican ofertas y creadores que se apuntan (ver src/lib/marketplace/).
-- EXCEPCIÓN DELIBERADA a «todo por espacio»: aquí se cruzan cuentas distintas.
--   · brand_profiles: cada persona tiene como mucho un perfil de marca. Lo ve su dueña; las marcas APROBADAS las ve cualquier sesión.
--     El estado (pending/approved/rejected) solo lo cambia el dueño de la app (moderación, con la clave de servicio).
--   · brand_offers: las ofertas ABIERTAS (de marcas aprobadas y sin caducar) se leen con cualquier sesión; cada marca escribe solo las suyas.
--   · brand_offer_applications: la solicitud la leen SOLO el creador que se apunta y la marca dueña de la oferta.
--     Cada uno escribe solo lo suyo: el creador crea su solicitud y cambia su mensaje; aceptar/rechazar y retirarse van por
--     funciones security definer mínimas (marketplace_decide / marketplace_withdraw) que comprueban quién llama.
--   · creator_profiles: ficha del creador (nichos, zona, seguidores declarados). Solo la ve su dueño; la marca recibe una
--     FOTO (applications.profile) que hace el servidor al apuntarse, nunca lee datos del espacio del creador.
-- Ningún dato de anon: el tablón pide sesión. Solo se añaden tablas y funciones.

-- ---------------------------------------------------------------- 1. Perfil de marca
create table public.brand_profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 2 and 80),
  website       text check (website is null or (website ~ '^https://' and char_length(website) <= 300)),
  instagram     text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  about         text check (about is null or char_length(about) <= 600),
  contact_email text check (contact_email is null or (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 200)),
  country       text check (country is null or char_length(country) <= 60),
  city          text check (city is null or char_length(city) <= 60),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note   text check (review_note is null or char_length(review_note) <= 300),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index brand_profiles_status_idx on public.brand_profiles (status, created_at);
create trigger brand_profiles_set_updated_at before update on public.brand_profiles for each row execute function public.set_updated_at();
alter table public.brand_profiles enable row level security;
revoke all on public.brand_profiles from anon, authenticated;
grant select, delete on public.brand_profiles to authenticated;
-- Columnas que escribe la marca (el estado y la nota de moderación, no).
grant insert (workspace_id, name, website, instagram, about, contact_email, country, city) on public.brand_profiles to authenticated;
grant update (name, website, instagram, about, contact_email, country, city) on public.brand_profiles to authenticated;
create policy brand_profiles_select on public.brand_profiles for select to authenticated
  using (user_id = (select auth.uid()) or status = 'approved');
create policy brand_profiles_insert on public.brand_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
create policy brand_profiles_update on public.brand_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy brand_profiles_delete on public.brand_profiles for delete to authenticated using (user_id = (select auth.uid()));

-- Una marca rechazada que corrige sus datos vuelve a la cola.
create or replace function public.brand_profiles_requeue()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'rejected' and new.status = 'rejected' and (new.name, new.website, new.instagram, new.about) is distinct from (old.name, old.website, old.instagram, old.about) then
    new.status := 'pending'; new.reviewed_at := null;
  end if;
  return new;
end $$;
create trigger brand_profiles_requeue before update on public.brand_profiles for each row execute function public.brand_profiles_requeue();

-- ---------------------------------------------------------------- 2. Ofertas
create table public.brand_offers (
  id            uuid primary key default gen_random_uuid(),
  brand_id      uuid not null references public.brand_profiles (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 3 and 100),
  description   text not null check (char_length(btrim(description)) between 1 and 2000),
  kind          text not null check (kind in ('post', 'ugc')),            -- publicación en tu perfil o UGC (contenido para la marca)
  networks      text[] not null check (cardinality(networks) between 1 and 3 and networks <@ array['instagram', 'tiktok', 'youtube']),
  -- red → seguidores mínimos ({"instagram": 5000}); vacío = sin mínimo.
  min_followers jsonb not null default '{}'::jsonb check (jsonb_typeof(min_followers) = 'object' and pg_column_size(min_followers) < 1000),
  country       text check (country is null or char_length(country) <= 60),
  city          text check (city is null or char_length(city) <= 60),
  niches        text[] not null default '{}' check (cardinality(niches) <= 8 and pg_column_size(niches) < 1000),
  min_age       smallint not null default 18 check (min_age between 16 and 99),  -- nunca menores de 16
  pay_type      text not null check (pay_type in ('fixed', 'product', 'both')),
  pay_cents     integer check (pay_cents is null or pay_cents between 0 and 10000000),
  product_note  text check (product_note is null or char_length(product_note) <= 300),
  slots         smallint not null default 1 check (slots between 1 and 500),
  deadline      date,
  status        text not null default 'open' check (status in ('draft', 'open', 'closed')),
  -- Preparado por si algún día se cobra publicar (v1: gratis, siempre null). Solo lo escribe el servidor.
  listing_fee_cents integer check (listing_fee_cents is null or listing_fee_cents >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (pay_type = 'product' or coalesce(pay_cents, 0) > 0),
  check (pay_type = 'fixed' or char_length(btrim(coalesce(product_note, ''))) > 0)
);
create index brand_offers_open_idx on public.brand_offers (status, created_at desc);
create index brand_offers_brand_idx on public.brand_offers (brand_id);
create trigger brand_offers_set_updated_at before update on public.brand_offers for each row execute function public.set_updated_at();
alter table public.brand_offers enable row level security;
revoke all on public.brand_offers from anon, authenticated;
grant select, delete on public.brand_offers to authenticated;
grant insert (brand_id, title, description, kind, networks, min_followers, country, city, niches, min_age, pay_type, pay_cents, product_note, slots, deadline, status)
  on public.brand_offers to authenticated;
grant update (title, description, kind, networks, min_followers, country, city, niches, min_age, pay_type, pay_cents, product_note, slots, deadline, status)
  on public.brand_offers to authenticated;

-- ¿La marca es de quien llama? (security invoker: la marca propia siempre se puede leer.)
create policy brand_offers_select on public.brand_offers for select to authenticated using (
  user_id = (select auth.uid())
  or (status = 'open' and (deadline is null or deadline >= current_date)
      and exists (select 1 from public.brand_profiles b where b.id = brand_id and b.status = 'approved'))
);
create policy brand_offers_insert on public.brand_offers for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.brand_profiles b where b.id = brand_id and b.user_id = (select auth.uid()))
);
create policy brand_offers_update on public.brand_offers for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.brand_profiles b where b.id = brand_id and b.user_id = (select auth.uid())));
create policy brand_offers_delete on public.brand_offers for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 3. Ficha del creador (por persona)
create table public.creator_profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  country       text check (country is null or char_length(country) <= 60),
  city          text check (city is null or char_length(city) <= 60),
  niches        text[] not null default '{}' check (cardinality(niches) <= 8 and pg_column_size(niches) < 1000),
  -- red → seguidores que dice tener (si no hay cuenta conectada). Las cuentas conectadas mandan.
  declared      jsonb not null default '{}'::jsonb check (jsonb_typeof(declared) = 'object' and pg_column_size(declared) < 1000),
  about         text check (about is null or char_length(about) <= 400),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger creator_profiles_set_updated_at before update on public.creator_profiles for each row execute function public.set_updated_at();
alter table public.creator_profiles enable row level security;
revoke all on public.creator_profiles from anon, authenticated;
grant select, insert, update, delete on public.creator_profiles to authenticated;
create policy creator_profiles_own on public.creator_profiles for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));

-- ---------------------------------------------------------------- 4. Solicitudes
create table public.brand_offer_applications (
  id            uuid primary key default gen_random_uuid(),
  offer_id      uuid not null references public.brand_offers (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,   -- el creador
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,               -- espacio del creador (ahí va la colaboración)
  message       text not null check (char_length(btrim(message)) between 1 and 1000),
  -- Foto del perfil al apuntarse (nombre, seguidores por red, zona, nichos, edad, enlace al media kit). La hace el servidor.
  profile       jsonb not null default '{}'::jsonb check (jsonb_typeof(profile) = 'object' and pg_column_size(profile) < 8000),
  status        text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  decided_at    timestamptz,
  -- Colaboración creada en el espacio del creador al aceptar (brand_deals, de otra rama). Texto libre: «tabla:id».
  deal_ref      text check (deal_ref is null or char_length(deal_ref) <= 120),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (offer_id, user_id)
);
create index brand_offer_applications_user_idx on public.brand_offer_applications (user_id, created_at desc);
create index brand_offer_applications_offer_idx on public.brand_offer_applications (offer_id, status);
create trigger brand_offer_applications_set_updated_at before update on public.brand_offer_applications for each row execute function public.set_updated_at();
alter table public.brand_offer_applications enable row level security;
revoke all on public.brand_offer_applications from anon, authenticated;
grant select on public.brand_offer_applications to authenticated;
grant insert (offer_id, workspace_id, message, profile) on public.brand_offer_applications to authenticated;
grant update (message) on public.brand_offer_applications to authenticated;

create policy brand_offer_applications_select on public.brand_offer_applications for select to authenticated using (
  user_id = (select auth.uid())
  or exists (select 1 from public.brand_offers o where o.id = offer_id and o.user_id = (select auth.uid()))
);
-- Solo a una oferta abierta que se ve (marca aprobada, sin caducar) y que no es tuya.
create policy brand_offer_applications_insert on public.brand_offer_applications for insert to authenticated with check (
  user_id = (select auth.uid()) and public.is_workspace_member(workspace_id)
  and exists (select 1 from public.brand_offers o where o.id = offer_id and o.status = 'open'
              and (o.deadline is null or o.deadline >= current_date) and o.user_id <> (select auth.uid()))
);
-- El creador puede corregir su mensaje mientras está pendiente.
create policy brand_offer_applications_update on public.brand_offer_applications for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending') with check (user_id = (select auth.uid()));

-- Aceptar o rechazar: solo la marca dueña de la oferta y solo una solicitud pendiente (o rechazada → aceptada, si se arrepiente).
-- Aceptar respeta las plazas (fila de la oferta bloqueada para que dos aceptaciones a la vez no se pasen).
create or replace function public.marketplace_decide(p_app uuid, p_accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.brand_offer_applications;
  v_offer public.brand_offers;
  v_taken integer;
  v_status text := case when p_accept then 'accepted' else 'rejected' end;
begin
  select * into v_app from public.brand_offer_applications where id = p_app;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into v_offer from public.brand_offers where id = v_app.offer_id for update;
  if v_offer.user_id is distinct from (select auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_app from public.brand_offer_applications where id = p_app for update;
  if v_app.status = v_status then return v_status; end if;
  if not (v_app.status = 'pending' or (v_app.status = 'rejected' and p_accept)) then raise exception 'already_decided' using errcode = 'P0001'; end if;
  if p_accept then
    select count(*) into v_taken from public.brand_offer_applications where offer_id = v_offer.id and status = 'accepted';
    if v_taken >= v_offer.slots then raise exception 'no_slots' using errcode = 'P0001'; end if;
  end if;
  update public.brand_offer_applications set status = v_status, decided_at = now() where id = p_app;
  return v_status;
end $$;
revoke all on function public.marketplace_decide(uuid, boolean) from public, anon;
grant execute on function public.marketplace_decide(uuid, boolean) to authenticated;

-- Retirarse: solo el creador y solo si está pendiente.
create or replace function public.marketplace_withdraw(p_app uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.brand_offer_applications set status = 'withdrawn', decided_at = now()
    where id = p_app and user_id = (select auth.uid()) and status = 'pending' returning 1
  ) select exists (select 1 from u);
$$;
revoke all on function public.marketplace_withdraw(uuid) from public, anon;
grant execute on function public.marketplace_withdraw(uuid) to authenticated;

-- Plazas ocupadas de las ofertas que quien llama puede ver (sin exponer quién se apuntó): definer, pero filtra por lo visible.
create or replace function public.marketplace_offer_counts(p_offers uuid[])
returns table (offer_id uuid, accepted integer, applied integer)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id,
         (select count(*)::int from public.brand_offer_applications a where a.offer_id = o.id and a.status = 'accepted'),
         (select count(*)::int from public.brand_offer_applications a where a.offer_id = o.id and a.status in ('pending', 'accepted'))
  from public.brand_offers o
  where o.id = any (p_offers)
    and (o.user_id = (select auth.uid())
         or (o.status = 'open' and exists (select 1 from public.brand_profiles b where b.id = o.brand_id and b.status = 'approved')));
$$;
revoke all on function public.marketplace_offer_counts(uuid[]) from public, anon;
grant execute on function public.marketplace_offer_counts(uuid[]) to authenticated;

-- Moderación de marcas: solo el servidor (clave de servicio) después de comprobar que quien pide es el dueño de la app.
create or replace function public.marketplace_moderate_brand(p_brand uuid, p_approve boolean, p_note text default null)
returns text
language sql
security definer
set search_path = ''
as $$
  update public.brand_profiles
     set status = case when p_approve then 'approved' else 'rejected' end, review_note = left(p_note, 300), reviewed_at = now()
   where id = p_brand
  returning status;
$$;
revoke all on function public.marketplace_moderate_brand(uuid, boolean, text) from public, anon, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.marketplace_moderate_brand(uuid, boolean, text) to service_role;
  end if;
end $$;
