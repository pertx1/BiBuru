-- Onboarding: edad y «¿Por dónde nos conociste?» en el perfil, modo de «Ropa personalizada» y tipos de negocio nuevos.
-- Solo añade columnas nullable y amplía la lista de tipos: a las cuentas y negocios que ya existen no les cambia nada.

alter table public.profiles
  add column if not exists age_range        text,
  add column if not exists heard_from       text,
  add column if not exists heard_from_other text;

alter table public.profiles drop constraint if exists profiles_age_range_valid;
alter table public.profiles add constraint profiles_age_range_valid
  check (age_range is null or age_range in ('under_16', '16_17', '18_24', '25_34', '35_plus', 'undisclosed'));
alter table public.profiles drop constraint if exists profiles_heard_from_valid;
alter table public.profiles add constraint profiles_heard_from_valid
  check (heard_from is null or heard_from in ('tiktok', 'instagram', 'youtube', 'friend', 'google', 'other'));
alter table public.profiles drop constraint if exists profiles_heard_from_other_len;
alter table public.profiles add constraint profiles_heard_from_other_len
  check (heard_from_other is null or char_length(heard_from_other) <= 80);

-- «Ropa personalizada»: estampa (DTF, serigrafía → Producción) o compra el stock hecho.
alter table public.businesses add column if not exists apparel_mode text;
alter table public.businesses drop constraint if exists businesses_apparel_mode_valid;
alter table public.businesses add constraint businesses_apparel_mode_valid
  check (apparel_mode is null or apparel_mode in ('print', 'stock'));

-- Tipos nuevos: reventa, productos digitales, personalización, foto y vídeo y creador UGC.
alter table public.businesses drop constraint if exists businesses_kind_valid;
alter table public.businesses add constraint businesses_kind_valid
  check (kind is null or kind in (
    'online_shop', 'local_shop', 'custom_apparel', 'services', 'creator', 'personal_brand', 'agency', 'other',
    'resale', 'digital', 'custom_made', 'photo_video', 'ugc'));
