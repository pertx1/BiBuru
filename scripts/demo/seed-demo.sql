-- Datos de ejemplo para capturas de las landings públicas (/conoce, /empieza, /vende, /crea) y demos. NUNCA en producción.
-- Uso: psql -v uid=<uuid> -f scripts/demo/seed-demo.sql  (base local de scripts/e2e)
-- Perfil: alguien joven que revende ropa por Instagram, WhatsApp, Vinted y Wallapop y publica en Instagram y TikTok.
-- Todo es inventado (nombres, importes, seguidores): solo sirve para enseñar las pantallas. Determinista (sin random()) para que
-- las capturas salgan iguales cada vez.
\set ON_ERROR_STOP on
begin;
select workspace_id as ws from workspace_members where user_id = :'uid' limit 1 \gset
insert into businesses (workspace_id, user_id, name, description, icon, color, sort_order, kind) values
  (:'ws', :'uid', 'Armario Vintage', 'Ropa vintage por Instagram, WhatsApp, Vinted y Wallapop', 'shirt', '#1951fc', 1, 'resale'),
  (:'ws', :'uid', 'Fotos Brisa', 'Fotos de producto para tiendas pequeñas', 'camera', '#0b8a63', 2, 'photo_video');
select id as b1 from businesses where workspace_id = :'ws' and name = 'Armario Vintage' \gset
select id as b2 from businesses where workspace_id = :'ws' and name = 'Fotos Brisa' \gset

-- Comisiones por canal (las sugerencias de la app).
insert into channel_fees (workspace_id, user_id, business_id, channel, percent_bp, fixed_cents) values
  (:'ws', :'uid', :'b1', 'Wallapop', 1000, 0),
  (:'ws', :'uid', :'b1', 'Vinted', 0, 0);

-- Pedidos de los últimos 8 meses, más seguidos hacia el final; uno o dos al día en las dos últimas semanas.
-- Se apuntan el mismo día que se venden (created_at): así la racha de la Ruta sale de verdad.
with o as (
  insert into orders (workspace_id, user_id, business_id, order_number, order_date, customer, channel, status, payment_reviewed, customer_instagram, created_at)
  select :'ws', :'uid', :'b1', 'AV-' || (1200 - g), d, c, ch,
         case when g < 3 then 'sin_hacer' when g < 5 then 'en_casa' when g < 7 then 'en_paquete' when g = 7 then 'sin_llegar' else 'enviado' end,
         true, case when ch = 'Instagram' then lower(replace(split_part(c, ' ', 1), 'í', 'i')) || '.' || lower(left(split_part(c, ' ', 2), 3)) end,
         (d + time '18:40' - (g % 5 || ' hours')::interval) at time zone 'Europe/Madrid'
  from (
    select g,
           case when g < 16 then current_date - (g * 13 / 16) else current_date - (13 + (g - 16) * 227 / 124) end as d,
           (array['Lucía Martín','Carlos Pérez','Marta Romero','Dani Ortiz','Paula Navarro','Hugo Serrano','Sara López','Pablo Vidal','Irene Castro','Leo Sanz'])[1 + g % 10] as c,
           (array['Instagram','WhatsApp','Vinted','Wallapop','Instagram','Vinted','WhatsApp'])[1 + g % 7] as ch
    from generate_series(0, 139) g
  ) s
  returning id, workspace_id, order_number
)
insert into order_items (workspace_id, user_id, order_id, product_name, size, quantity, unit_price_cents, unit_cost_cents)
select o.workspace_id, :'uid', o.id, p.name, p.variant, 1, p.price, p.cost
from o, lateral (select (substr(o.order_number, 4)::int) % 5 as k) k,
  lateral (select (array['Chaqueta vaquera 90s','Sudadera vintage','Zapatillas custom','Gorra bordada','Camisa de cuadros'])[1 + k.k] as name,
                  (array['M','L','42','Única','S'])[1 + k.k] as variant,
                  (array[3200, 2400, 6500, 1500, 1800])[1 + k.k] as price,
                  (array[900, 700, 2600, 400, 500])[1 + k.k] as cost) p;

with o as (
  insert into orders (workspace_id, user_id, business_id, order_number, order_date, customer, channel, status, payment_reviewed, created_at)
  select :'ws', :'uid', :'b2', 'FB-' || (200 + g), current_date - (g * 240 / 26) - 2,
         (array['Café Brisa','Velas Luna','Tienda Trigo','Joyas Mar'])[1 + g % 4], 'Instagram', case when g < 2 then 'en_casa' else 'enviado' end, true,
         ((current_date - (g * 240 / 26) - 2) + time '11:00') at time zone 'Europe/Madrid'
  from generate_series(0, 25) g returning id, workspace_id
)
insert into order_items (workspace_id, user_id, order_id, product_name, quantity, unit_price_cents, unit_cost_cents)
select o.workspace_id, :'uid', o.id, 'Pack 20 fotos', 1, 12000, 0 from o;

