-- BiBuru · Anuncios propios del plan gratis («Pásate a Max», ofertas de marcas, herramientas). Pocos: como mucho uno por pantalla.
-- Solo añade. Excepción deliberada: no son de ningún espacio. Lectura para cualquier cuenta con sesión, solo de los activos
-- y en sus fechas; escribir solo el servidor (panel del dueño, con la clave de servicio).
create table public.house_ads (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 80),
  body        text check (body is null or char_length(body) <= 200),
  image_url   text check (image_url is null or (char_length(image_url) <= 500 and image_url ~ '^https://')),
  link_url    text not null check (char_length(link_url) <= 500 and (link_url ~ '^https://' or link_url ~ '^/[^/]')),
  cta         text check (cta is null or char_length(cta) <= 30),
  -- Pantallas donde puede salir: home, orders, redes.
  placements  text[] not null default array['home', 'orders', 'redes']
                check (placements <@ array['home', 'orders', 'redes']::text[] and cardinality(placements) between 1 and 3),
  weight      integer not null default 1 check (weight between 1 and 100),
  starts_at   timestamptz,
  ends_at     timestamptz,
  active      boolean not null default true,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create trigger house_ads_set_updated_at before update on public.house_ads for each row execute function public.set_updated_at();
alter table public.house_ads enable row level security;
revoke all on public.house_ads from anon, authenticated;
grant select on public.house_ads to authenticated;
create policy house_ads_read_live on public.house_ads for select to authenticated using (
  active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
);
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.house_ads to service_role;
  end if;
end $$;
