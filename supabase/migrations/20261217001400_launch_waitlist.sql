-- BiBuru · Prelanzamiento: tres modos de facturación sin volver a desplegar y lista de espera con invitaciones (17/12). Solo añade.
--
-- 1. `billing_settings` gana el modo que elige el dueño en /lanzamiento y la fecha de lanzamiento:
--      · `mode = 'off'`       → «Todo incluido» como antes de cobrar (vuelta atrás). Sin límites para nadie.
--      · `mode = 'prelaunch'` → (por defecto) los planes SE APLICAN (Gratis para todos salvo el dueño) pero no se puede pagar.
--                               Pasa solo a «live» cuando hay clave de Stripe (`live`) y ya llegó `launch_at`.
--      · `mode = 'live'`      → «Lanzar ahora»: se cobra en cuanto hay clave de Stripe (sin clave sigue en prelanzamiento).
--    La fase efectiva la calcula `billing_phase()` (aquí) y `resolvePhase()` (src/lib/launch/phase.ts) con las mismas reglas.
--    `live` sigue siendo la copia de «hay STRIPE_SECRET_KEY y lista de dueño» que escriben `scripts/migrate.mjs` y
--    `syncBillingSettings()`; `owner_list` = hay lista de dueño (sin ella todas las cuentas son del dueño: fase «off»).
--    Ninguno de los dos pisa `mode` ni `launch_at` (solo los cambia el dueño).
-- 2. `billing_plan_of` y `billing_is_live` pasan a mirar la fase: en prelanzamiento se aplican los planes, pero la comisión
--    del tablón de marcas NO se cobra (aceptar funciona gratis, para no frenar a las primeras marcas).
-- 3. `waitlist`: lista de espera (excepción deliberada a «por espacio», como `leads`: datos de la web pública; solo service_role).
--    Cada persona tiene un código para invitar; cada apuntada con su enlace la adelanta `WAITLIST_JUMP` (5) puestos.

-- ---------------------------------------------------------------- 1. Modo y fecha de lanzamiento
alter table public.billing_settings
  add column if not exists mode text not null default 'prelaunch' check (mode in ('off', 'prelaunch', 'live')),
  add column if not exists launch_at timestamptz,
  add column if not exists owner_list boolean not null default false;
-- Quien ya tenía la facturación encendida (`live`) tenía lista de dueño.
update public.billing_settings set owner_list = true where live and not owner_list;

-- Fase efectiva: 'off' | 'prelaunch' | 'live'. Sin lista de dueño todas las cuentas lo son (como en la app): 'off'.
create or replace function public.billing_phase()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when s.mode = 'off' or not s.owner_list then 'off'
      when s.live and (s.mode = 'live' or (s.launch_at is not null and s.launch_at <= now())) then 'live'
      else 'prelaunch'
    end
    from public.billing_settings s where s.id), 'off');
$$;
revoke all on function public.billing_phase() from public, anon;
grant execute on function public.billing_phase() to authenticated;

