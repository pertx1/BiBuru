-- Datos de ejemplo para capturas de las landings públicas (/conoce, /empieza, /vende, /crea) y demos. NUNCA en producción.
-- Uso: psql -v uid=<uuid> -f scripts/demo/seed-demo.sql  (base local de scripts/e2e)
-- Perfil: alguien joven que revende ropa por Vinted, Wallapop e Instagram y publica en Instagram y TikTok.
-- Todo es inventado (nombres, importes, seguidores): solo sirve para enseñar las pantallas.
\set ON_ERROR_STOP on
begin;
select workspace_id as ws from workspace_members where user_id = :'uid' limit 1 \gset
insert into businesses (workspace_id, user_id, name, description, icon, color, sort_order, kind) values
  (:'ws', :'uid', 'Armario Vintage', 'Ropa vintage y zapatillas por Vinted, Wallapop e Instagram', 'shirt', '#1951fc', 1, 'resale'),
  (:'ws', :'uid', 'Fotos Brisa', 'Fotos de producto para tiendas pequeñas', 'camera', '#0b8a63', 2, 'photo_video');
select id as b1 from businesses where workspace_id = :'ws' and name = 'Armario Vintage' \gset
select id as b2 from businesses where workspace_id = :'ws' and name = 'Fotos Brisa' \gset

-- Comisiones por canal (las sugerencias de la app).
insert into channel_fees (workspace_id, user_id, business_id, channel, percent_bp, fixed_cents) values
  (:'ws', :'uid', :'b1', 'Wallapop', 1000, 0),
  (:'ws', :'uid', :'b1', 'Vinted', 0, 0);

-- Pedidos de los últimos 8 meses, con más ventas hacia el final.
with o as (
  insert into orders (workspace_id, user_id, business_id, order_number, order_date, customer, channel, status, payment_reviewed, customer_instagram)
  select :'ws', :'uid', :'b1', 'AV-' || (1000 + g), current_date - ((g * 240 / 140) || ' days')::interval,
         (array['Lucía Martín','Carlos Pérez','Marta Romero','Dani Ortiz','Paula Navarro','Hugo Serrano','Sara López','Pablo Vidal'])[1 + g % 8],
         (array['Vinted','Instagram','Wallapop','Vinted'])[1 + g % 4],
         case when g < 4 then 'sin_hacer' when g < 7 then 'en_casa' when g < 9 then 'en_paquete' when g = 9 then 'sin_llegar' else 'enviado' end,
         true, case when g % 4 = 1 then 'cliente_' || g else null end
  from generate_series(0, 139) g returning id, workspace_id
)
insert into order_items (workspace_id, user_id, order_id, product_name, quantity, unit_price_cents, unit_cost_cents)
select o.workspace_id, :'uid', o.id, (array['Chaqueta vaquera','Sudadera vintage','Zapatillas custom','Gorra'])[1 + (random() * 3)::int], 1 + (random() * 1)::int,
       (array[3200, 2400, 6500, 1500])[1 + (random() * 3)::int], 900 from o;

with o as (
  insert into orders (workspace_id, user_id, business_id, order_number, order_date, customer, channel, status, payment_reviewed)
  select :'ws', :'uid', :'b2', 'FB-' || (200 + g), current_date - ((g * 240 / 26) || ' days')::interval,
         (array['Café Brisa','Velas Luna','Tienda Trigo','Joyas Mar'])[1 + g % 4], 'Instagram', case when g < 2 then 'en_casa' else 'enviado' end, true
  from generate_series(0, 25) g returning id, workspace_id
)
insert into order_items (workspace_id, user_id, order_id, product_name, quantity, unit_price_cents, unit_cost_cents)
select o.workspace_id, :'uid', o.id, (array['Sesión de producto','Pack 20 fotos','Vídeo corto'])[1 + (random() * 2)::int], 1, (array[9000, 12000, 15000])[1 + (random() * 2)::int], 0 from o;

-- Casi todo cobrado; unos pocos a medias (salen en «Quién me debe»).
insert into order_payments (workspace_id, user_id, order_id, amount_cents, paid_on)
select workspace_id, :'uid', id, case when n % 9 = 0 then total_cents - 1500 else total_cents end, order_date
from (select *, row_number() over (order by order_date) n from orders where workspace_id = :'ws' and status <> 'sin_hacer') x
where total_cents > 1500;

insert into expense_categories (workspace_id, user_id, name, color) values (:'ws', :'uid', 'Compras', '#525252'), (:'ws', :'uid', 'Envíos', '#8c8c8c'), (:'ws', :'uid', 'Publicidad', '#737373')
  on conflict (workspace_id, name) do nothing;
