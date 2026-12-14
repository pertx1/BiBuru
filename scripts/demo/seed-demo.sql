-- Datos de ejemplo para capturas de la portada (/conoce) y demos. NUNCA en producción.
-- Uso: psql -v uid=<uuid> -f scripts/demo/seed-demo.sql  (base local de scripts/e2e)
\set ON_ERROR_STOP on
begin;
select workspace_id as ws from workspace_members where user_id = :'uid' limit 1 \gset
insert into businesses (workspace_id, user_id, name, description, icon, color, sort_order) values
  (:'ws', :'uid', 'Taller Norte', 'Camisetas y sudaderas serigrafiadas', 'shirt', '#404040', 1),
  (:'ws', :'uid', 'Estudio Faro', 'Diseño y fotografía para marcas', 'camera', '#737373', 2);
select id as b1 from businesses where workspace_id = :'ws' and name = 'Taller Norte' \gset
select id as b2 from businesses where workspace_id = :'ws' and name = 'Estudio Faro' \gset

-- Pedidos de los últimos 8 meses, con más ventas hacia el final.
with o as (
  insert into orders (workspace_id, user_id, business_id, order_number, order_date, customer, channel, status, payment_reviewed)
  select :'ws', :'uid', :'b1', 'TN-' || (1000 + g), current_date - ((g * 240 / 140) || ' days')::interval,
         (array['Ane Etxeberria','Jon Agirre','Laura Gil','Mikel Ruiz','Irene Sanz','Unai Mendia','Sara López','Pablo Vidal'])[1 + g % 8],
         (array['Web','Instagram','Feria','Web'])[1 + g % 4],
         case when g < 4 then 'sin_hacer' when g < 7 then 'en_casa' when g < 9 then 'en_paquete' when g = 9 then 'sin_llegar' else 'enviado' end,
         true
  from generate_series(0, 139) g returning id, workspace_id
)
insert into order_items (workspace_id, user_id, order_id, product_name, quantity, unit_price_cents, unit_cost_cents)
select o.workspace_id, :'uid', o.id, (array['Camiseta Faro','Sudadera Ola','Camiseta Monte','Gorra Norte'])[1 + (random() * 3)::int], 1 + (random() * 3)::int,
       (array[2500, 4200, 2500, 1800])[1 + (random() * 3)::int], 900 from o;

with o as (
  insert into orders (workspace_id, user_id, business_id, order_number, order_date, customer, channel, status, payment_reviewed)
  select :'ws', :'uid', :'b2', 'EF-' || (200 + g), current_date - ((g * 240 / 26) || ' days')::interval,
         (array['Café Itsaso','Bodegas Lur','Hotel Zuri','Panadería Ogi'])[1 + g % 4], 'Directo', case when g < 2 then 'en_casa' else 'enviado' end, true
  from generate_series(0, 25) g returning id, workspace_id
)
insert into order_items (workspace_id, user_id, order_id, product_name, quantity, unit_price_cents, unit_cost_cents)
select o.workspace_id, :'uid', o.id, (array['Sesión de fotos','Logotipo','Catálogo'])[1 + (random() * 2)::int], 1, (array[35000, 60000, 48000])[1 + (random() * 2)::int], 0 from o;

-- Algunos pedidos cobrados en parte (salen en «Quién me debe»).
-- (Los de la web ya salen pagados solos por el trigger.)
insert into order_payments (workspace_id, user_id, order_id, amount_cents, paid_on)
select workspace_id, :'uid', id, case when n % 9 = 0 then total_cents - 2000 else total_cents end, order_date
from (select *, row_number() over (order by order_date) n from orders where workspace_id = :'ws' and coalesce(channel, '') <> 'Web' and status <> 'sin_hacer') x
where total_cents > 2000;

