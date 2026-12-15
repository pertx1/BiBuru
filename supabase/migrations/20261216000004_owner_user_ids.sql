-- Cuentas del dueño por correo (OWNER_EMAILS / ALLOWED_EMAILS). La usan los crons de Noticias y Vídeos y las rutas con clave
-- (widget de iPhone, atajo Compartir, conector de Claude) para no trabajar ni gastar IA en cuentas que no tienen esas funciones.
-- Solo el servidor (service_role): nunca expone correos, solo ids.
create or replace function public.owner_user_ids(p_emails text[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u where lower(u.email) = any (select lower(trim(e)) from unnest(p_emails) e);
$$;
revoke execute on function public.owner_user_ids(text[]) from public, anon, authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.owner_user_ids(text[]) to service_role;
  end if;
end $$;
