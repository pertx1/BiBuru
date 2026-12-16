-- BiBuru · Aprender con vidas (a petición, como Duolingo). Antes se decidió «sin corazones»; esto lo cambia.
-- 5 vidas; cada fallo en una lección resta una; se recarga 1 cada 5 h (hora del servidor); un repaso sin fallos devuelve 1.
-- Planes de pago, dueño y facturación apagada = vidas ilimitadas: eso lo decide el servidor y entonces ni llama aquí.
-- Misma regla en TypeScript (src/lib/learn/engine.ts: heartsNow / spendHeart / gainHeart), con tests en los dos lados.

alter table public.learn_progress
  add column hearts    smallint not null default 5 check (hearts between 0 and 5),
  -- Desde cuándo cuenta la recarga (null = vidas llenas). Nunca en el futuro respecto a la hora del servidor al escribir.
  add column hearts_at timestamptz;

-- Las vidas no se tocan desde el cliente: la app solo puede escribir las columnas de siempre. Las vidas cambian con
-- learn_hearts_step (security definer), que calcula la recarga con now() y no acepta más de ±1 por llamada.
revoke insert, update on public.learn_progress from authenticated;
grant insert (workspace_id, user_id, course_id, lessons, xp, days, review) on public.learn_progress to authenticated;
grant update (course_id, lessons, xp, days, review) on public.learn_progress to authenticated;

-- p_delta: -1 = un fallo; +1 = repaso sin fallos; 0 = solo aplicar la recarga. Crea la fila si aún no existe.
create or replace function public.learn_hearts_step(p_ws uuid, p_delta integer)
returns table (hearts integer, hearts_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_now  timestamptz := now();
  v_step interval := interval '5 hours';
  v_h    integer;
  v_at   timestamptz;
  v_k    integer;
begin
  if v_uid is null then raise exception 'sin sesión' using errcode = '42501'; end if;
  if p_delta is null or p_delta not in (-1, 0, 1) then raise exception 'p_delta debe ser -1, 0 o 1' using errcode = '22023'; end if;
  if not public.is_workspace_member(p_ws) then raise exception 'sin acceso al espacio' using errcode = '42501'; end if;

  insert into public.learn_progress (workspace_id, user_id) values (p_ws, v_uid) on conflict (user_id, workspace_id) do nothing;
  select lp.hearts, lp.hearts_at into v_h, v_at from public.learn_progress lp
    where lp.user_id = v_uid and lp.workspace_id = p_ws for update;

  -- Recarga: 1 vida por cada 5 h enteras desde hearts_at; el resto de tiempo se conserva para la siguiente.
  v_h := greatest(0, least(5, coalesce(v_h, 5)));
  if v_h >= 5 then
    v_h := 5; v_at := null;
  else
    if v_at is null or v_at > v_now then v_at := v_now; end if;
    v_k := floor(extract(epoch from (v_now - v_at)) / extract(epoch from v_step))::integer;
    v_h := least(5, v_h + v_k);
    if v_h >= 5 then v_at := null; else v_at := v_at + v_k * v_step; end if;
  end if;

  if p_delta = -1 and v_h > 0 then
    v_h := v_h - 1;
    if v_at is null then v_at := v_now; end if;   -- estaban llenas: la recarga empieza ahora
  elsif p_delta = 1 and v_h < 5 then
    v_h := v_h + 1;
    if v_h >= 5 then v_at := null; end if;
  end if;

  update public.learn_progress lp set hearts = v_h, hearts_at = v_at
    where lp.user_id = v_uid and lp.workspace_id = p_ws;
  return query select v_h, v_at;
end;
$$;

revoke all on function public.learn_hearts_step(uuid, integer) from public, anon;
grant execute on function public.learn_hearts_step(uuid, integer) to authenticated;
