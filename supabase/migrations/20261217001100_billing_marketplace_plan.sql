-- Facturación · el plan también se comprueba en la base de datos al apuntarse a una oferta del tablón de marcas
-- (`marketplace`, Pro o superior). Sin esto, alguien con sesión podía insertar en `brand_offer_applications`
-- directamente por la API saltándose la acción del servidor.
--
-- La base de datos no ve las variables de entorno, así que el servidor le copia lo que necesita en `billing_settings`
-- (una sola fila): `live` = `billingLive()` (hay STRIPE_SECRET_KEY) y `owner_ids` = cuentas del dueño. Lo escribe
-- `scripts/migrate.mjs` en cada despliegue y `syncBillingSettings()` antes de apuntarse. Apagada = sin límites,
-- igual que en la app. Va después de la migración del tablón (20261217000300) porque cambia su política.

create table if not exists public.billing_settings (
  id         boolean primary key default true check (id),
  live       boolean not null default false,
  owner_ids  uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.billing_settings (id) values (true) on conflict do nothing;
alter table public.billing_settings enable row level security;
revoke all on public.billing_settings from public, anon, authenticated;
-- Sin políticas: solo la clave de servicio (y las funciones de abajo) la leen o escriben.
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select, insert, update on public.billing_settings to service_role;
  end if;
end $$;

-- Plan efectivo de una cuenta (mismas reglas que `resolvePlan` en src/lib/billing/effective.ts).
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
  select * into s from public.billing_settings where id;
  if not found or not s.live then return 'max'; end if;           -- facturación apagada: sin límites
  if p_user = any (s.owner_ids) then return 'max'; end if;        -- dueño
  if exists (select 1 from public.billing_state b where b.user_id = p_user and b.trial_ends_at > now()) then
    return 'max';                                                   -- prueba de BiBuru (siempre Max)
  end if;
  select sub.plan into v_sub from public.subscriptions sub
   where sub.user_id = p_user and sub.status in ('active', 'trialing', 'past_due')
   order by case sub.plan when 'max' then 3 when 'pro' then 2 when 'basico' then 1 else 0 end desc
   limit 1;
  return coalesce(v_sub, 'free');
end;
$$;
revoke all on function public.billing_plan_of(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.billing_plan_of(uuid) to service_role;
  end if;
end $$;

-- ¿Mi plan (el de la sesión) llega a `p_min`? Solo pregunta por uno mismo: no deja averiguar el plan de otros.
create or replace function public.billing_my_plan_at_least(p_min text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.billing_plan_of((select auth.uid())) when 'max' then 3 when 'pro' then 2 when 'basico' then 1 else 0 end
      >= case p_min when 'max' then 3 when 'pro' then 2 when 'basico' then 1 else 0 end;
$$;
revoke all on function public.billing_my_plan_at_least(text) from public, anon;
grant execute on function public.billing_my_plan_at_least(text) to authenticated;

-- Apuntarse a una oferta: lo de antes + plan Pro o superior (FEATURE_MIN_PLAN.marketplace).
drop policy if exists brand_offer_applications_insert on public.brand_offer_applications;
create policy brand_offer_applications_insert on public.brand_offer_applications for insert to authenticated with check (
  user_id = (select auth.uid()) and public.is_workspace_member(workspace_id)
  and exists (select 1 from public.brand_offers o where o.id = offer_id and o.status = 'open'
              and (o.deadline is null or o.deadline >= current_date) and o.user_id <> (select auth.uid()))
  and public.billing_my_plan_at_least('pro')
);

-- Nombres de usuario de «link in bio»: se reservan también las rutas de facturación (/afiliados, /anuncios, /r).
-- Mismo listado en src/lib/bio/slug.ts; el test lee la ÚLTIMA definición de las migraciones.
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
    'tareas','terminos','test','tienda','u','vende','vender','www','calculadoras','centros','embudo','tiendas','v','aprender','afiliados','anuncios','r'
  ]);
$$;
