-- BiBuru · Captación: solicitudes de centros educativos (`leads`) y embudo propio sin cookies de terceros (`funnel_events`).
-- Excepción deliberada a la convención por espacio: son datos de la web pública, sin cuenta ni espacio. SOLO el servidor
-- (service_role) los lee y escribe, a través de funciones con su propio límite. RLS activado y sin políticas: la app no los ve.

-- ------------------------------------------------------------------ 1. Solicitudes de información de centros (/centros)
create table public.leads (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null default 'centros' check (kind in ('centros')),
  center_name  text not null check (char_length(center_name) between 2 and 120),
  contact_name text not null check (char_length(contact_name) between 1 and 120),
  email        text not null check (char_length(email) between 3 and 254),
  phone        text check (phone is null or char_length(phone) <= 20),
  role         text check (role is null or char_length(role) <= 80),
  city         text check (city is null or char_length(city) <= 80),
  students     integer check (students is null or students between 1 and 100000),
  message      text check (message is null or char_length(message) <= 1000),
  source       text check (source is null or char_length(source) <= 40),
  created_at   timestamptz not null default now()
);
create index leads_created_idx on public.leads (created_at desc);
create index leads_email_idx on public.leads (lower(email), created_at desc);
alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;

-- Guarda una solicitud con límite: 3 por correo al día y 30 en total por hora (frena el spam sin guardar IPs).
-- Devuelve 'ok' o 'limit'. Serializada con un candado para que el recuento no se pueda saltar en paralelo.
create or replace function public.submit_lead(
  p_center text, p_contact text, p_email text, p_phone text, p_role text, p_city text, p_students integer, p_message text, p_source text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('biburu.submit_lead'));
  if (select count(*) from public.leads where created_at > now() - interval '1 hour') >= 30 then return 'limit'; end if;
  if (select count(*) from public.leads where lower(email) = lower(p_email) and created_at > now() - interval '1 day') >= 3 then return 'limit'; end if;
  insert into public.leads (center_name, contact_name, email, phone, role, city, students, message, source)
  values (p_center, p_contact, lower(p_email), nullif(trim(p_phone), ''), nullif(trim(p_role), ''), nullif(trim(p_city), ''), p_students, nullif(trim(p_message), ''), nullif(trim(p_source), ''));
  return 'ok';
end;
$$;
revoke execute on function public.submit_lead(text, text, text, text, text, text, integer, text, text) from public, anon, authenticated;

-- ------------------------------------------------------------------ 2. Embudo (medición propia, anónima)
-- Sin datos personales: un id aleatorio del navegador (localStorage), la página y la fuente UTM. Ni IP, ni correo, ni cuenta.
create table public.funnel_events (
  id         bigint generated always as identity primary key,
  event      text not null check (event in ('landing_view', 'test_start', 'test_done', 'signup_click', 'signup', 'first_action')),
  anon_id    uuid not null,
  path       text check (path is null or char_length(path) <= 80),
  source     text not null default 'directo' check (char_length(source) between 1 and 40),
  medium     text check (medium is null or char_length(medium) <= 40),
  campaign   text check (campaign is null or char_length(campaign) <= 60),
  created_at timestamptz not null default now()
);
-- Los pasos «de una vez» cuentan una sola vez por navegador.
create unique index funnel_events_once_idx on public.funnel_events (anon_id, event) where event in ('test_start', 'test_done', 'signup', 'first_action');
create index funnel_events_created_idx on public.funnel_events (created_at);
create index funnel_events_anon_idx on public.funnel_events (anon_id, created_at);
alter table public.funnel_events enable row level security;
revoke all on public.funnel_events from anon, authenticated;

-- Apunta un paso. Atribución al primer contacto: la fuente es la del primer evento de ese navegador (si lo hay).
-- Límite: 60 eventos por navegador y hora, y 3.000 en total por minuto. Devuelve 'ok', 'dup' o 'limit'.
create or replace function public.funnel_track(p_event text, p_anon uuid, p_path text, p_source text, p_medium text, p_campaign text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  first_source text; first_medium text; first_campaign text;
  n int;
begin
  if (select count(*) from public.funnel_events where anon_id = p_anon and created_at > now() - interval '1 hour') >= 60 then return 'limit'; end if;
  if (select count(*) from public.funnel_events where created_at > now() - interval '1 minute') >= 3000 then return 'limit'; end if;
  select source, medium, campaign into first_source, first_medium, first_campaign
    from public.funnel_events where anon_id = p_anon order by created_at, id limit 1;
  insert into public.funnel_events (event, anon_id, path, source, medium, campaign)
  values (p_event, p_anon, p_path,
          coalesce(first_source, nullif(p_source, ''), 'directo'),
          case when first_source is not null then first_medium else nullif(p_medium, '') end,
          case when first_source is not null then first_campaign else nullif(p_campaign, '') end)
  on conflict (anon_id, event) where event in ('test_start', 'test_done', 'signup', 'first_action') do nothing;
  get diagnostics n = row_count;
  return case when n = 1 then 'ok' else 'dup' end;
end;
$$;
revoke execute on function public.funnel_track(text, uuid, text, text, text, text) from public, anon, authenticated;

-- Panel «Embudo» del dueño: personas distintas por día (Europe/Madrid), fuente y paso.
create or replace function public.funnel_daily(p_from date, p_to date)
returns table (day date, source text, event text, people bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select (created_at at time zone 'Europe/Madrid')::date as day, source, event, count(distinct anon_id) as people
  from public.funnel_events
  where created_at >= (p_from::timestamp at time zone 'Europe/Madrid') and created_at < ((p_to + 1)::timestamp at time zone 'Europe/Madrid')
  group by 1, 2, 3
  order by 1, 2, 3;
$$;
revoke execute on function public.funnel_daily(date, date) from public, anon, authenticated;

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert on public.leads to service_role;
    grant select, insert on public.funnel_events to service_role;
    grant execute on function public.submit_lead(text, text, text, text, text, text, integer, text, text) to service_role;
    grant execute on function public.funnel_track(text, uuid, text, text, text, text) to service_role;
    grant execute on function public.funnel_daily(date, date) to service_role;
  end if;
end $$;
