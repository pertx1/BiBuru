-- BiBuru · Estudio IA: imágenes y vídeos con IA pagados con créditos de recarga. Ver src/lib/ai-studio/ y CLAUDE.md › «Estudio IA».
-- Solo añade. Excepción deliberada a la convención por espacio (como `billing_state`): los créditos son de la PERSONA,
-- así que todo va con RLS por `user_id` y la app solo LEE. Escribe el servidor con la clave de servicio y estas funciones
-- `security definer` (reservar, devolver, recargar y regalar), que bloquean el saldo con `for update`: nunca queda negativo.

-- ---------------------------------------------------------------- 1. Ajustes del Estudio (una fila; los edita el dueño)
create table public.studio_settings (
  id                 smallint primary key default 1 check (id = 1),
  -- Euros por dólar × 1.000.000 (fal.ai cobra en $). Por defecto 0,95 €/$: mejor pecar de caro.
  usd_eur_ppm        integer not null default 950000 check (usd_eur_ppm between 500000 and 1500000),
  -- Coste del proveedor que cubre 1 crédito, en micro-euros (10.000 = 0,01 €).
  credit_value_micro integer not null default 10000 check (credit_value_micro between 1000 and 1000000),
  -- Comisión de Stripe (tarjetas del EEE): 1,5 % + 0,25 €.
  stripe_percent_bp  integer not null default 150 check (stripe_percent_bp between 0 and 1000),
  stripe_fixed_cents integer not null default 25 check (stripe_fixed_cents between 0 and 200),
  -- Precios con IVA incluido (21 %): el IVA no es beneficio.
  vat_bp             integer not null default 2100 check (vat_bp between 0 and 3000),
  -- Colchón por si el proveedor sube precios (500 = 5 %).
  buffer_bp          integer not null default 500 check (buffer_bp between 0 and 5000),
  -- Beneficio neto buscado por recarga (tras IVA, Stripe y coste del proveedor).
  min_profit_cents   integer not null default 100 check (min_profit_cents between 0 and 2000),
  max_profit_cents   integer not null default 200 check (max_profit_cents between 0 and 5000),
  -- Packs de recarga (precio con IVA, en céntimos).
  packs              integer[] not null default '{499,999,1999}' check (cardinality(packs) between 1 and 6),
  updated_at         timestamptz not null default now(),
  check (max_profit_cents >= min_profit_cents)
);
insert into public.studio_settings (id) values (1) on conflict do nothing;
alter table public.studio_settings enable row level security;
revoke all on public.studio_settings from anon, authenticated;
grant select on public.studio_settings to authenticated;
create policy studio_settings_read on public.studio_settings for select to authenticated using (true);

-- ---------------------------------------------------------------- 2. Catálogo de modelos (global; lo edita el dueño)
-- `style` = cómo se construye la petición (código en src/lib/ai-studio/catalog.ts). Precio en micro-dólares por unidad
-- (imagen, megapíxel o segundo de vídeo), copiado de fal.ai con su fecha: REVISAR de vez en cuando.
-- `credits_per_unit` null = se calcula del coste; un número = lo fija el dueño. Sin precio confirmado = desactivado.
create table public.studio_models (
  id               text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  kind             text not null check (kind in ('image', 'video')),
  label            text not null check (char_length(label) between 1 and 60),
  description      text not null default '' check (char_length(description) <= 200),
  style            text not null check (style in ('flux', 'nano', 'seedream', 'ideogram', 'kling', 'veo', 'minimax', 'wan', 'seedance')),
  provider         text not null default 'fal' check (provider in ('fal')),
  endpoint         text check (endpoint is null or endpoint ~ '^[a-z0-9][a-z0-9./_-]{2,120}$'),
  endpoint_i2v     text check (endpoint_i2v is null or endpoint_i2v ~ '^[a-z0-9][a-z0-9./_-]{2,120}$'),
  unit             text not null check (unit in ('image', 'megapixel', 'second')),
  usd_micro_per_unit integer check (usd_micro_per_unit is null or usd_micro_per_unit between 1 and 10000000),
  credits_per_unit integer check (credits_per_unit is null or credits_per_unit between 1 and 100000),
  durations        integer[] not null default '{}',
  aspects          text[] not null default '{9:16,1:1,16:9}' check (aspects <@ array['9:16', '1:1', '16:9']),
  active           boolean not null default false,
  sort             integer not null default 0,
  price_checked_on date,
  price_source     text check (price_source is null or char_length(price_source) <= 300),
  note             text check (note is null or char_length(note) <= 300),
  updated_at       timestamptz not null default now(),
  check (not active or usd_micro_per_unit is not null),
  check (endpoint is not null or endpoint_i2v is not null)
);
create trigger studio_models_set_updated_at before update on public.studio_models for each row execute function public.set_updated_at();
alter table public.studio_models enable row level security;
revoke all on public.studio_models from anon, authenticated;
grant select on public.studio_models to authenticated;
create policy studio_models_read on public.studio_models for select to authenticated using (true);