-- Todo cobrado menos cuatro pedidos recientes (salen en «Quién me debe»): uno sin pagar y tres a medias.
insert into order_payments (workspace_id, user_id, order_id, amount_cents, paid_on)
select workspace_id, :'uid', id,
       case order_number when 'AV-1196' then total_cents - 1200 when 'AV-1194' then total_cents - 900 when 'AV-1189' then total_cents - 1000 else total_cents end,
       order_date
from orders where workspace_id = :'ws' and order_number not in ('AV-1199');

insert into expense_categories (workspace_id, user_id, name, color) values (:'ws', :'uid', 'Compras', '#525252'), (:'ws', :'uid', 'Envíos', '#8c8c8c'), (:'ws', :'uid', 'Publicidad', '#737373')
  on conflict (workspace_id, name) do nothing;
insert into expenses (workspace_id, user_id, business_id, expense_date, concept, amount_cents, category_id)
select :'ws', :'uid', case when g % 5 = 0 then :'b2'::uuid else :'b1'::uuid end, current_date - (g * 240 / 48) - 1,
       (array['Lote de ropa','Bolsas y etiquetas','Envíos','Promoción en Instagram'])[1 + g % 4], (array[4500, 1200, 2300, 1500])[1 + g % 4] + (g % 7) * 150,
       (select id from expense_categories where workspace_id = :'ws' and name = (array['Compras','Compras','Envíos','Publicidad'])[1 + g % 4])
from generate_series(0, 47) g;

insert into tasks (workspace_id, user_id, business_id, title, due_date, due_time, priority, status) values
  (:'ws', :'uid', :'b1', 'Preparar envíos de la semana', current_date, '10:00', 3, 'open'),
  (:'ws', :'uid', :'b1', 'Fotos de la chaqueta nueva', current_date, null, 2, 'open'),
  (:'ws', :'uid', :'b2', 'Mandar fotos a Velas Luna', current_date, '16:30', 2, 'open'),
  (:'ws', :'uid', null, 'Grabar el vídeo del lote', current_date + 1, '18:00', 2, 'open');

insert into savings_jars (workspace_id, user_id, name, emoji, target_cents, target_date, status, sort_order) values
  (:'ws', :'uid', 'Cámara nueva', '📷', 90000, current_date + 120, 'active', 1);
insert into savings_moves (workspace_id, user_id, jar_id, amount_cents, moved_on, note)
select :'ws', :'uid', id, 41000, current_date - 20, 'Apartado' from savings_jars where workspace_id = :'ws';

insert into goals (workspace_id, user_id, business_id, title, measure_type, target_value, auto_source, period_start, deadline, status)
values (:'ws', :'uid', :'b1', 'Vender 1.500 € este trimestre', 'euros', 150000, 'income', date_trunc('quarter', current_date)::date, (date_trunc('quarter', current_date) + interval '3 months - 1 day')::date, 'active');
-- Stock: dos cosas a 0 o bajo mínimo («Pedir ya»).
insert into stock_items (workspace_id, user_id, business_id, name, variant, quantity, min_quantity) values
  (:'ws', :'uid', :'b1', 'Sudadera vintage', 'M', 4, 2),
  (:'ws', :'uid', :'b1', 'Sudadera vintage', 'L', 1, 2),
  (:'ws', :'uid', :'b1', 'Chaqueta vaquera 90s', 'S', 3, 1),
  (:'ws', :'uid', :'b1', 'Chaqueta vaquera 90s', 'M', 2, 1),
  (:'ws', :'uid', :'b1', 'Zapatillas custom', '42', 0, 1),
  (:'ws', :'uid', :'b1', 'Gorra bordada', 'Única', 6, 2),
  (:'ws', :'uid', :'b1', 'Bolsas de envío', 'Paquete 50', 1, 2)
on conflict (business_id, name, variant) do nothing;

-- Redes: dos cuentas (tokens ficticios; la sincronización no corre porque last_sync_at es reciente).
insert into social_accounts (workspace_id, user_id, business_id, platform, external_id, username, display_name, access_token_enc, status, followers_count, last_sync_at, last_snapshot_on, last_media_sync_at) values
  (:'ws', :'uid', :'b1', 'instagram', 'demo-ig', 'armario.vintage', 'Armario Vintage', 'demo', 'ok', 1840, now(), current_date, now()),
  (:'ws', :'uid', :'b1', 'tiktok', 'demo-tt', 'armariovintage', 'Armario Vintage', 'demo', 'ok', 3120, now(), current_date, now());