insert into expenses (workspace_id, user_id, business_id, expense_date, concept, amount_cents, category_id)
select :'ws', :'uid', case when g % 5 = 0 then :'b2'::uuid else :'b1'::uuid end, current_date - ((g * 240 / 48) || ' days')::interval,
       (array['Lote de ropa','Bolsas y etiquetas','Envíos','Promoción en Instagram'])[1 + g % 4], 1500 + (random() * 6000)::int,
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
insert into stock_items (workspace_id, user_id, business_id, name, variant, quantity, min_quantity) values
  (:'ws', :'uid', :'b1', 'Sudadera vintage', 'M', 4, 2),
  (:'ws', :'uid', :'b1', 'Sudadera vintage', 'L', 1, 2),
  (:'ws', :'uid', :'b1', 'Chaqueta vaquera', 'S', 3, 1),
  (:'ws', :'uid', :'b1', 'Chaqueta vaquera', 'M', 2, 1),
  (:'ws', :'uid', :'b1', 'Zapatillas custom', '42', 0, 1),
  (:'ws', :'uid', :'b1', 'Gorra', 'Única', 6, 2),
  (:'ws', :'uid', :'b1', 'Bolsas de envío', 'Paquete 50', 1, 2)
on conflict (business_id, name, variant) do nothing;

-- Redes: dos cuentas (tokens ficticios; la sincronización no corre porque last_sync_at es reciente).
insert into social_accounts (workspace_id, user_id, business_id, platform, external_id, username, display_name, access_token_enc, status, followers_count, last_sync_at, last_snapshot_on, last_media_sync_at) values
  (:'ws', :'uid', :'b1', 'instagram', 'demo-ig', 'armario.vintage', 'Armario Vintage', 'demo', 'ok', 1840, now(), current_date, now()),
  (:'ws', :'uid', :'b1', 'tiktok', 'demo-tt', 'armariovintage', 'Armario Vintage', 'demo', 'ok', 3120, now(), current_date, now());
select id as ig from social_accounts where workspace_id = :'ws' and external_id = 'demo-ig' \gset
select id as tt from social_accounts where workspace_id = :'ws' and external_id = 'demo-tt' \gset

insert into social_daily (workspace_id, account_id, day, followers, reach, views, interactions)
select :'ws', a.id, current_date - g, a.base - g * a.step + (random() * 4)::int, 300 + (random() * 900)::int, 800 + (random() * 2500)::int, 40 + (random() * 160)::int
from (values (:'ig'::uuid, 1840, 6), (:'tt'::uuid, 3120, 11)) a(id, base, step), generate_series(0, 59) g;

insert into social_media (workspace_id, account_id, external_id, caption, media_type, posted_at, reach, views, likes, comments, shares, saves, interactions)
select :'ws', case when g % 2 = 0 then :'ig'::uuid else :'tt'::uuid end, 'demo-' || g,
       (array['Lote de chaquetas vaqueras de los 90','Cómo distingo una sudadera vintage de verdad','Unboxing del lote de 40 €','Zapatillas pintadas a mano: antes y después','Qué vendo en Vinted y qué no','Empaqueto tus pedidos'])[1 + g % 6],
       case when g % 2 = 0 then 'REEL' else 'VIDEO' end,
       (current_date - (g * 2)) + time '19:00' + ((g % 3) || ' hours')::interval,
       400 + (random() * 3000)::int, 900 + (random() * 9000)::int, 40 + (random() * 400)::int, (random() * 40)::int, (random() * 30)::int, (random() * 60)::int, 60 + (random() * 500)::int
from generate_series(0, 29) g;

-- Contenido programado: la semana que viene casi cubierta, con un hueco y un borrador.
with p as (
  insert into social_posts (workspace_id, user_id, business_id, title, caption, media_kind, scheduled_at, status)
  select :'ws', :'uid', :'b1', t.title, t.title, 'reel', ((current_date + t.d) + time '19:00') at time zone 'Europe/Madrid', t.st
  from (values (0, 'Lote nuevo de sudaderas', 'programada'), (1, 'Cómo empaqueto un pedido', 'programada'), (2, 'Antes y después: zapatillas', 'programada'),
               (4, 'Tres trucos para Vinted', 'borrador'), (5, 'Prueba de chaquetas', 'programada'), (-1, 'Unboxing del lote', 'publicada'), (-3, 'Mi primera venta del mes', 'publicada')) t(d, title, st)
  returning id, status, scheduled_at
)
insert into social_post_targets (workspace_id, user_id, post_id, account_id, mode, status, published_at)
select :'ws', :'uid', p.id, a.id, 'direct', case when p.status = 'publicada' then 'publicada' else 'pendiente' end, case when p.status = 'publicada' then p.scheduled_at end
from p, (values (:'ig'::uuid), (:'tt'::uuid)) a(id);

-- Ruta «De la idea a tu primera venta» con las primeras etapas hechas.
insert into ruta_progress (workspace_id, user_id, route_id, missions, best_streak, started_on)
values (:'ws', :'uid', 'primera-venta',
  jsonb_build_object('start', current_date - 20, 'idea-note', current_date - 19, 'competitors', current_date - 18, 'goal', current_date - 17,
                     'first-product', current_date - 15, 'priced', current_date - 14, 'margin', current_date - 12, 'first-expense', current_date - 10,
                     'photos', current_date - 6),
  12, current_date - 20)
on conflict (user_id, workspace_id) do nothing;
commit;