-- Precios consultados el 16/12/2026 en https://fal.ai/pricing y en la ficha de cada modelo (https://fal.ai/models/<id>/llms.txt).
insert into public.studio_models (id, kind, label, description, style, endpoint, endpoint_i2v, unit, usd_micro_per_unit, durations, aspects, active, sort, price_checked_on, price_source, note) values
  ('flux-schnell', 'image', 'FLUX.1 schnell', 'La más rápida y barata. Buena para probar ideas.', 'flux',
   'fal-ai/flux/schnell', null, 'megapixel', 3000, '{}', '{9:16,1:1,16:9}', true, 10, '2026-12-16',
   'https://fal.ai/models/fal-ai/flux/schnell/llms.txt', 'Revisar: 0,003 $ por megapíxel (se cobra 1 MP por imagen, hacia arriba).'),
  ('flux-2', 'image', 'FLUX 2', 'Más detalle y texto más limpio que schnell.', 'flux',
   'fal-ai/flux-2', null, 'megapixel', 12000, '{}', '{9:16,1:1,16:9}', true, 20, '2026-12-16',
   'https://fal.ai/models/fal-ai/flux-2/llms.txt', 'Revisar: 0,012 $ por megapíxel (se cobra 1 MP por imagen, hacia arriba).'),
  ('nano-banana', 'image', 'Nano Banana (Gemini)', 'La imagen de Google: sigue muy bien las instrucciones.', 'nano',
   'fal-ai/nano-banana', null, 'image', 39800, '{}', '{9:16,1:1,16:9}', true, 30, '2026-12-16',
   'https://fal.ai/models/fal-ai/nano-banana/llms.txt', 'Revisar: 0,0398 $ por imagen.'),
  ('seedream-4-5', 'image', 'Seedream 4.5', 'Fotos muy realistas a 2K.', 'seedream',
   'fal-ai/bytedance/seedream/v4.5/text-to-image', null, 'image', 40000, '{}', '{9:16,1:1,16:9}', true, 40, '2026-12-16',
   'https://fal.ai/models/fal-ai/bytedance/seedream/v4.5/text-to-image/llms.txt', 'Revisar: 0,04 $ por imagen.'),
  ('ideogram', 'image', 'Ideogram', 'Carteles con texto.', 'ideogram',
   'fal-ai/ideogram/v3', null, 'image', null, '{}', '{9:16,1:1,16:9}', false, 50, null,
   null, 'Desactivado: no aparece en la tabla de precios de fal.ai consultada el 16/12/2026; confirmar precio y parámetros antes de activarlo.'),
  ('minimax-h3-turbo', 'video', 'MiniMax H3 Turbo', 'Vídeo barato a 768p, de texto o desde una imagen.', 'minimax',
   'minimax/h3-max-turbo/text-to-video', 'minimax/h3-max-turbo/image-to-video', 'second', 40000, '{6,10}', '{9:16,1:1,16:9}', true, 110, '2026-12-16',
   'https://fal.ai/models/minimax/h3-max-turbo/text-to-video/llms.txt', 'Revisar: 0,04 $/s a 768p (0,025 $ a 480p, 0,08 $ a 1080p).'),
  ('kling-2-6', 'video', 'Kling 2.6 Pro', 'Movimiento muy natural. Sin sonido.', 'kling',
   'fal-ai/kling-video/v2.6/pro/text-to-video', 'fal-ai/kling-video/v2.6/pro/image-to-video', 'second', 70000, '{5,10}', '{9:16,1:1,16:9}', true, 120, '2026-12-16',
   'https://fal.ai/models/fal-ai/kling-video/v2.6/pro/text-to-video/llms.txt', 'Revisar: 0,07 $/s sin sonido (0,14 $ con sonido).'),
  ('wan-3', 'video', 'Wan 3.0', 'Anima una foto tuya (solo desde imagen), 720p.', 'wan',
   null, 'alibaba/wan-3.0/image-to-video', 'second', 100000, '{5,10}', '{9:16,1:1,16:9}', true, 130, '2026-12-16',
   'https://fal.ai/models/alibaba/wan-3.0/image-to-video/llms.txt', 'Revisar: 0,10 $/s a 720p (0,05 $ a 480p, 0,20 $ a 1080p).'),
  ('veo-3-1-fast', 'video', 'Veo 3.1 Fast (con sonido)', 'El de Google, con audio. El más caro.', 'veo',
   'fal-ai/veo3.1/fast', 'fal-ai/veo3.1/fast/image-to-video', 'second', 150000, '{4,6,8}', '{9:16,16:9}', true, 140, '2026-12-16',
   'https://fal.ai/models/fal-ai/veo3.1/fast/llms.txt', 'Revisar: 0,15 $/s con sonido a 720p (0,10 $ sin sonido).'),
  ('seedance-2-fast', 'video', 'Seedance 2.0 Fast', 'Vídeo de ByteDance.', 'seedance',
   'bytedance/seedance-2.0/fast/text-to-video', 'bytedance/seedance-2.0/fast/image-to-video', 'second', null, '{5,10}', '{9:16,1:1,16:9}', false, 150, '2026-12-16',
   'https://fal.ai/pricing', 'Desactivado: fal.ai lo cobra por tokens (0,0112 $ por 1.000), no por segundo; falta confirmar cuántos tokens lleva un segundo.')
