-- BiBuru · Correos automáticos (17/12). Solo añade.
--
-- La app manda correos por REST (Resend por defecto, Brevo opcional; src/lib/email/). Todo pasa por `email_log`:
--   · una fila por correo con una clave única (`dedupe_key`, p. ej. `waitlist-welcome:<id>`, `launch:<fecha>:<correo>`):
--     encolar dos veces el mismo correo no hace nada (idempotencia, como `notification_log`);
--   · se RECLAMA (`email_claim`: `queued` → `sending`, con candado de 5 min) ANTES de llamar al proveedor;
--   · fallo temporal (429, 5xx, red) = vuelve a `queued` más tarde; 4xx permanente = `failed`; sin proveedor = `skipped`.
--   · el tope diario/mensual del plan gratuito del proveedor (Resend: 100/día, 3.000/mes) se respeta al reclamar:
--     lo que no cabe hoy se queda en cola para mañana (reparto por tandas).
-- `email_suppressions`: bajas (enlace firmado de /baja y cabecera List-Unsubscribe). Los correos de marketing no salen
-- para un correo dado de baja; los transaccionales (fin de prueba, cobro fallido…) sí.
-- Excepción deliberada a «por espacio» (como `waitlist` y `leads`): solo `service_role`; la app nunca los lee.

-- ---------------------------------------------------------------- 1. Registro de correos
create table public.email_log (
  id           uuid primary key default gen_random_uuid(),
  dedupe_key   text not null unique check (char_length(dedupe_key) between 3 and 300),
  to_email     text not null check (char_length(to_email) between 3 and 254 and to_email = lower(to_email)),
  user_id      uuid references auth.users (id) on delete set null,
  kind         text not null check (char_length(kind) between 1 and 40),
  category     text not null check (category in ('marketing', 'transactional')),
  template     text not null check (char_length(template) between 1 and 40),
  params       jsonb not null default '{}'::jsonb,
  -- Orden dentro de la cola (menor = antes): bienvenida 0, puesto de la lista en las campañas, etc.
  priority     integer not null default 1000,
  status       text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'skipped')),
  attempts     integer not null default 0 check (attempts >= 0),
  send_after   timestamptz not null default now(),
  locked_until timestamptz,
  provider     text check (provider is null or char_length(provider) <= 20),
  provider_id  text check (provider_id is null or char_length(provider_id) <= 200),
  error        text check (error is null or char_length(error) <= 300),
  sent_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index email_log_queue_idx on public.email_log (status, send_after) where status in ('queued', 'sending');
create index email_log_sent_idx on public.email_log (sent_at) where sent_at is not null;
create index email_log_user_idx on public.email_log (user_id);
create trigger email_log_set_updated_at before update on public.email_log for each row execute function public.set_updated_at();
alter table public.email_log enable row level security;
revoke all on public.email_log from anon, authenticated;

-- ---------------------------------------------------------------- 2. Bajas
create table public.email_suppressions (
  email      text primary key check (char_length(email) between 3 and 254 and email = lower(email)),
  reason     text not null default 'unsubscribe' check (reason in ('unsubscribe', 'bounce', 'complaint')),
  created_at timestamptz not null default now()
);
alter table public.email_suppressions enable row level security;
revoke all on public.email_suppressions from anon, authenticated;

-- ---------------------------------------------------------------- 3. Campañas (cuándo se encoló cada una por última vez)
create table public.email_campaigns (
  key         text primary key check (char_length(key) between 3 and 120),
  enqueued_at timestamptz not null default now(),
  total       integer not null default 0
);
alter table public.email_campaigns enable row level security;
revoke all on public.email_campaigns from anon, authenticated;

