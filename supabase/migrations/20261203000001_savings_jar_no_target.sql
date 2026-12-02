-- Huchas sin meta (p. ej. «Ahorro general», donde va lo apartado sin objetivo desde el conector de Claude).
-- Solo se relaja la restricción: la comprobación de importe (> 0) sigue valiendo cuando hay meta.
alter table public.savings_jars alter column target_cents drop not null;