on conflict (id) do nothing;

-- ---------------------------------------------------------------- 3. Saldo de créditos por persona
create table public.studio_wallets (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  balance     integer not null default 0 check (balance >= 0),
  updated_at  timestamptz not null default now()
);
create trigger studio_wallets_set_updated_at before update on public.studio_wallets for each row execute function public.set_updated_at();
alter table public.studio_wallets enable row level security;
revoke all on public.studio_wallets from anon, authenticated;
grant select on public.studio_wallets to authenticated;
create policy studio_wallets_own on public.studio_wallets for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 4. Generaciones
create table public.studio_generations (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  workspace_id        uuid not null references public.workspaces (id) on delete cascade,
  model_id            text not null references public.studio_models (id),
  kind                text not null check (kind in ('image', 'video')),
  prompt              text not null check (char_length(prompt) between 3 and 1500),
  aspect              text not null check (aspect in ('9:16', '1:1', '16:9')),
  duration_s          integer check (duration_s is null or duration_s between 1 and 30),
  -- Imagen de referencia (subida por la persona a su carpeta del bucket) y la casilla «soy yo / tengo permiso» con su hora.
  ref_path            text check (ref_path is null or char_length(ref_path) <= 300),
  ref_consent         boolean not null default false,
  ref_consent_at      timestamptz,
  credits             integer not null check (credits > 0),
  cost_usd_micro      integer not null default 0 check (cost_usd_micro >= 0),
  cost_eur_micro      integer not null default 0 check (cost_eur_micro >= 0),
  status              text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'blocked')),
  provider            text not null default 'fal',
  provider_request_id text check (provider_request_id is null or char_length(provider_request_id) <= 200),
  status_url          text check (status_url is null or char_length(status_url) <= 500),
  response_url        text check (response_url is null or char_length(response_url) <= 500),
  result_path         text check (result_path is null or char_length(result_path) <= 300),
  result_mime         text check (result_mime is null or result_mime in ('image/jpeg', 'image/png', 'image/webp', 'video/mp4')),
  result_bytes        bigint check (result_bytes is null or result_bytes > 0),
  error               text check (error is null or char_length(error) <= 300),
  polls               integer not null default 0,
  refunded_at         timestamptz,
  post_id             uuid,
  expires_at          timestamptz,
  finished_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (ref_path is null or ref_consent)
);
create index studio_generations_user_idx on public.studio_generations (user_id, created_at desc);
create index studio_generations_pending_idx on public.studio_generations (created_at) where status in ('queued', 'running');
create trigger studio_generations_set_updated_at before update on public.studio_generations for each row execute function public.set_updated_at();
alter table public.studio_generations enable row level security;
revoke all on public.studio_generations from anon, authenticated;
grant select on public.studio_generations to authenticated;
create policy studio_generations_own on public.studio_generations for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 5. Movimientos de créditos
create table public.studio_ledger (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  kind              text not null check (kind in ('topup', 'spend', 'refund', 'gift', 'adjust')),
  credits           integer not null check (credits <> 0),
  balance_after     integer not null check (balance_after >= 0),
  generation_id     uuid references public.studio_generations (id) on delete set null,
  stripe_session_id text unique check (stripe_session_id is null or char_length(stripe_session_id) <= 255),
  gift_key          text check (gift_key is null or char_length(gift_key) <= 80),
  amount_cents      integer check (amount_cents is null or amount_cents >= 0),
  note              text check (note is null or char_length(note) <= 200),
  created_at        timestamptz not null default now(),
  unique (user_id, gift_key)
);
create index studio_ledger_user_idx on public.studio_ledger (user_id, created_at desc);
-- Una sola devolución por generación.
create unique index studio_ledger_refund_once on public.studio_ledger (generation_id) where kind = 'refund';
alter table public.studio_ledger enable row level security;
revoke all on public.studio_ledger from anon, authenticated;
grant select on public.studio_ledger to authenticated;
create policy studio_ledger_own on public.studio_ledger for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- 6. Funciones (solo servidor)
-- Suma (o resta) créditos con el saldo bloqueado; nunca deja el saldo negativo. Devuelve el saldo nuevo.
create or replace function public.studio_apply(p_user uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_balance integer;
begin
  insert into public.studio_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  select balance into v_balance from public.studio_wallets where user_id = p_user for update;
  if v_balance + p_delta < 0 then raise exception 'insufficient_credits' using errcode = 'P0001'; end if;
  update public.studio_wallets set balance = v_balance + p_delta where user_id = p_user;
  return v_balance + p_delta;
end $$;
revoke all on function public.studio_apply(uuid, integer) from public, anon, authenticated;

-- Reserva los créditos y crea la generación «en cola» en la misma transacción. Sin saldo: 'insufficient_credits'.
create or replace function public.studio_reserve(
  p_user uuid, p_ws uuid, p_model text, p_prompt text, p_aspect text, p_duration integer,
  p_ref_path text, p_ref_consent boolean, p_credits integer, p_cost_usd_micro integer, p_cost_eur_micro integer
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_model public.studio_models; v_id uuid; v_balance integer;
begin
  if p_credits is null or p_credits <= 0 then raise exception 'bad_credits' using errcode = 'P0001'; end if;
  select * into v_model from public.studio_models where id = p_model;
  if not found or not v_model.active then raise exception 'model_inactive' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = p_user) then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  v_balance := public.studio_apply(p_user, -p_credits);
  insert into public.studio_generations (user_id, workspace_id, model_id, kind, prompt, aspect, duration_s, ref_path, ref_consent, ref_consent_at, credits, cost_usd_micro, cost_eur_micro)
  values (p_user, p_ws, p_model, v_model.kind, p_prompt, p_aspect, p_duration, p_ref_path, coalesce(p_ref_consent, false),
          case when p_ref_path is not null and p_ref_consent then now() end, p_credits, coalesce(p_cost_usd_micro, 0), coalesce(p_cost_eur_micro, 0))
  returning id into v_id;
  insert into public.studio_ledger (user_id, kind, credits, balance_after, generation_id, note)
  values (p_user, 'spend', -p_credits, v_balance, v_id, left(v_model.label, 200));
  return v_id;
end $$;
revoke all on function public.studio_reserve(uuid, uuid, text, text, text, integer, text, boolean, integer, integer, integer) from public, anon, authenticated;

-- Falla o se rechaza: devuelve los créditos UNA vez (idempotente) y marca la generación. Devuelve true si devolvió.
create or replace function public.studio_refund(p_gen uuid, p_status text, p_error text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_gen public.studio_generations; v_balance integer;
begin
  if p_status not in ('failed', 'blocked') then raise exception 'bad_status' using errcode = 'P0001'; end if;
  select * into v_gen from public.studio_generations where id = p_gen for update;
  if not found or v_gen.refunded_at is not null or v_gen.status = 'done' then return false; end if;
  v_balance := public.studio_apply(v_gen.user_id, v_gen.credits);
  update public.studio_generations
     set status = p_status, error = left(p_error, 300), refunded_at = now(), finished_at = coalesce(finished_at, now())
   where id = p_gen;
  insert into public.studio_ledger (user_id, kind, credits, balance_after, generation_id, note)
  values (v_gen.user_id, 'refund', v_gen.credits, v_balance, p_gen, case when p_status = 'blocked' then 'Rechazada por seguridad' else 'Falló: devuelto' end);
  return true;
end $$;
revoke all on function public.studio_refund(uuid, text, text) from public, anon, authenticated;

-- Recarga pagada (webhook de Stripe): idempotente por sesión de Checkout. Devuelve 'credited' o 'duplicate'.
create or replace function public.studio_topup(p_user uuid, p_session text, p_credits integer, p_amount integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_balance integer;
begin
  if p_credits is null or p_credits <= 0 or p_session is null or p_session = '' then raise exception 'bad_topup' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('studio_topup:' || p_session));
  if exists (select 1 from public.studio_ledger where stripe_session_id = p_session) then return 'duplicate'; end if;
  v_balance := public.studio_apply(p_user, p_credits);
  insert into public.studio_ledger (user_id, kind, credits, balance_after, stripe_session_id, amount_cents, note)
  values (p_user, 'topup', p_credits, v_balance, left(p_session, 255), p_amount, 'Recarga');
  return 'credited';
end $$;
revoke all on function public.studio_topup(uuid, text, integer, integer) from public, anon, authenticated;

-- Regalo (créditos del plan cada mes, o del dueño): idempotente por clave. Devuelve true si lo dio.
create or replace function public.studio_gift(p_user uuid, p_key text, p_credits integer, p_note text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_balance integer;
begin
  if p_credits is null or p_credits = 0 or p_key is null or p_key = '' then return false; end if;
  perform pg_advisory_xact_lock(hashtext('studio_gift:' || p_user::text || ':' || p_key));
  if exists (select 1 from public.studio_ledger where user_id = p_user and gift_key = p_key) then return false; end if;
  v_balance := public.studio_apply(p_user, p_credits);
  insert into public.studio_ledger (user_id, kind, credits, balance_after, gift_key, note)
  values (p_user, case when p_credits > 0 then 'gift' else 'adjust' end, p_credits, v_balance, left(p_key, 80), left(p_note, 200));
  return true;
end $$;
revoke all on function public.studio_gift(uuid, text, integer, text) from public, anon, authenticated;

-- Gasto del mes (Europa/Madrid) en el proveedor, en micro-euros: lo que no se devolvió.
create or replace function public.studio_month_cost()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(cost_eur_micro), 0)::bigint
  from public.studio_generations
  where refunded_at is null
    and created_at >= (date_trunc('month', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid');
$$;
revoke all on function public.studio_month_cost() from public, anon, authenticated;

do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.studio_settings, public.studio_models, public.studio_wallets, public.studio_generations, public.studio_ledger to service_role;
    grant execute on function public.studio_apply(uuid, integer), public.studio_reserve(uuid, uuid, text, text, text, integer, text, boolean, integer, integer, integer),
      public.studio_refund(uuid, text, text), public.studio_topup(uuid, text, integer, integer), public.studio_gift(uuid, text, integer, text), public.studio_month_cost() to service_role;
  end if;
end $$;

-- ---------------------------------------------------------------- 7. Bucket privado (sin políticas: solo el servidor sube y firma URLs)
-- Ruta: <workspace_id>/<user_id>/{ref|out}/<archivo>. 100 MB por archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-studio', 'ai-studio', false, 104857600, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4'])
on conflict (id) do nothing;
