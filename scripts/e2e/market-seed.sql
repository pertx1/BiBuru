-- Datos de ejemplo del tablón de marcas y del link in bio (scripts/e2e/market.mjs). Idempotente sobre la base de e2e.
insert into auth.users (email) values ('marca@example.com'), ('marca2@example.com'), ('creadora2@example.com'), ('dueno@example.com') on conflict do nothing;
update public.profiles set onboarded_at = now() where onboarded_at is null;
update public.profiles set age_range = '25_34' where user_id = (select id from auth.users where email = 'yo@example.com');

do $$
declare
  yo uuid := (select id from auth.users where email = 'yo@example.com');
  mk uuid := (select id from auth.users where email = 'marca@example.com');
  mk2 uuid := (select id from auth.users where email = 'marca2@example.com');
  c2 uuid := (select id from auth.users where email = 'creadora2@example.com');
  du uuid := (select id from auth.users where email = 'dueno@example.com');
  ws_yo uuid := (select workspace_id from public.workspace_members where user_id = yo limit 1);
  ws_mk uuid := (select workspace_id from public.workspace_members where user_id = mk limit 1);
  ws_mk2 uuid := (select workspace_id from public.workspace_members where user_id = mk2 limit 1);
  ws_c2 uuid := (select workspace_id from public.workspace_members where user_id = c2 limit 1);
  ws_du uuid := (select workspace_id from public.workspace_members where user_id = du limit 1);
  b1 uuid; o1 uuid; o2 uuid; o3 uuid; pg uuid;
begin
  delete from public.brand_profiles where user_id in (mk, mk2);
  delete from public.creator_profiles where user_id in (yo, c2);
  delete from public.bio_pages where user_id in (yo, du);

  insert into public.brand_profiles (user_id, workspace_id, name, website, instagram, about, contact_email, country, city, status, reviewed_at)
  values (mk, ws_mk, 'Lumen Cosmética', 'https://lumen.example.com', 'lumencosmetica', 'Cosmética natural hecha en pequeños lotes.', 'hola@lumen.example.com', 'España', 'Valencia', 'approved', now())
  returning id into b1;
  insert into public.brand_profiles (user_id, workspace_id, name, website, about, status)
  values (mk2, ws_mk2, 'Taller Norte', 'https://tallernorte.example.com', 'Mochilas y bolsos cosidos a mano.', 'pending');

  insert into public.brand_offers (brand_id, user_id, title, description, kind, networks, min_followers, country, niches, min_age, pay_type, pay_cents, product_note, slots, deadline)
  values (b1, mk, 'Vídeo probando nuestra crema de día', 'Buscamos vídeos cortos y naturales: cómo la usas por la mañana y qué te parece. Te enviamos el producto y pagamos el vídeo.', 'ugc', '{instagram,tiktok}', '{"instagram":1000}', 'España', '{Belleza,Bienestar}', 18, 'both', 8000, 'Crema de día 50 ml', 3, current_date + 30)
  returning id into o1;
  insert into public.brand_offers (brand_id, user_id, title, description, kind, networks, min_followers, niches, min_age, pay_type, product_note, slots, deadline)
  values (b1, mk, 'Reseña del sérum en tus historias', 'Tres historias contando tu experiencia tras dos semanas.', 'post', '{instagram}', '{"instagram":500}', '{Belleza}', 18, 'product', 'Sérum + neceser', 5, current_date + 14)
  returning id into o2;
  insert into public.brand_offers (brand_id, user_id, title, description, kind, networks, min_followers, country, city, niches, min_age, pay_type, pay_cents, slots)
  values (b1, mk, 'Reel en TikTok para la nueva colección', 'Un reel con la colección de verano. Guion libre.', 'post', '{tiktok}', '{"tiktok":10000}', 'España', 'Valencia', '{Moda,Belleza}', 21, 'fixed', 25000, 2)
  returning id into o3;

  insert into public.creator_profiles (user_id, workspace_id, country, city, niches, declared, about)
  values (yo, ws_yo, 'España', 'Madrid', '{Belleza,Moda}', '{"instagram":1500,"tiktok":800}', 'Hago vídeos de rutinas y básicos de armario.');

  insert into public.brand_offer_applications (offer_id, user_id, workspace_id, message, profile, status, decided_at)
  values (o2, yo, ws_yo, 'Me encantaría probar el sérum, hago historias de rutina cada semana.', '{"name":"Ana","followers":{"instagram":1500,"tiktok":800},"country":"España","city":"Madrid","niches":["Belleza","Moda"],"age":"25–34"}', 'accepted', now());
  insert into public.brand_offer_applications (offer_id, user_id, workspace_id, message, profile)
  values (o1, c2, ws_c2, 'Hola, tengo una cuenta de skincare y grabo con luz natural. Os paso ejemplos si queréis.', '{"name":"Marta","followers":{"instagram":2340},"synced":["instagram"],"country":"España","city":"Sevilla","niches":["Belleza","Bienestar"],"age":"18–24","about":"Skincare sin filtros."}');

  insert into public.bio_pages (user_id, workspace_id, slug, display_name, bio, theme, whatsapp, published, show_media_kit, show_contact)
  values (yo, ws_yo, 'ana', 'Ana', 'Rutinas, básicos y lo que de verdad uso.', 'cristal', '34600111222', true, true, true);
  insert into public.bio_pages (user_id, workspace_id, slug, display_name, bio, theme, whatsapp, published, show_media_kit, show_contact)
  values (du, ws_du, 'tiendaclara', 'Tienda Clara', 'Camisetas pintadas a mano. Pedidos por WhatsApp.', 'cristal', '34600333444', true, true, true)
  returning id into pg;
  insert into public.bio_links (page_id, workspace_id, user_id, kind, label, url, position) values
    (pg, ws_du, du, 'whatsapp', 'Escríbeme por WhatsApp', 'https://wa.me/34600333444', 0),
    (pg, ws_du, du, 'instagram', 'Instagram', 'https://instagram.com/tiendaclara', 1),
    (pg, ws_du, du, 'tiktok', 'TikTok', 'https://www.tiktok.com/@tiendaclara', 2),
    (pg, ws_du, du, 'shop', 'Tienda online', 'https://tiendaclara.example.com', 3);
  insert into public.bio_links (page_id, workspace_id, user_id, kind, label, price_cents, position) values
    (pg, ws_du, du, 'product', 'Camiseta «Ola»', 2400, 4),
    (pg, ws_du, du, 'product', 'Sudadera «Faro»', 3900, 5);
  insert into public.creator_profiles (user_id, workspace_id, country, niches, declared) values (du, ws_du, 'España', '{Moda,Arte y DIY}', '{"instagram":3200,"tiktok":12500}');
end $$;
