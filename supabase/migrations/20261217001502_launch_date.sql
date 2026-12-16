-- BiBuru · Fecha de lanzamiento: domingo 10/01/2027 a las 19:00 (Europe/Madrid), a petición del dueño (17/12).
-- Normalmente `launch_at` solo lo toca el panel /lanzamiento; aquí se pone SOLO si aún no hay fecha (no pisa lo elegido en
-- el panel) y sin tocar `mode`. Lanzar de verdad sigue necesitando además la clave de Stripe (`billing_phase()`).
update public.billing_settings
   set launch_at = timestamp '2027-01-10 19:00' at time zone 'Europe/Madrid', updated_at = now()
 where id and launch_at is null;
