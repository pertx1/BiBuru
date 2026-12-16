-- BiBuru · Aprender (lecciones cortas al estilo Duolingo; contenido en src/lib/learn/content/).
-- Solo añade una tabla por persona y espacio. Al dueño no le cambia nada (no ve la sección).

-- Como ruta_progress y user_ui_prefs: el progreso es de quien aprende; un socio del mismo espacio no lo ve (RLS por user_id).
create table public.learn_progress (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Curso elegido (null = el recomendado por su tipo de negocio).
  course_id     text check (course_id is null or char_length(course_id) between 1 and 40),
  -- id de lección → { "d": primer día hecho (AAAA-MM-DD), "n": veces, "b": mejor precisión 0–100 }.
  lessons       jsonb not null default '{}'::jsonb check (jsonb_typeof(lessons) = 'object' and pg_column_size(lessons) < 64000),
  xp            integer not null default 0 check (xp between 0 and 10000000),
  -- día «de pared» (AAAA-MM-DD) → XP ganada ese día. Da la XP por semana (liga contra tu semana anterior) y cuenta para la racha.
  days          jsonb not null default '{}'::jsonb check (jsonb_typeof(days) = 'object' and pg_column_size(days) < 32000),
  -- Repaso espaciado: id de ejercicio fallado → { "b": caja 1–5, "d": día en que toca repasarlo }.
  review        jsonb not null default '{}'::jsonb check (jsonb_typeof(review) = 'object' and pg_column_size(review) < 64000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, workspace_id)
);
create index learn_progress_ws_idx on public.learn_progress (workspace_id);
create trigger learn_progress_set_updated_at before update on public.learn_progress for each row execute function public.set_updated_at();
alter table public.learn_progress enable row level security;
revoke all on public.learn_progress from anon, authenticated;
grant select, insert, update, delete on public.learn_progress to authenticated;
create policy learn_progress_own on public.learn_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
