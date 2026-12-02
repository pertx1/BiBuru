-- Ahorro personal: caja personal, movimientos personales y huchas. Es dinero PERSONAL: tablas aparte, sin negocio,
-- así ninguna cifra de los negocios (stats_*, objetivos, revisión) lo ve. Cada persona ve solo lo suyo (RLS por user_id,
-- como user_ui_prefs y push_subscriptions), dentro de su espacio.
--   Caja personal = saldo inicial + ingresos personales + «me pago» de un negocio − gastos personales
--   Ahorro        = lo apartado en las huchas (suma de sus movimientos)
--   Disponible    = Caja − Ahorro

create table public.personal_finance (
  id                   uuid primary key default gen_random_uuid(),
  workspace_id         uuid not null references public.workspaces (id) on delete cascade,
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  opening_cents        bigint,                       -- null = aún sin poner
  opening_on           date,
  monthly_reminder     boolean not null default true, -- aviso el último día del mes a las 19:30
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (user_id, workspace_id)
);

create table public.personal_movements (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('income', 'expense', 'owner_pay')),
  amount_cents  bigint not null check (amount_cents > 0 and amount_cents <= 100000000),
  moved_on      date not null,
  note          text check (note is null or char_length(note) <= 300),
  business_id   uuid,                                -- «me pago» de qué negocio (solo informativo: no toca sus cifras)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (business_id, workspace_id) references public.businesses (id, workspace_id) on delete set null (business_id)
);
create index personal_movements_user_idx on public.personal_movements (user_id, workspace_id, moved_on desc);

create table public.savings_jars (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  emoji         text check (emoji is null or char_length(emoji) <= 16),
  target_cents  bigint not null check (target_cents > 0 and target_cents <= 100000000),
  target_date   date,
  notes         text check (notes is null or char_length(notes) <= 1000),
  status        text not null default 'active' check (status in ('active', 'paused', 'achieved', 'archived')),
  achieved_at   timestamptz,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, workspace_id)
);
create index savings_jars_user_idx on public.savings_jars (user_id, workspace_id);

-- + apartar (de Disponible a la hucha) / − sacar (de la hucha a Disponible).
create table public.savings_moves (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jar_id        uuid not null,
  amount_cents  bigint not null check (amount_cents <> 0 and abs(amount_cents) <= 100000000),
  moved_on      date not null,
  note          text check (note is null or char_length(note) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (jar_id, workspace_id) references public.savings_jars (id, workspace_id) on delete cascade
);
create index savings_moves_jar_idx on public.savings_moves (jar_id);
create index savings_moves_user_idx on public.savings_moves (user_id, workspace_id, moved_on desc);

do $$
declare t text;
begin
  foreach t in array array['personal_finance', 'personal_movements', 'savings_jars', 'savings_moves'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    -- Personal: solo su dueño, y dentro de un espacio del que es miembro.
    execute format('create policy %I on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id))', t || '_own', t);
  end loop;
end $$;

-- Resumen de una persona en un espacio (security invoker: la RLS deja ver solo lo suyo).
create or replace function public.personal_savings_summary(ws uuid)
returns table (opening_cents bigint, has_opening boolean, income_cents bigint, expense_cents bigint, owner_pay_cents bigint, saved_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((select f.opening_cents from public.personal_finance f where f.workspace_id = ws and f.user_id = (select auth.uid())), 0),
         exists (select 1 from public.personal_finance f where f.workspace_id = ws and f.user_id = (select auth.uid()) and f.opening_cents is not null),
         coalesce((select sum(m.amount_cents) from public.personal_movements m where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.kind = 'income'), 0)::bigint,
         coalesce((select sum(m.amount_cents) from public.personal_movements m where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.kind = 'expense'), 0)::bigint,
         coalesce((select sum(m.amount_cents) from public.personal_movements m where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.kind = 'owner_pay'), 0)::bigint,
         coalesce((select sum(s.amount_cents) from public.savings_moves s where s.workspace_id = ws and s.user_id = (select auth.uid())), 0)::bigint;
$$;
revoke all on function public.personal_savings_summary(uuid) from public, anon;
grant execute on function public.personal_savings_summary(uuid) to authenticated;

-- Primeras huchas (a petición) para la cuenta de los negocios Akerra: «🎧 AirPods Max» y «📱 iPhone de trabajo» (en pausa).
insert into public.savings_jars (workspace_id, user_id, name, emoji, target_cents, target_date, status, sort_order)
select w.id, w.owner_id, j.name, j.emoji, j.target, j.target_date, j.status, j.ord
  from public.workspaces w
  cross join (values ('AirPods Max', '🎧', 30600::bigint, date '2027-02-28', 'active', 1),
                     ('iPhone de trabajo', '📱', 25000::bigint, null::date, 'paused', 2)) as j(name, emoji, target, target_date, status, ord)
 where exists (select 1 from public.businesses b where b.workspace_id = w.id and b.name ilike '%akerra%')
   and not exists (select 1 from public.savings_jars s where s.workspace_id = w.id and s.user_id = w.owner_id);
