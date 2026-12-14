-- Onboarding de cuenta y perfiles a medida (ver docs/PLAN-ONBOARDING.md). Solo añade columnas.
-- Al dueño no le cambia nada: las cuentas y negocios que ya existen quedan como «hechos» y con todos los módulos.

alter table public.profiles
  add column if not exists use_cases       text[] not null default '{}',
  add column if not exists onboarding_step text check (onboarding_step is null or char_length(onboarding_step) <= 40),
  add column if not exists onboarding      jsonb,  -- respuestas (validadas con Zod en la app); nunca la firma dibujada
  add column if not exists onboarded_at    timestamptz;

alter table public.profiles drop constraint if exists profiles_use_cases_valid;
alter table public.profiles add constraint profiles_use_cases_valid
  check (use_cases <@ array['products', 'services', 'content', 'clients', 'personal']::text[]);

alter table public.businesses
  add column if not exists kind         text,
  add column if not exists modules      text[] not null default '{}',
  add column if not exists onboarded_at timestamptz,
  add column if not exists brand        jsonb,
  add column if not exists goal_hint    text check (goal_hint is null or char_length(goal_hint) <= 200);

alter table public.businesses drop constraint if exists businesses_kind_valid;
alter table public.businesses add constraint businesses_kind_valid
  check (kind is null or kind in ('online_shop', 'local_shop', 'custom_apparel', 'services', 'creator', 'personal_brand', 'agency', 'other'));
alter table public.businesses drop constraint if exists businesses_modules_valid;
alter table public.businesses add constraint businesses_modules_valid
  check (modules <@ array['sales', 'stock', 'production', 'expenses', 'content', 'social', 'goals']::text[]);

-- Lo que ya existe: hecho y con todo encendido (producción solo donde ya estaba activa).
update public.profiles set onboarded_at = coalesce(created_at, now()) where onboarded_at is null;
update public.businesses
   set onboarded_at = coalesce(created_at, now()),
       modules = array['sales', 'stock', 'expenses', 'content', 'social', 'goals']::text[]
                 || case when production_enabled then array['production']::text[] else '{}'::text[] end
 where onboarded_at is null;