insert into expense_categories (workspace_id, user_id, name, color) values (:'ws', :'uid', 'Material', '#525252'), (:'ws', :'uid', 'Envíos', '#8c8c8c'), (:'ws', :'uid', 'Publicidad', '#737373')
  on conflict (workspace_id, name) do nothing;
insert into expenses (workspace_id, user_id, business_id, expense_date, concept, amount_cents, category_id)
select :'ws', :'uid', case when g % 5 = 0 then :'b2'::uuid else :'b1'::uuid end, current_date - ((g * 240 / 48) || ' days')::interval,
       (array['Camisetas lisas','Tinta y DTF','Correos','Anuncios Instagram'])[1 + g % 4], 4000 + (random() * 16000)::int,
       (select id from expense_categories where workspace_id = :'ws' and name = (array['Material','Material','Envíos','Publicidad'])[1 + g % 4])
from generate_series(0, 47) g;

insert into tasks (workspace_id, user_id, business_id, title, due_date, due_time, priority, status) values
  (:'ws', :'uid', :'b1', 'Preparar envíos de la semana', current_date, '10:00', 3, 'open'),
  (:'ws', :'uid', :'b1', 'Pedir sudaderas talla M', current_date, null, 3, 'open'),
  (:'ws', :'uid', :'b2', 'Enviar presupuesto a Hotel Zuri', current_date, '16:30', 2, 'open'),
  (:'ws', :'uid', null, 'Llamar a la gestoría', current_date + 1, '09:30', 2, 'open'),
  (:'ws', :'uid', :'b1', 'Fotos del nuevo diseño', current_date + 2, null, 1, 'open'),
  (:'ws', :'uid', null, 'Revisar el trimestre', null, null, 2, 'open');
insert into events (workspace_id, user_id, business_id, title, start_date, start_time, end_date, end_time, all_day) values
  (:'ws', :'uid', :'b2', 'Sesión de fotos · Bodegas Lur', current_date, '12:00', current_date, '13:30', false),
  (:'ws', :'uid', :'b1', 'Feria de diseño', current_date + 3, null, current_date + 4, null, true);

insert into savings_jars (workspace_id, user_id, name, emoji, target_cents, target_date, status, sort_order) values
  (:'ws', :'uid', 'Viaje a Japón', '✈️', 250000, current_date + 200, 'active', 1),
  (:'ws', :'uid', 'Ordenador nuevo', '💻', 180000, current_date + 90, 'active', 2);
insert into savings_moves (workspace_id, user_id, jar_id, amount_cents, moved_on, note)
select :'ws', :'uid', id, case when name = 'Viaje a Japón' then 96000 else 131000 end, current_date - 20, 'Apartado' from savings_jars where workspace_id = :'ws';

insert into goals (workspace_id, user_id, business_id, title, measure_type, target_value, auto_source, period_start, deadline, status)
values (:'ws', :'uid', :'b1', 'Facturar 5.000 € este trimestre', 'euros', 500000, 'income', date_trunc('quarter', current_date)::date, (date_trunc('quarter', current_date) + interval '3 months - 1 day')::date, 'active');
insert into stock_items (workspace_id, user_id, business_id, name, variant, quantity, min_quantity) values
  (:'ws', :'uid', :'b1', 'Sudadera Ola', 'Negra S', 6, 3),
  (:'ws', :'uid', :'b1', 'Sudadera Ola', 'Negra M', 2, 4),
  (:'ws', :'uid', :'b1', 'Sudadera Ola', 'Negra L', 5, 3),
  (:'ws', :'uid', :'b1', 'Camiseta Monte', 'Blanca M', 14, 6),
  (:'ws', :'uid', :'b1', 'Camiseta Monte', 'Blanca L', 9, 6),
  (:'ws', :'uid', :'b1', 'Gorra Norte', 'Única', 0, 2),
  (:'ws', :'uid', :'b1', 'Tinta blanca', '1 kg', 3, 1)
on conflict (business_id, name, variant) do nothing;
commit;