-- ---------------------------------------------------------------- 4. Reclamar correos para enviar
-- Primero los transaccionales (hasta `p_limit`) y después los de marketing (hasta `p_marketing`). Los de marketing de un
-- correo dado de baja se descartan aquí (`skipped`). `p_ids` = solo esos (envío inmediato tras encolar).
-- `for update skip locked`: dos pasadas del cron a la vez nunca reclaman el mismo correo.
create or replace function public.email_claim(p_ids uuid[], p_limit integer, p_marketing integer)
returns setof public.email_log
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.email_log e set status = 'skipped', error = 'baja', locked_until = null
   where e.status = 'queued' and e.category = 'marketing'
     and (p_ids is null or e.id = any (p_ids))
     and exists (select 1 from public.email_suppressions s where s.email = e.to_email);

  return query
  update public.email_log e set status = 'sending', attempts = e.attempts + 1, locked_until = now() + interval '5 minutes'
   where e.id in (
     select x.id from public.email_log x
      where x.category = 'transactional' and (p_ids is null or x.id = any (p_ids))
        and ((x.status = 'queued' and x.send_after <= now()) or (x.status = 'sending' and x.locked_until < now()))
      order by x.priority, x.created_at
      limit greatest(coalesce(p_limit, 0), 0)
      for update skip locked)
  returning e.*;
  get diagnostics n = row_count;

  return query
  update public.email_log e set status = 'sending', attempts = e.attempts + 1, locked_until = now() + interval '5 minutes'
   where e.id in (
     select x.id from public.email_log x
      where x.category = 'marketing' and (p_ids is null or x.id = any (p_ids))
        and ((x.status = 'queued' and x.send_after <= now()) or (x.status = 'sending' and x.locked_until < now()))
      order by x.priority, x.created_at
      limit greatest(least(coalesce(p_limit, 0) - n, coalesce(p_marketing, 0)), 0)
      for update skip locked)
  returning e.*;
end;
$$;
revoke all on function public.email_claim(uuid[], integer, integer) from public, anon, authenticated;

-- Cifras para el tope del proveedor y el panel: enviados hoy (día UTC, como cuenta Resend) y este mes, en cola y fallidos.
create or replace function public.email_stats()
returns table (sent_today integer, sent_month integer, queued integer, failed_7d integer, skipped_7d integer, last_sent_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.email_log where sent_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'),
    (select count(*)::int from public.email_log where sent_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'),
    (select count(*)::int from public.email_log where status in ('queued', 'sending')),
    (select count(*)::int from public.email_log where status = 'failed' and updated_at > now() - interval '7 days'),
    (select count(*)::int from public.email_log where status = 'skipped' and updated_at > now() - interval '7 days'),
    (select max(sent_at) from public.email_log);
$$;
revoke all on function public.email_stats() from public, anon, authenticated;

-- ---------------------------------------------------------------- 5. Encolar una campaña para toda la lista de espera
-- Un correo por persona de la lista (sin las bajas), con su código y su puesto en `params` y el puesto como prioridad
-- (los 100 primeros, que tienen el precio fundador, reciben antes). Como mucho una pasada por hora por campaña
-- (así las nuevas apuntadas también entran, sin recorrer la lista cada minuto). Devuelve cuántos encoló.
create or replace function public.email_enqueue_waitlist(p_campaign text, p_kind text, p_template text, p_params jsonb, p_priority_base integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  perform pg_advisory_xact_lock(hashtext('biburu.email_campaign:' || p_campaign));
  if exists (select 1 from public.email_campaigns c where c.key = p_campaign and c.enqueued_at > now() - interval '1 hour') then
    return 0;
  end if;
  insert into public.email_log (dedupe_key, to_email, user_id, kind, category, template, params, priority)
  select p_campaign || ':' || r.email, r.email, r.user_id, p_kind, 'marketing', p_template,
         coalesce(p_params, '{}'::jsonb) || jsonb_build_object('code', r.code, 'rank', r.rank, 'invites', r.invites),
         coalesce(p_priority_base, 0) + r.rank
    from public.waitlist_ranking() r
   where not exists (select 1 from public.email_suppressions s where s.email = r.email)
  on conflict (dedupe_key) do nothing;
  get diagnostics n = row_count;
  insert into public.email_campaigns (key, enqueued_at, total) values (p_campaign, now(), n)
  on conflict (key) do update set enqueued_at = now(), total = public.email_campaigns.total + excluded.total;
  return n;
end;
$$;
revoke all on function public.email_enqueue_waitlist(text, text, text, jsonb, integer) from public, anon, authenticated;

-- Correo de una cuenta (para los avisos del servidor: facturación, afiliados). Solo service_role.
create or replace function public.user_email(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email) from auth.users u where u.id = p_user;
$$;
revoke all on function public.user_email(uuid) from public, anon, authenticated;

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.email_log, public.email_suppressions, public.email_campaigns to service_role;
    grant execute on function public.email_claim(uuid[], integer, integer), public.email_stats(),
      public.email_enqueue_waitlist(text, text, text, jsonb, integer), public.user_email(uuid) to service_role;
  end if;
end $$;

-- /baja es una página pública nueva: se reserva como nombre de «link in bio» (mismo listado en src/lib/bio/slug.ts).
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
    'lista','lanzamiento','baja'
  ]);
$$;
