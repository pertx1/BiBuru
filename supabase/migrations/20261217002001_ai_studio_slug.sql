-- BiBuru · /estudio (Estudio IA) es una ruta de la app: no puede ser un nombre de link in bio. Misma lista que RESERVED_SLUGS (src/lib/bio/slug.ts).
create or replace function public.bio_slug_reserved(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(p_slug) = any (array[
    'admin','administrador','ahorro','ajustes','api','app','auth','aviso','ayuda','bandeja','bienvenida','bio','biburu','blog','buru','buscar',
    'calendario','chat','colabs','colaboraciones','conoce','contacto','correo','crea','crear','cuenta','dueno','empieza','equipo','favoritos',
    'help','inicio','legal','login','logout','marca','marcas','mas','media','mediakit','negocios','notas','noticias','objetivos','offline',
    'ofertas','oficial','planes','precios','privacidad','proyectos','redes','registro','revision','root','ruta','soporte','static','support',
    'tareas','terminos','test','tienda','u','vende','vender','www','calculadoras','centros','embudo','tiendas','v','aprender','afiliados','anuncios','r',
    'lista','lanzamiento','baja','estudio'
  ]);
$$;