-- Plan efectivo de una cuenta: en «off», Max para todos; si no, las reglas de siempre (dueño, prueba, suscripción, Gratis).
create or replace function public.billing_plan_of(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.billing_settings;
  v_sub text;
begin
  if public.billing_phase() = 'off' then return 'max'; end if;       -- facturación apagada: sin límites
  select * into s from public.billing_settings where id;
  if p_user = any (s.owner_ids) then return 'max'; end if;          -- dueño
  if exists (select 1 from public.billing_state b where b.user_id = p_user and b.trial_ends_at > now()) then
    return 'max';                                                     -- prueba antigua de BiBuru (siempre Max)
  end if;
  select sub.plan into v_sub from public.subscriptions sub
   where sub.user_id = p_user and sub.status in ('active', 'trialing', 'past_due')
   order by case sub.plan when 'max' then 3 when 'pro' then 2 when 'basico' then 1 else 0 end desc
   limit 1;
  return coalesce(v_sub, 'free');
end;
$$;

-- ¿Se cobra ya? Solo en fase «live». En prelanzamiento el tablón acepta sin comisión (`marketplace_decide` la usa).
create or replace function public.billing_is_live()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.billing_phase() = 'live';
$$;

-- ---------------------------------------------------------------- 2. Lista de espera
create table if not exists public.waitlist (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (char_length(email) between 3 and 254 and email = lower(email)),
  user_id     uuid references auth.users (id) on delete set null,
  code        text not null unique check (code ~ '^[a-z0-9]{6,12}$'),
  referrer_id uuid references public.waitlist (id) on delete set null,
  source      text check (source is null or char_length(source) <= 40),
  medium      text check (medium is null or char_length(medium) <= 40),
  campaign    text check (campaign is null or char_length(campaign) <= 60),
  -- Huella de la IP (sha-256 con sal, la calcula el servidor): solo para el límite por IP; nunca la IP.
  ip_hash     text check (ip_hash is null or char_length(ip_hash) <= 64),
  notified_at timestamptz,
  created_at  timestamptz not null default now(),
  check (referrer_id is distinct from id)
);
create unique index if not exists waitlist_email_idx on public.waitlist (email);
create unique index if not exists waitlist_user_idx on public.waitlist (user_id) where user_id is not null;
create index if not exists waitlist_referrer_idx on public.waitlist (referrer_id);
create index if not exists waitlist_created_idx on public.waitlist (created_at, id);
create index if not exists waitlist_ip_idx on public.waitlist (ip_hash, created_at) where ip_hash is not null;
alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;

-- Puestos: orden de llegada menos 5 por cada persona invitada; en un empate va delante quien ha invitado más (así cada
-- invitación adelanta exactamente 5 puestos) y, si no, quien llegó antes. Igual que `rankWaitlist` en TS.
create or replace function public.waitlist_ranking()
returns table (id uuid, code text, email text, user_id uuid, invites integer, seq integer, rank integer, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select w.id, w.code, w.email, w.user_id, w.created_at,
           row_number() over (order by w.created_at, w.id)::int as seq,
           (select count(*)::int from public.waitlist r where r.referrer_id = w.id) as invites
    from public.waitlist w
  )
  select b.id, b.code, b.email, b.user_id, b.invites, b.seq,
         row_number() over (order by b.seq - 5 * b.invites, b.invites desc, b.seq)::int as rank, b.created_at
  from base b;
$$;
revoke all on function public.waitlist_ranking() from public, anon, authenticated;

-- Estado de una persona (por código, cuenta o correo): puesto, invitadas y total. Sin fila = vacío.
create or replace function public.waitlist_status(p_code text, p_user uuid, p_email text)
returns table (code text, rank integer, invites integer, total integer, founder boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.code, r.rank, r.invites, (select count(*)::int from public.waitlist), r.rank <= 100
  from public.waitlist_ranking() r
  where (p_code is not null and r.code = lower(p_code))
     or (p_user is not null and r.user_id = p_user)
     or (p_email is not null and r.email = lower(trim(p_email)))
  order by (r.user_id is not distinct from p_user) desc
  limit 1;
$$;
revoke all on function public.waitlist_status(text, uuid, text) from public, anon, authenticated;

-- Apuntarse. Una fila por correo (y por cuenta). Devuelve el estado ('ok' | 'exists' | 'limit') y el código.
-- Límites: 10 por IP y hora, 600 en total por hora. Serializada con un candado (el recuento no se salta en paralelo).
create or replace function public.waitlist_join(p_email text, p_user uuid, p_ref text, p_source text, p_medium text, p_campaign text, p_ip_hash text)
returns table (status text, code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_row public.waitlist;
  v_ref uuid;
  v_code text;
begin
  perform pg_advisory_xact_lock(hashtext('biburu.waitlist_join'));
  select * into v_row from public.waitlist w where w.email = v_email or (p_user is not null and w.user_id = p_user)
   order by (w.user_id is not distinct from p_user) desc limit 1;
  if found then
    if p_user is not null and v_row.user_id is null
       and not exists (select 1 from public.waitlist w where w.user_id = p_user) then
      update public.waitlist set user_id = p_user where id = v_row.id;
    end if;
    return query select 'exists'::text, v_row.code;
    return;
  end if;
  if p_ip_hash is not null and (select count(*) from public.waitlist w where w.ip_hash = p_ip_hash and w.created_at > now() - interval '1 hour') >= 10 then
    return query select 'limit'::text, null::text; return;
  end if;
  if (select count(*) from public.waitlist w where w.created_at > now() - interval '1 hour') >= 600 then
    return query select 'limit'::text, null::text; return;
  end if;
  if p_ref is not null then select w.id into v_ref from public.waitlist w where w.code = lower(trim(p_ref)); end if;
  loop
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    exit when not exists (select 1 from public.waitlist w where w.code = v_code);
  end loop;
  insert into public.waitlist (email, user_id, code, referrer_id, source, medium, campaign, ip_hash)
  values (v_email, p_user, v_code, v_ref, nullif(left(trim(p_source), 40), ''), nullif(left(trim(p_medium), 40), ''), nullif(left(trim(p_campaign), 60), ''), p_ip_hash);
  return query select 'ok'::text, v_code;
end;
$$;
revoke all on function public.waitlist_join(text, uuid, text, text, text, text, text) from public, anon, authenticated;

-- ¿Tiene prioridad para el precio fundador? Entre los 100 primeros puestos (por cuenta o correo).
create or replace function public.waitlist_founder_priority(p_user uuid, p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.waitlist_status(null, p_user, p_email) s where s.founder);
$$;
revoke all on function public.waitlist_founder_priority(uuid, text) from public, anon, authenticated;

-- Panel del dueño: apuntadas por día (Europe/Madrid) y origen.
create or replace function public.waitlist_daily(p_from date, p_to date)
returns table (day date, source text, people bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select (created_at at time zone 'Europe/Madrid')::date, coalesce(source, 'directo'), count(*)
  from public.waitlist
  where created_at >= (p_from::timestamp at time zone 'Europe/Madrid') and created_at < ((p_to + 1)::timestamp at time zone 'Europe/Madrid')
  group by 1, 2 order by 1, 2;
$$;
revoke all on function public.waitlist_daily(date, date) from public, anon, authenticated;

-- Para las páginas públicas y la app (también sin sesión): modo, fecha y nº de apuntadas SOLO si es real y ≥ 50.
create or replace function public.launch_info()
returns table (mode text, launch_at timestamptz, phase text, signups integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.mode, s.launch_at, public.billing_phase(),
         (select case when count(*) >= 50 then count(*)::int end from public.waitlist)
  from public.billing_settings s where s.id;
$$;
revoke all on function public.launch_info() from public;
grant execute on function public.launch_info() to anon, authenticated;

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.waitlist to service_role;
    grant execute on function public.billing_phase(), public.launch_info(), public.waitlist_ranking(), public.waitlist_status(text, uuid, text),
      public.waitlist_join(text, uuid, text, text, text, text, text), public.waitlist_founder_priority(uuid, text),
      public.waitlist_daily(date, date) to service_role;
  end if;
end $$;

-- Nombres de «link in bio»: se reservan las rutas nuevas (/lista y /lanzamiento). Mismo listado en src/lib/bio/slug.ts.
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
    'tareas','terminos','test','tienda','u','vende','vender','www','calculadoras','centros','embudo','tiendas','v','aprender','afiliados','anuncios','r',
    'lista','lanzamiento'
  ]);
$$;
