-- Días sin avisos (pantalla de silencio del onboarding y Ajustes › Avisos): días de la semana en los que no se mandan
-- los avisos no urgentes (resumen diario, atrasadas y redes). 0 = domingo … 6 = sábado. null = todos los días como siempre.
-- Solo añade una columna nullable: a las cuentas que ya existen no les cambia nada.

alter table public.profiles add column if not exists quiet_days smallint[];

alter table public.profiles drop constraint if exists profiles_quiet_days_valid;
alter table public.profiles add constraint profiles_quiet_days_valid
  check (quiet_days is null or (cardinality(quiet_days) <= 7 and quiet_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]));