select id as ig from social_accounts where workspace_id = :'ws' and external_id = 'demo-ig' \gset
select id as tt from social_accounts where workspace_id = :'ws' and external_id = 'demo-tt' \gset

-- Seguidores que suben poco a poco (con pequeños altibajos), 60 días.
insert into social_daily (workspace_id, account_id, day, followers, reach, views, interactions)
select :'ws', a.id, current_date - g, a.base - g * a.step + ((g * 7) % 5), 500 + ((g * 37) % 700), 1200 + ((g * 113) % 2200), 60 + ((g * 17) % 140)
from (values (:'ig'::uuid, 1840, 6), (:'tt'::uuid, 3120, 11)) a(id, base, step), generate_series(0, 59) g;

insert into social_media (workspace_id, account_id, external_id, caption, media_type, posted_at, reach, views, likes, comments, shares, saves, interactions)
select :'ws', case when g % 2 = 0 then :'ig'::uuid else :'tt'::uuid end, 'demo-' || g,
       (array['Lote de chaquetas vaqueras de los 90','Cómo distingo una sudadera vintage de verdad','Unboxing del lote de 40 €','Zapatillas pintadas a mano: antes y después','Qué vendo en Vinted y qué no','Empaqueto tus pedidos'])[1 + g % 6],
       case when g % 2 = 0 then 'REEL' else 'VIDEO' end,
       (current_date - (g * 2)) + time '19:00' + ((g % 3) || ' hours')::interval,
       600 + (g * 431) % 2800, 1500 + (g * 977) % 8500, 60 + (g * 53) % 380, (g * 7) % 40, (g * 5) % 30, (g * 11) % 60, 90 + (g * 71) % 480
from generate_series(0, 29) g;

-- Contenido del mes: lo publicado atrás, lo programado delante (casi toda la semana que viene cubierta, con un hueco y un borrador).
-- net: 'ig' = solo Instagram, 'tt' = solo TikTok, 'both' = las dos.
with p as (
  insert into social_posts (workspace_id, user_id, business_id, title, caption, media_kind, scheduled_at, status)
  select :'ws', :'uid', :'b1', t.title, t.title, 'reel', ((current_date + t.d) + time '19:00') at time zone 'Europe/Madrid', t.st
  from (values
    (-13, 'Lote de chaquetas de los 90', 'publicada'), (-11, 'Qué vendo en Vinted y qué no', 'publicada'), (-10, 'Sudaderas nuevas', 'publicada'),
    (-8, 'Mi primera venta del mes', 'publicada'), (-6, 'Cómo distingo lo vintage', 'publicada'), (-4, 'Empaqueto tus pedidos', 'publicada'),
    (-3, 'Antes y después: gorra', 'publicada'), (-1, 'Unboxing del lote', 'publicada'),
    (0, 'Lote nuevo de sudaderas', 'programada'), (1, 'Cómo empaqueto un pedido', 'programada'), (2, 'Antes y después: zapatillas', 'programada'),
    (4, 'Tres trucos para Vinted', 'borrador'), (5, 'Prueba de chaquetas', 'programada'), (6, 'Preguntas y respuestas', 'programada')
  ) t(d, title, st)
  returning id, status, scheduled_at
)
insert into social_post_targets (workspace_id, user_id, post_id, account_id, mode, status, published_at)
select :'ws', :'uid', p.id, a.id, 'direct', case when p.status = 'publicada' then 'publicada' else 'pendiente' end, case when p.status = 'publicada' then p.scheduled_at end
from p, (values (:'ig'::uuid, 0), (:'tt'::uuid, 1)) a(id, k)
where (extract(day from p.scheduled_at)::int + a.k) % 3 <> 0;

-- Ruta «De la idea a tu primera venta» con las primeras etapas hechas.
insert into ruta_progress (workspace_id, user_id, route_id, missions, best_streak, started_on)
values (:'ws', :'uid', 'primera-venta',
  jsonb_build_object('start', current_date - 20, 'idea-note', current_date - 19, 'competitors', current_date - 18, 'goal', current_date - 17,
                     'first-product', current_date - 15, 'priced', current_date - 14, 'margin', current_date - 12, 'first-expense', current_date - 10,
                     'photos', current_date - 6),
  14, current_date - 20)
on conflict (user_id, workspace_id) do nothing;
commit;
