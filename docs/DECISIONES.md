# Decisiones tomadas sin preguntar (trabajo nocturno)

Cada línea: qué decidí y por qué. Si quieres cambiar alguna, dímelo y lo cambio.

## General
- La rama `noche-mejoras` sale de `claude/brave-shannon-gew4x3` (la rama que despliega producción) y el pull request va contra ella: es la que hace de «main» en este proyecto.
- Las vistas previas de Vercel usan la misma base de datos que producción, pero las migraciones solo se aplican en el despliegue de producción. Por eso en la vista previa lo nuevo puede salir vacío o con «Falta conectar»; al fusionar se aplican solas. Las partes nuevas fallan «en silencio» (la lista de pedidos sigue funcionando aunque falten las tablas de cobros).

## 1. Pedidos
- No hay código ni importación del PROFITY antiguo en el repositorio: los filtros siguen la lista del encargo (buscador, estado, pago, fechas, cliente, producto, canal).
- Pedidos ya existentes = «Sin revisar»: la columna `payment_reviewed` se crea con `false` para las filas que ya hay y luego su valor por defecto pasa a `true` para los nuevos. No se toca ninguna fila.
- «Pendiente» es una columna calculada por Postgres (`due_cents`), nunca se guarda a mano: total − cobrado, y 0 si está sin revisar o cancelado.
- Registrar un cobro marca el pedido como revisado (si apuntas un cobro, ya lo has mirado).
- «Marcar como pagado» registra un cobro por lo que falte, con fecha de hoy, método «Otro» y la nota «Marcado como pagado», para que el histórico de cobros cuadre.
- Revisión en bloque «Todos están cobrados»: registra un cobro por lo que faltara con la fecha del pedido y la nota «Regularización»; así las gráficas de cobrado no se disparan hoy.
- Colores: cobrado en azul y pendiente en rojo (los mismos que ingresos/gastos). El verde/ámbar no pasaba la prueba de daltonismo.
- «Quién me debe» agrupa por nombre de cliente sin distinguir mayúsculas ni espacios (no hay ficha de clientes).
- La tarea para reclamar se crea para hoy, en el negocio, con el importe y el número de pedidos en las notas.
- Borrar un pedido borra sus cobros; «Deshacer» recupera el pedido pero no sus cobros (habría que apuntarlos otra vez).
- El último filtro se recuerda en el propio móvil/ordenador (almacenamiento local), no en la cuenta.
- El borrador del pedido nuevo se guarda en el propio dispositivo y solo cuando has escrito algo.

## 2. Stock
- Ya existía inventario de prendas (modelo + talla) y DTF (diseño + variante) en Producción, con la reserva de los pedidos pendientes. No lo dupliqué: le añadí el **stock mínimo** y lo uso tal cual. Para todo lo demás (materiales, productos terminados, negocios sin Producción) añadí «Materiales y productos» (`stock_items`).
- Reservan stock los pedidos «Sin hacer» y «Sin llegar», igual que ya hacía Producción.
- El vínculo de un artículo con los pedidos es opcional: por producto del catálogo o por nombre igual (sin mayúsculas ni acentos), y si quieres solo un color o una talla. Los pedidos no cambian.
- Falta = lo que haga falta para cubrir los pedidos y quedar en el mínimo: `max(0, mínimo − (tienes − reservado))`. Un artículo a 0 sin pedidos ni mínimo no genera tarea.
- No hay sistema de etiquetas en Tareas: la «etiqueta Stock» es una marca en la tarea (`tasks.stock_key`) que se ve como «Stock» en la lista.
- Los pedidos no tienen fecha de entrega: la fecha límite es la del pedido más antiguo que espera el artículo + 3 días (nunca antes de hoy). Si solo está bajo el mínimo, una semana. Si mueves tú la fecha más tarde, se respeta salvo que entre un pedido más urgente.
- Prioridad media en las tareas automáticas.
- Las tareas se recalculan al guardar/cambiar/borrar pedidos, al tocar el stock y al abrir la pantalla Stock (sin cron nuevo, para no gastar invocaciones).
- Completar a mano pregunta las unidades; «Completar sin registrar nada» también existe, pero si sigue faltando se abre otra tarea (una sola abierta por artículo).
- Completar desde la notificación del móvil («Hecho») no pregunta unidades.

## 3. Móvil
- Revisión con Chromium emulando iPhone porque WebKit no se puede descargar aquí. El test `npm run test:mobile` necesita la app local levantada (no va en CI).
- Tamaños de 44 px solo en móvil (`md:` mantiene el tamaño de escritorio) para no cambiar la composición en el ordenador.
- Deslizar: derecha = hecha, izquierda = mañana (la opción de posponer más usada). Solo en Tareas.

## 4. Favoritos de TikTok
- Ya existía guardar enlaces de TikTok (con oEmbed y enlaces cortos): lo he mejorado en lugar de duplicarlo.
- Datos del vídeo por el **oEmbed oficial** de TikTok (descripción, autor y portada). *(Cambiado después: ver «TikTok: la IA ve el vídeo entero».)*
- «No disponible» = TikTok responde 400/404 al oEmbed (privado o borrado). Un 403/429 (bloqueo temporal) no lo marca.
- La portada se descarga solo de los servidores de imágenes de TikTok (`*.tiktokcdn.com`…) y como mucho 3 MB, para pasársela al modelo como imagen.
- Tu nota se envía al modelo junto al texto. Si la escribes después, hay un botón «Volver a analizar con mi nota».
- «Subir el vídeo»: el archivo va directo del móvil a Supabase Storage con una URL firmada de un solo uso (Vercel no deja pasar más de 4,5 MB por el servidor). Máx. 50 MB (límite del plan gratuito de Supabase). Hasta 14 MB va dentro de la petición a Gemini; más grande, por la Files API de Gemini, que se borra justo después. El archivo de Storage se borra al terminar (bien o mal).
- El coste se estima con la duración que lee el propio móvil antes de subir (300 tokens/s, el mismo cálculo que YouTube) y no deja subir si no cabe en lo que queda del presupuesto del mes.
- En la captura rápida, si lo que pegas es (casi solo) un enlace de vídeo, va directo a Favoritos; el texto que lo acompañe se guarda como tu nota.
- Hasta 20 enlaces por pegada.

## 5. Correo de Outlook
- Microsoft Graph con el punto `common` (sirven cuentas personales y de empresa) y solo `offline_access User.Read Mail.Read`. Con `Mail.Read` BiBuru no puede enviar, borrar ni marcar como leído: «leído» refleja lo que hagas en Outlook.
- Las cuentas son personales (como la de Google): solo las ve quien las conecta, aunque se asignen a un negocio. El token va cifrado (AES-GCM con `TOKEN_ENCRYPTION_KEY`) y la app no puede leerlo ni el enlace de sincronización.
- Primera sincronización: últimos 30 días de la Bandeja de entrada (no todo el buzón), en páginas de 50 y como mucho 250 por pasada; después solo cambios (delta) cada 10 min.
- Se guarda remitente, asunto, fecha, vista previa (300 caracteres), leído y si tiene adjuntos. El cuerpo y los adjuntos se piden al abrir y no se guardan.
- El HTML se limpia en el servidor y se muestra en un iframe aislado sin scripts; las imágenes remotas van bloqueadas hasta pulsar «Mostrar imágenes» (para que no sepan que lo has abierto).
- «Responder en Outlook» abre el mensaje en Outlook (el enlace que da Microsoft).
- La IA solo ve un correo si activas «Usar la IA con mis correos» y pulsas «Resumir con IA» en ese correo (nunca automáticamente).
- Aviso de correo nuevo apagado por defecto y por cuenta; respeta tus horas de silencio; si llegan más de 3 a la vez, uno agrupado.

## 6. Instagram
- «Instagram API con inicio de sesión de Instagram» (graph.instagram.com), no la de Facebook: no hace falta página de Facebook. Sirve para cuentas de **empresa o creador**. En modo desarrollo funciona para las cuentas que añadas como «Instagram tester» de tu app (acceso estándar, sin revisión de Meta).
- Permisos: `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights`. No se piden mensajes ni comentarios.
- Token de 60 días, cifrado; se renueva solo cuando le quedan menos de 10 días. Aviso en Redes desde 7 días antes de caducar.
- Las cuentas y sus estadísticas son del espacio (las ve quien comparta el espacio contigo); el token nadie lo puede leer desde la app.
- Métricas: `views` en lugar de `impressions` (Meta la retiró en 2025). Seguidores diarios: Instagram solo los da con 100+ seguidores; por eso además guardo el total de seguidores en la foto diaria.
- Foto diaria de «ayer» (hora de Madrid) por el cron; 2 cuentas por pasada. Ranking con las últimas 30 publicaciones; métricas por publicación solo de las de los últimos 45 días (ahorra llamadas).
- Mejores días/horas: media de interacciones por publicación, con al menos 2 publicaciones en ese grupo para dar una recomendación.
- Gráficos de una sola serie en el azul del Resumen financiero (el rojo se reserva para «malo»).
- Programación: los archivos se suben a Storage (bucket privado, carpeta del espacio) y se pasan a Instagram con URLs firmadas de 3 h. Reintentos a los 2, 10 y 30 min; después «Error» con «Reintentar». Errores de formato no se reintentan.
- Límite de archivos: 50 MB cada uno y 500 MB en total (el plan gratuito de Supabase da 1 GB para todo). Se borran 3 días después de publicar.
- Arrastrar en el Calendario cambia solo el día (la hora se mantiene). En el móvil: mantener pulsado el asa ⋮⋮ en la vista Semana o Agenda.
- «Usar como idea» crea un borrador con el resumen, las ideas y tus notas del vídeo.
- Arreglo general: los avisos (toasts) quedaban ocultos detrás de las hojas abiertas; ahora salen encima.

## 7. TikTok de negocio
- APIs oficiales: Login Kit (token de acceso de 24 h + renovación de 365 días, ambos cifrados), Display API (perfil y vídeos) y Content Posting API.
- **Sin auditoría** TikTok obliga a que lo publicado por API sea privado (SELF_ONLY). Por eso, por defecto, BiBuru **no pide** `video.publish` y usa el mejor modo que sí sale público:
  1. **Directa**: solo si pones `TIKTOK_DIRECT_POST_AUDITED=1` en Vercel cuando TikTok apruebe la auditoría (y vuelves a conectar la cuenta).
  2. **Borrador**: con `video.upload` el vídeo llega a tu bandeja de TikTok y lo publicas tú desde la app (sale público).
  3. **Asistida**: si no hay permiso de subida, a la hora te llega un aviso; al tocarlo ves el vídeo para compartir/guardar y el texto para copiar.
- El estado general de una publicación dice «Hecha» (no «publicada») y cada red dice exactamente qué pasó: «Publicada», «Enviada a TikTok (borrador)» o «Aviso enviado».
- TikTok no da estadísticas por día: guardo cada día los acumulados de sus vídeos (visualizaciones e interacciones) y el dato del día es la diferencia con la foto anterior. El primer día no hay diferencia (sale «—»). TikTok no da «alcance».
- Subida de archivo en un solo trozo (archivos de 50 MB como mucho): no hace falta verificar un dominio en TikTok (sí haría falta para «PULL_FROM_URL»).
- El aviso de publicación asistida no respeta las horas de silencio: lo has programado tú a esa hora.
- Un fallo con una cuenta (token roto…) ya no para el cron de las demás.

## Cambios pedidos después (7/10)
- **Pagado ↔ no pagado**: el estado de pago de la lista es un selector. «Pagado» apunta un cobro por lo que falte; «Pendiente» quita los cobros del pedido
  (con «Deshacer», que los vuelve a poner). En el detalle hay «Marcar como no pagado».
- **Tareas de Stock como en BATU (Antola + Profity)**: se crea «Pedir <artículo>» cuando lo disponible está **a 0 o por debajo** (lo mismo que «Pedir ya»
  en Producción) o bajo el mínimo si le pones uno; **para hoy y prioridad alta**; la cantidad va en la nota y se actualiza sola. Si la tachas y sigue
  faltando, **no vuelve a salir**; cuando hay stock, se suelta y, si estaba pendiente, se completa sola. Tachar ya no pregunta nada (el toast ofrece
  «Apuntar unidades» si quieres). Se ponen al día también al abrir Tareas y Producción (BATU lo hacía cada hora).
- **Tareas como en Antola**: el apartado Tareas se ha rehecho siguiendo Antola, con el estilo de BiBuru.
  - **Proyectos = negocios**. Hay un chip por negocio (color e icono), y en el formulario aparece «Proyecto».
  - **Se mantiene el alta rápida** en lenguaje natural encima de la lista. El **«+» redondo** abre el formulario completo (`/tareas/nueva`).
  - **La «API» de Antola son Server Actions internas.** Hacen las mismas operaciones y siguen las mismas reglas: una tarea de otro espacio responde «No se encontró la tarea».
  - **Prioridad**: alta, media o baja (3, 2 o 1). Las que antes no tenían prioridad pasan a **media**.
  - **Repetición**: no se repite, cada día, días concretos, cada semana o cada mes. Cada tarea repetida pertenece a una serie.
    - Al completarla se crea la siguiente ocurrencia. Es única por tarea: un doble toque no la duplica.
    - Deshacer el completado borra esa siguiente ocurrencia si sigue pendiente.
    - Una repetitiva sin hacer se mueve sola a la ocurrencia de hoy, al abrir Tareas o Inicio y cada hora con el cron de avisos.
    - Repeticiones antiguas sin equivalente (cada año, cada N días o semanas, «hasta…») se aproximan y se deja una nota en la tarea para que la revises.
  - **Avisos por tarea**, como en Antola: «A una hora» o «Antes» (a la hora, 5, 10, 15 o 30 min, 1 h, 2 h o 1 día). Sin hora, «antes» se cuenta desde las 9:00.
    - **Ya no hay antelación global.** En Ajustes queda un interruptor, «Avisos de tareas».
    - A las tareas abiertas que ya tenían hora se les ha puesto «Antes» con la antelación que tenías configurada.
    - El alta rápida con hora avisa a esa hora.
  - **El cron envía cuando llega el `remind_at` de la tarea.** Respeta las horas de silencio y, si el aviso lleva más de 2 h de retraso, no lo envía.
    - El aviso muestra el título de la tarea y debajo cuándo es («Hoy a las 10:00»). Al tocarlo se abre `/tareas/<id>`.
    - Después de enviarlo, `remind_at` se borra solo si nadie lo ha cambiado mientras (compare-and-set).
  - **Posponer** (15 min o 1 h) mueve solo el aviso, no la fecha. **«Mañana»** pasa la tarea a mañana con la misma hora y el mismo aviso.
  - **Subtareas en su propia tabla** (`subtasks`), como máximo 50. Las tareas hijas que había antes se han copiado como subtareas.
  - **Clave externa `origen:clave`**, única por espacio. La usan las tareas de Stock (`stock:<negocio>:<artículo>`) y se suelta cuando ya no hace falta.
  - **Las fechas y horas «de pared» siguen en `due_date`/`due_time`.** Además se guardan los instantes UTC (`due_at`, `reminder_at`, `remind_at`), que son los que usa el cron.

## Diseño estilo Apple (7/10)
- **Más simple y limpio, según las guías de Apple (HIG).** Fondo gris agrupado de iOS, tarjetas blancas **sin borde**, controles con **relleno gris translúcido** (como los campos de búsqueda de iOS), botones en **cápsula** y un solo color de acento para lo que se pulsa.
- **Se aplica a toda la app desde `globals.css`** con unas pocas reglas globales, sin tocar cada pantalla:
  - Las tarjetas (`rounded-xl/2xl` + `bg-surface` + borde) pierden el borde.
  - Chips, campos y botones (`rounded-full/lg`) pasan a relleno gris.
  - Con «Aumentar contraste» del sistema vuelven los bordes.
- **Barra inferior flotante de cristal**, como la de iOS 26. Es la única pieza con material translúcido (la capa de navegación, nunca el contenido) y queda opaca con «Reducir transparencia».
- **Claro u oscuro según el sistema** (antes empezaba siempre en oscuro). Apple pide seguir el ajuste del iPhone. El selector de Ajustes sigue ahí por si quieres fijar uno.
- **Colores recalculados para contraste** (WCAG AA, mínimo 4,5:1 en texto pequeño):

  | Color | Claro | Oscuro |
  |---|---|---|
  | Acento | #5e50dd (5,7:1 con texto blanco) | relleno #5f52e4 (5,5:1); como texto #9d8fff (6,3:1) |
  | Rojo | #d70015 (5,4:1) | #ff6961 (6,0:1) |
  | Verde | #1f7a35 (5,4:1) | #30d158 |
  | Texto secundario | #6c6c72 (5,2:1) | #98989f (5,9:1) |

- **Listas como en Ajustes de iOS**: el separador empieza después del icono o del círculo. «Vencidas» ya no es una caja roja: solo el título en rojo, como en Recordatorios.
- **Estados de pedido**: cápsulas teñidas sin borde. El texto se mezcla con el color del tema para que se lea en claro y en oscuro.
- Se quita el subtítulo de relleno de Tareas («Lo que tienes que hacer…»).

## Trabajo autónomo «mejoras-todo» (7/10)
- **Puntos 1–5 ya estaban hechos** (pull requests anteriores): los he comprobado y no los he rehecho.
- **Tareas de Stock como en BATU** (a 0 o por debajo del mínimo, «Pedir …» para hoy): se mantiene lo que ya pediste en vez de preguntar otra vez.
- **Redes por negocio**: misma pantalla para «Todas las redes» (con filtro por negocio) y para la pestaña Redes de cada negocio (`RedesView`), así no hay dos versiones que mantener.
- **TikTok no tiene API pública de comentarios ni de mensajes** para una app propia (Login Kit no ofrece esos permisos). Su adaptador declara las capacidades a `false` y la app ofrece «Abrir mensajes en TikTok» con la explicación.
- **Permisos de mensajes de Instagram opcionales** (`/api/instagram/connect?mensajes=1`, botón «Activar mensajes»): pedirlos siempre rompería las conexiones actuales con «Invalid scopes» mientras Meta no los apruebe.
- **Webhooks + sincronización horaria**: Meta solo envía webhooks a apps en modo **Live**, y los de comentarios exigen **acceso avanzado**. Por eso, además de los webhooks (firma `X-Hub-Signature-256` comprobada), la bandeja se rellena sola cada hora, al abrir Redes (si los datos tienen más de 15 min) y con «Actualizar todo». Así funciona aunque la app siga en desarrollo.
- **Suscripción de la cuenta a webhooks** solo con `messages,comments` (modo Instagram) o `messages,feed` (modo Facebook): un campo que Meta no admita haría fallar la suscripción entera.
- **La primera sincronización de la bandeja no avisa** (si no, al conectar llegarían decenas de avisos de mensajes antiguos).
- **Nada se envía solo**: ni las respuestas guardadas ni la sugerencia de IA; siempre hay que pulsar «Enviar». Las respuestas pasan por «enviando → enviado / error» con «Reintentar».
- **IA de respuestas con la función `chat`** de `ai_usage` (cuenta en el presupuesto) para no cambiar la restricción de la tabla (migración solo aditiva). Apagada por defecto en Ajustes › Redes y mensajes.
- **Ventana de 24 h de Instagram** calculada desde el último mensaje recibido (`last_inbound_at`); pasada, se ofrece «Abrir en Instagram».
- **Mensajes borrados**: si Meta avisa de que un mensaje se borró, se borra también en BiBuru (lo pide su política).
- **«Crear pedido» desde un mensaje** abre el alta con `?crear=1&para=<nombre>&via=<red>`: los nombres `para`/`via` evitan chocar con los filtros de Pedidos (`cliente`, `canal`).
- **Sincronización dentro del cron de Redes** (cada 5 min, máx. 3 cuentas que lleven >1 h sin actualizar) en vez de un cron nuevo: Vercel Hobby limita los crons y así cada pasada es corta.
- **Límites de las redes**: si Instagram o TikTok responden «demasiadas peticiones», esa cuenta descansa 1 h (`rate_limited_until`) y se ve en su tarjeta. «Actualizar todo» funciona como mucho una vez por minuto.
- **Alertas de redes** (cifra redonda de seguidores, publicación ≥2× la media, caída brusca ≥ 2 %): apagadas por defecto; un aviso por hecho (`notification_log`) y respetan las horas de silencio.
- **Contador de mensajes** en la barra lateral y en la inferior (punto en «Redes» o en «Más»): cuenta hilos «sin responder» del espacio.

## Negocios, stock, revisiones y tareas sin fecha (8/10)
- **El stock guardado pasa a ser «lo que tienes ya descontados los pedidos nuevos».** Cada línea vinculada guarda su efecto (`order_items.stock_effects`) y `apply_order_stock` compara lo que debe haber descontado el pedido con lo que ya descontó (sus movimientos) y aplica solo la diferencia, en una transacción con `for update` sobre el pedido. Así editar ajusta la diferencia, cancelar/borrar devuelve, y repetirlo no descuenta dos veces.
- **Las líneas sin vincular (pedidos anteriores o texto libre) siguen «reservando» como antes** (columna Reservado, «Pedir ya»). Las vinculadas no reservan: ya están restadas. Antola recibe solo las sin vincular como pendientes.
- **Una línea se vincula sola** si encaja (en Producción: diseño + color + talla → prenda y DTF; si no, un artículo de Stock por producto o nombre) o eligiendo el artículo en la lista. Si no, «sin vincular al stock» y no descuenta.
- **Stock insuficiente: el pedido se guarda** y queda en negativo; aviso al guardar y la tarea «Pedir …» de siempre (la petición decía «Reponer…»: es la misma tarea, que en BiBuru se llama «Pedir …» como en BATU).
- **Editar un pedido anterior no lo hace restar**, salvo las líneas en las que eliges un artículo a mano. «Recalcular desde pedidos» (vista previa + aplicar, una vez por pedido) es la forma de hacerlo.
- **Pedidos creados con la IA** (tras confirmarlos) también descuentan; los importados de PROFITY no (son históricos).
- **Pestaña Stock = la tabla de Producción** (Pedir ya, prendas por modelo y talla, DTF) **+ Materiales y productos** debajo, para no perder los artículos genéricos. Las acciones Sumar/Restar/Fijar/Mínimo y el historial por artículo.
- **Pestañas:** se mantiene **Productos** (al final) aunque no estaba en la lista: es el catálogo con precios que usan los pedidos. **Bolsa imprenta, Facturas y Reglas Antola** solo con el módulo de producción, como antes. Las direcciones antiguas redirigen (307, no permanente, por si se vuelve atrás).
- **Ingresos** se mueve al final de Estadísticas («Ingresos sueltos»), para poder seguir añadiéndolos.
- **Pedidos por estado como en PROFITY:** no hay acceso a sus pantallas; fila de botones con el número de cada estado, que ya cuenta con el resto de filtros.
- **Resumen del negocio con el sistema de widgets de Inicio**, guardado por persona en `user_ui_prefs.business_widgets` (objeto por negocio): son preferencias personales, como Inicio. Dentro del negocio el ajuste «Negocio» no se muestra y todos los widgets usan ese negocio. El botón se llama «Editar resumen» (ya había un «Editar» del negocio).
- **Widgets de acceso** «Tareas del negocio» y «Objetivos activos» abren las secciones filtradas por el negocio. **Resumen de stock**: el valor a coste solo de artículos vinculados a un producto con coste (prendas y DTF no tienen coste guardado).
- **Mensajes del negocio:** el correo no tiene «respondido» en Outlook con permisos de lectura: se guarda en BiBuru (`mail_messages.triage`). Un correo cuenta como «sin responder» si no está leído ni marcado; leído sin marcar solo sale en «Todos».
- **Revisión:** tabla `reviews` (una por tipo y periodo y persona). La actual se calcula al momento y su foto se actualiza hasta pulsar «Revisado»; el cron (cada minuto) la genera a su hora aunque no haya avisos activados y avisa una vez (`notification_log`), fuera de horas de silencio. El stock que falta se toma de las tareas «Pedir …» abiertas (sirve igual en el cron).
- **Semanal:** de viernes a domingo revisa esa semana; de lunes a jueves, la anterior. Por defecto domingo 18:00. Sustituye el aviso antiguo de objetivos si está activa. Las 3 prioridades se crean como tareas de prioridad alta para el lunes siguiente (u hoy si ya pasó). **Mensual:** el día 1 (o el 2-3 si no se pudo) revisa el mes anterior.
- **IA en la Revisión:** solo un párrafo a petición, con las cifras (feature `review` en `ai_usage`).
- **«Sin fecha» y «Revisión de hoy» en Inicio:** en la disposición por defecto y, en un Inicio ya personalizado, se añaden una vez (`user_ui_prefs.seeded_widgets`); si los quitas no vuelven. Las tareas sin fecha también salen en el resumen de la mañana («N sin fecha esperando») y en la revisión diaria.
- **Rama `negocios-revision` sobre `mejoras-todo`** (PR #6 sin fusionar): el PR va a la rama principal y ya lleva dentro el #6.

## Sin mensajes de Instagram y TikTok (8/10)
- **Quitados a petición**: Bandeja de Redes, hilos, respuestas, webhook de Meta (`/api/webhooks/meta`), permisos de mensajes («Activar mensajes»),
  aviso de mensajes nuevos e IA de respuestas. Las tablas y columnas (`social_threads`, `social_messages`, `social_saved_replies`, `profiles.inbox_*`,
  `social_accounts.webhook_subscribed`/`inbox_synced_at`) se quedan sin usar: las migraciones son solo aditivas.
- La pestaña **Mensajes** de cada negocio y el widget «Mensajes sin responder» son solo **correo**. La Revisión cuenta solo correos.
- Los enlaces antiguos a `/redes/mensajes/<id>` llevan a Redes; Redes abre en «Contenido».
- Si en Meta quedó configurado el webhook, ahora recibirá un 404: se puede borrar en la app de Meta (no hace falta).

## Análisis de varios vídeos de YouTube (arreglo)
- Causa: al guardar varios enlaces a la vez, cada vídeo lanzaba su análisis en paralelo. Un vídeo de YouTube gasta muchos tokens y el plan
  gratuito de Gemini tiene tope por minuto: el segundo vídeo recibía **429 RESOURCE_EXHAUSTED**. `runAi` reintentaba a 1 s y 2 s (más cupo
  gastado), contaba como intento fallido y, tras 4, el vídeo quedaba en «Error» con el texto técnico en inglés.
- Ahora los vídeos se analizan **como mucho 2 a la vez por espacio** (`VIDEO_CONCURRENCY`, 1–4; antes de la mejora de velocidad era 1): se reclama el vídeo con un `update … where analysis_status <> 'analyzing'` y, si
  hay otro analizándose (actualizado hace < 6 min), vuelve a la cola sin espera. Quien está analizando sigue con el resto de la cola
  (`analyzeAndDrain`, máx. 150 s); varios `analyzeSoon` de una misma petición van en fila. El cron también va de uno en uno y para a los 35 s.
- Un 429 no gasta intento: vuelve a la cola con la espera que pide Gemini (`retryDelay`, mín. 1 min; 3 h si el tope es diario) y un mensaje en
  español (`src/lib/ai/errors.ts`). `runAi` solo reintenta un 429 si Gemini pide ≤ 15 s.
- Vídeo con `mediaResolution: low` (~100 tokens/s en vez de ~300): 3 veces menos tokens y coste, de sobra para un resumen.
- `maxOutputTokens` 1500 → 8192: en los modelos que «piensan», el pensamiento cuenta en ese tope y podía cortar el JSON («La IA no devolvió
  un análisis válido»). Solo se paga lo que se usa.
- Los vídeos que ya estaban en «Error» por esto (429, cuota, saturado o análisis no válido) vuelven solos a la cola en la siguiente pasada del cron.
- Prueba: `scripts/e2e/videos-queue.mjs` (Gemini falso que da 429 si recibe dos vídeos a la vez).

## Velocidad del análisis de vídeos
- **Pensamiento mínimo** (`thinking: "low"` → Gemini 3 `thinkingLevel: LOW`; 2.5 `thinkingBudget` 0/128; `src/lib/ai/thinking.ts`): era lo que más tardaba.
- **Menos fotogramas** en vídeos largos (`videoMetadata.fps`: 0,5 hasta 15 min, 0,25 más): menos tokens, respuesta antes. Si un modelo rechaza
  `thinkingConfig` o `fps` (400), el proveedor repite la petición sin ellos.
- **2 vídeos a la vez** por espacio (trabajadores locales en `analyzeSoon` + reclamo en BD); con más, 429.
- **Esperas cortas**: un 429 de ≤ 15 s lo reintenta `runAi`; si no, el vídeo espera lo que pide Gemini (mín. 15 s) y el propio trabajador lo
  retoma si son ≤ 45 s (antes: mín. 1 min y luego el cron, cada 3 min). Mientras espera, sigue con otros vídeos.
- **La lista se refresca sola** cada 4 s mientras haya vídeos en cola o analizándose (antes había que recargar).

## TikTok: la IA ve el vídeo entero
- A petición de la persona (sabiendo que va contra las normas de TikTok y que puede dejar de funcionar si lo bloquean), el análisis
  **baja el vídeo** de los TikTok públicos y se lo pasa a Gemini como un vídeo subido (dentro de la petición hasta 14 MB; si no, Files API).
- Cómo (`src/lib/favorites/tiktok-video.ts`): 1) la página pública del vídeo (JSON `__UNIVERSAL_DATA_FOR_REHYDRATION__` → `playAddr`; la descarga
  lleva las cookies de la página y `Referer`); 2) si TikTok bloquea (habitual desde servidores), el servicio público **tikwm.com** (sin clave;
  recibe solo el enlace público). Se apaga con `TIKTOK_FETCH_FALLBACK=off`.
- Seguridad: solo `https` a dominios de TikTok, sus CDN y tikwm (también en cada redirección), máx. 50 MB, tiempos máximos. Carruseles de fotos,
  privados o bloqueos → se analiza como antes (texto + portada) y la ficha lo dice con «Reintentar con el vídeo» o «Subir el vídeo».
- `saved_videos.tiktok_fetch` ('ok' | 'failed' | null). Los TikTok analizados antes solo con texto vuelven a la cola **una vez** (5 por pasada del
  cron), respetando la categoría y el negocio que ya tuvieran. Al volver a analizar cualquier vídeo, la categoría y el negocio puestos se mantienen.
- Un TikTok más largo que el límite de «vídeo largo» pide confirmación, como YouTube.
- Prueba: `scripts/e2e/tiktok-video.mjs` (TikTok falso con `TIKTOK_FETCH_TEST_BASE`, que solo existe para pruebas locales y se ignora en Vercel).

## Importar Favoritos de TikTok (de cualquier cuenta)
- TikTok no da los Favoritos ni los «Me gusta» por su API (ni con inicio de sesión), así que no se «vincula» la cuenta: se importa el archivo
  de **«Descargar tus datos»** de la cuenta que quieras (Ajustes y privacidad → Cuenta → Descargar tus datos, formato JSON).
- El archivo (ZIP tal cual, JSON o TXT) se lee **en el móvil** (`src/lib/favorites/tiktok-export.ts`, lector ZIP propio con `DecompressionStream`,
  sin dependencias); al servidor solo van los números de los vídeos, de 500 en 500 (`importTiktokExport`, Zod). Se ignoran sonidos, hashtags
  e historial. «Me gusta» opcional (apagado por defecto: pueden ser miles).
- Se guardan con `added_via = 'tiktok_import'`, `origin_list` «Favoritos de TikTok» / «Me gusta de TikTok», enlace `tiktok.com/@/video/<id>`
  y título provisional. El análisis (de 2 en 2, cola + cron, ahora 6 por pasada) baja el vídeo y rellena título, autor, enlace y portada.
  Si un importado no se puede abrir, no se analiza texto vacío: va a reintentos y, tras 4, a error.
- Para traer favoritos nuevos más adelante: volver a pedir el archivo e importarlo (no se repiten), o pegar enlaces / compartir.

## Atajo de iPhone «Compartir → BiBuru»
- Una PWA de iOS no puede salir en la hoja de compartir, así que se usa un atajo de la app Atajos que hace `POST /api/compartir` con JSON
  `{ clave, enlace }` (también formulario o `Authorization: Bearer`). Guarda los enlaces (máx. 20) en Favoritos y los analiza solos; responde un texto
  corto que el atajo enseña como notificación.
- No se puede entregar un atajo «para instalar con un toque»: Apple solo importa atajos firmados o compartidos desde un iPhone (enlace de iCloud).
  En Favoritos hay una guía de 7 pasos con botones para copiar la dirección y la clave.
- Clave personal en `share_tokens` (una por persona y espacio, RLS por `user_id` como `push_subscriptions`). Se guarda solo el sha256; la clave
  (`bb_` + 192 bits aleatorios) se ve una vez. Crear otra invalida la anterior; «Borrar clave» corta el atajo al momento. `/api/compartir` es
  público para el proxy de sesión pero exige la clave. Se cuentan los usos y la última vez.

## Pedidos de la web: pagados solos
- «De la web» = el canal contiene la palabra «web» (`is_web_channel`: Web, Tienda web, Página web; no «Webinar»). Se hace en la BD (triggers), así
  vale para el formulario, la IA y cualquier otra entrada, y para los pedidos que ya había (la migración los marca).
- Un cobro automático (`order_payments.auto_web`, tarjeta, fecha del pedido, nota «Pagado en la web») por lo que falte hasta el total. Se ajusta si
  cambia el total o se apunta un cobro a mano; se quita si se cancela o cambia el canal.
- «No pagado» a mano pone `orders.auto_paid_off` y se respeta aunque se edite el pedido; «Deshacer» lo quita.
- `sync_web_payment` es security definer y nadie puede llamarla directamente; solo los triggers.

## Reglas: diseños y prenda fija
- Un diseño se reconoce aunque el producto lleve más palabras («Camiseta Flysch negra» → Flysch; «Sudadera Gatazka» → Gatazka Sudadera; con
  versiones por prenda, la de la prenda del pedido). «Sudadera …» resta la sudadera aunque el color diga solo «Negra»; sin campo color se usa el
  color escrito en el producto.
- **Prenda fija de un diseño** (`dtf_designs.garment_model`, Reglas → «Prenda fija de un diseño»): al pedirlo, o al elegir su DTF a mano en el
  pedido (con talla), resta también esa prenda de la talla del pedido. La migración la pone en Gatazka Sudadera y Eguzkilore → la sudadera del negocio.

## Widgets de iPhone (Scriptable)
- iOS no deja a una app web (PWA) poner widgets en la pantalla de inicio; solo apps nativas. Se usa la app gratuita **Scriptable**: BiBuru genera
  el código (`src/lib/widget/script.ts`) con la dirección y una clave personal, y se pega una vez en Scriptable.
- `GET /api/widget` (público en el proxy, exige `Authorization: Bearer <clave>`) devuelve solo un resumen: tareas de hoy y atrasadas, ventas de hoy
  y del mes y beneficio del mes (`stats_totals`, las mismas cifras que Estadísticas), pedidos sin hacer, lo pendiente de cobro y las tareas «Pedir …».
- Clave en `widget_tokens` (solo hash, RLS por `user_id`, una por persona y espacio); «Desactivar» la borra. Parámetro del widget: vacío, `tareas`, `dinero`.
- Pruebas: el código se ejecuta en un Scriptable simulado (`scriptable-mock.ts`) en los tests y en `scripts/e2e/widget.mjs` contra la app real.

## Fuera el correo; Objetivos y Revisión fuera de la barra lateral
- Correo de Outlook eliminado por completo: código, pantallas, ajustes, widgets («Correos sin leer», «Mensajes sin responder»), avisos de correo nuevo,
  pestaña «Mensajes» de cada negocio (solo era correo), la parte de correo de la Revisión y la sincronización desde «Actualizar todo». Se deja de
  programar el cron `biburu-mail`. Las direcciones antiguas redirigen (`/correo` → Inicio, `/negocios/[id]/mensajes` → Resumen).
- Los datos del correo que ya estaban (tablas `mail_*`, con el acceso a Outlook cifrado) no se borran: las migraciones solo añaden. Si se quieren borrar
  también, se hace aparte. El permiso se puede retirar desde la cuenta de Microsoft (Privacidad → Aplicaciones).
- Revisión y Objetivos salen de la barra lateral de escritorio; siguen en «Más», en la barra inferior (si se eligen) y en sus widgets de Inicio.

## Proyectos: categorías con subcategorías para vídeos, notas y tareas
- En vez de un sistema nuevo, las categorías de Favoritos pasan a ser el árbol para organizar planes y proyectos: subcategorías («IA › Claude»),
  descripción, y notas y tareas también pueden ir en una. Una sola taxonomía para todo (y la IA de vídeos ya clasificaba con ella).
- Sección **Proyectos** (barra lateral y «Más»): el árbol con lo que hay en cada uno; cada proyecto reúne sus tareas (con alta rápida), notas (nueva
  nota que se abre para escribir) y vídeos, contando también los de sus subcategorías.
- Favoritos: al elegir una categoría salen sus subcategorías y el filtro las incluye. El gestor de categorías permite crear dentro de otra, mover y
  fusionar (lo de dentro pasa a la otra).
- La IA que analiza vídeos ve las rutas y elige la más concreta; si propone «IA › Gemini» la crea dentro de IA.
- Categorías de partida (migración): «Posibles negocios» e «IA» con «Claude» y «Otras IA», fijadas. Si ya había una «Claude» suelta, pasa dentro de IA.
- Borrar una categoría deja sus vídeos, notas y tareas sin categoría y sube sus subcategorías (no se borra nada más).

## Reordenar las categorías de los vídeos (sin volver a analizarlos)
- Con el árbol nuevo, los vídeos ya analizados se recolocan solos: la IA (modelo rápido) ve título, canal y resumen de 40 vídeos por llamada y elige
  la categoría más concreta. Lo que trata de IA va a «IA» (o «IA › Claude», «IA › Gemini»…) aunque se aplique a vender; «E-commerce» solo si el tema es ese.
- Coste: céntimos (solo texto). Sale en Ajustes → IA como «Reordenar categorías de vídeos».
- Lo que eliges a mano en la ficha de un vídeo queda fijado (`category_manual`) y no lo cambia la IA.
- Pasa solo una vez con los que ya había (al abrir Favoritos y en la tarea programada). «Reordenar vídeos con IA» (en Categorías) lo repite cuando cambies el árbol.
- Las categorías que se queden vacías (p. ej. «E-commerce» si todo era de IA) no se borran: se pueden fusionar o dejar.

## Conector de Claude (MCP) y «Pendiente de Claude»
- Petición: añadir tareas «o lo que sea» desde cualquier chat de Claude y que lo que se queda a medias en Claude o Claude Code aparezca en BiBuru.
- Servidor MCP remoto propio en `/api/mcp` (sin SDK: JSON-RPC pequeño y probado; sin estado, respuestas JSON, apto para Vercel Hobby). Sin OAuth: la clave va
  en la dirección (los conectores personalizados de claude.ai la admiten así) o en `Authorization: Bearer`. Se puede cambiar o desconectar en Ajustes.
- Herramientas: resumen de hoy, ver/crear/editar/completar tareas, notas, proyectos, eventos, búsqueda, guardar vídeos y `apuntar_pendiente`.
  No borra nada y no crea gastos ni pedidos (siguen necesitando confirmación en la app).
- «A medias» no se puede detectar desde fuera de Claude: se le pide a Claude que llame a `apuntar_pendiente` (instrucciones del servidor + texto para
  las preferencias). Va a «Pendiente de Claude» (proyecto fijado), sin fecha → sale en Proyectos y en Tareas → Bandeja.
- «Borra lo que se quede vacío»: categorías sin nada, sin fijar ni descripción y con más de 24 h se borran al terminar de reordenar y con «Borrar vacías».

## Eguzkilore en sudadera gris, negra o blanca (Akerra)
- Petición: que Eguzkilore reste de la sudadera gris, negra o blanca, y crear en el stock las que no estaban.
- «Prenda fija» admite ahora la familia «Sudadera» (además de un modelo concreto): resta la sudadera del color del pedido; sin color o con uno
  que no existe, la negra (lo de antes). `resolveShirtModel` ya distingue entre varias sudaderas por color (antes cogía la primera).
- Migración solo aditiva para los negocios «Akerra»: crea Sudadera gris/negra/blanca con las tallas de las sudaderas que ya había (o S–XXL) a 0
  y pone Eguzkilore en «Sudadera». Gatazka Sudadera sigue fija en la negra. En Reglas → «Prenda fija» sale la opción «Sudadera (del color del pedido)».

## Redes v2: publicar sin duplicados, texto por red y guía (tipo Metricool)
- Se aprovecha el módulo de Redes que ya había (cuentas por negocio, Instagram completo, TikTok en borrador, pg_cron cada 5 min) y se completa.
- Programador: Supabase pg_cron + pg_net (ya configurado al desplegar). Descartados el cron de Vercel Hobby (1 vez al día) y GitHub Actions
  (retrasos de 10–60 min y se desactiva tras 60 días sin actividad).
- Bloqueo: `claim_social_target` (UPDATE atómico con `locked_until` de 4 min). Dos pasadas a la vez, o «Publicar ahora» + programador, nunca envían dos veces.
- Reintentos 3 (5, 15, 45 min); los errores sin arreglo (formato, permisos) van directos a «Error». Mensajes traducidos por código/subcódigo.
- Cupo de Instagram con `content_publishing_limit` antes de crear el contenedor (que se crea justo al publicar: caduca a las 24 h).
- Archivos: se borran nada más salir bien en todas las cuentas (antes, a los 3 días). La publicación asistida los conserva para descargarlos.
- TikTok en modo borrador (inbox) no admite título por la API: botón «Copiar texto para TikTok» y aviso al móvil al llegar a la bandeja.
- Tope de 50 MB por archivo (límite de subida del plan gratis de Supabase); PNG se convierte a JPEG en el navegador (Instagram por API solo publica JPEG).

## Camiseta o sudadera en cada línea del pedido
- Petición: que en cada prenda haya que marcar camiseta o sudadera y que, según eso, reste de una cosa o de otra.
- `order_items.garment` (camiseta / sudadera / otro). Obligatorio en negocios con prendas en Producción; «Otro» para lo que no es prenda (no resta prenda, sí el DTF).
- Lo marcado manda sobre lo que se deducía del texto. La prenda fija de un diseño (p. ej. Gatazka Sudadera → sudadera negra) se respeta si es del mismo tipo; si se marca el otro tipo, se usa la prenda marcada del color del pedido.
- Pedidos antiguos (null) siguen como antes; al editarlos se propone lo deducido y basta con confirmar.
- Arreglado de paso: con `<form action>`, un aviso del propio formulario vaciaba los campos escritos; la comprobación va ahora en `onSubmit`.

## Conector de Claude: verlo todo
- Petición: un conector para Claude «que pueda ver todo».
- Se amplía el conector que ya había (misma dirección, nada que reconfigurar) con 16 herramientas de solo lectura: negocios, resumen con comparación,
  ventas mes a mes, pedidos, pedido entero, quién me debe, gastos, stock, calendario, objetivos, redes, vídeos, notas, noticias y revisiones.
- Antes no se exponían pedidos ni gastos; ahora se LEEN, pero crearlos o cambiarlos sigue necesitando la app (confirmación humana, como con la IA).
- Todo filtrado por el espacio de la clave (probado con la clave de otra persona en `scripts/e2e/mcp-read.mjs`).

## Conector de Claude: «va mal, se desconecta»
- Causa 1: cualquier fallo momentáneo de la base de datos al comprobar la clave se respondía como 401 «clave no válida», y claude.ai da
  el conector por desconectado con un 401. Ahora solo da 401 una clave que no existe; si la base de datos falla, 1 reintento y respuesta normal
  (las herramientas dicen «no responde, reintenta»). Nunca páginas de error HTML.
- Causa 2: las funciones de Vercel corrían en Washington (iad1) y el Supabase está en París (cdg1): ~0,3 s por consulta medidos desde Vercel.
  `vercel.json` fija la región cdg1 para toda la app (Hobby permite una región). También acelera el resto de BiBuru.

## Gastos generales repartidos por porcentajes
- Petición: un negocio de gastos generales y poder dividir un gasto en porcentajes entre negocios.
- El gasto se guarda una sola vez (no se duplica en cada negocio) con su reparto en `expense_splits`. Así editarlo, borrarlo o deshacer es un solo gesto
  y el total general nunca cambia. Cada negocio cuenta su parte en todas las cifras (Inicio, Estadísticas, Revisión, conector de Claude, CSV).
- Redondeo: cada parte hacia abajo y el céntimo que sobra al negocio con más porcentaje; igual en SQL y en TS (probado: 100 € a tercios = 33,33 + 33,33 + 33,34).
- «Gastos generales» es un negocio normal marcado `is_general`: sus gastos nuevos salen repartidos a partes iguales entre los demás (se puede cambiar).

## Gastos desde Claude y gráfico «desde el principio»
- `apuntar_gasto` en el conector: la única herramienta que escribe dinero. Su descripción y las instrucciones del servidor piden a Claude confirmar
  importe, negocio/reparto y fecha antes de llamarla (además, claude.ai pide permiso para usarla). No edita ni borra: devuelve el enlace a la app.
- Reparto «a partes iguales» con céntimos limpios: se cambia el redondeo al método del resto mayor (en SQL y TS); antes 90 € entre 3 daba 30,02 + 29,99 + 29,99.
- Widget «Resumen financiero»/«Ventas por mes»: el valor «6» pasa a ser «desde el principio (mínimo 6 meses)», así los widgets ya configurados muestran todo
  el histórico sin tocar nada; encima del gráfico, ingresos, gastos y beneficio del periodo.

## Ahorro personal (02/12/2026)
- Tablas propias en vez de un «negocio personal»: así es imposible que cuente en estadísticas, beneficio u objetivos de los negocios.
- RLS por persona (`user_id = auth.uid()`), no por espacio: el ahorro es privado aunque el espacio se comparta.
- El «me pago» guarda el negocio solo como referencia; no resta de sus cifras (la contabilidad del negocio no cambia).
- Saldos calculados al leer (suma de movimientos), nunca guardados: borrar un movimiento corrige todo.
- Huchas iniciales (AirPods Max 306 € para el 28/02/2027 y iPhone de trabajo 250 € en pausa) sembradas por la migración en el espacio con Akerra.
- €/mes = lo que falta ÷ fines de mes hasta la fecha objetivo (mínimo 1), redondeado hacia arriba.
- `apartar_ahorro` sin objetivo: en vez de un «ahorro suelto» aparte, una hucha «Ahorro general» sin meta (meta opcional en `savings_jars`). Así el total ahorrado sigue siendo la suma de huchas y no hay un segundo modelo.
- Un objetivo que no existe se crea al apartar (con la meta si viene en el texto: «Viaje 2.000 €»), para que apuntar desde Claude no falle por un nombre nuevo.
- Las fechas del conector entienden también «ayer», «anteayer» y «hace N días» (servía para gastos y ahorro).
- **Cambio (a petición): Disponible = beneficio neto − ahorrado.** Ya no hay saldo inicial ni «me pago»: lo disponible parte del beneficio neto de todos los negocios
  desde el principio (las mismas `stats_totals` que Estadísticas). «Me pago» sobraba porque ese dinero ya está en el beneficio (contaría dos veces). Siguen los ingresos y
  gastos personales que no vienen de los negocios. Las columnas/filas antiguas se quedan (migraciones solo aditivas), sin efecto en las cifras.

## Diseño musgo y lima (12/12)
Sustituye a «Diseño estilo Apple» a petición (guía de estilo con verde bosque + lima). Solo cambian tokens y unas pocas piezas:
- **Colores** (`globals.css`): lienzo blanco, tarjetas niebla `#eef1eb`, texto obsidiana `#0e0f0c`, secundario pizarra `#6a6c6a`
  (5,3:1 sobre blanco, 4,6:1 sobre tarjeta). Acento = lima `#9fe870` SOLO como relleno (botones, chips y pestañas activas) con texto
  bosque `#163300` encima (9,5:1). El lima no vale como texto sobre claro: `text-accent`, `border-accent` y `ring-accent` usan
  `--accent-text` (bosque en claro, 13,9:1; lima en oscuro, 9,9:1). Barras de progreso: `bg-accent-strong` (mismo criterio).
- **Oscuro**: suelo de bosque `#0a1400`, tarjetas `#13200a`, secundario `#a3b398` (7,6:1), lima para lo activo.
- **Navegación**: barra lateral y barra inferior en bosque `#163300` (`--nav`) con texto blanco y la sección activa en cápsula lima.
- **Letra**: Inter variable autoalojada (`@fontsource-variable/inter`, sin Google Fonts: CSP `font-src 'self'`). Títulos de página con
  `.font-display` (peso 900, −0,035em). Esquinas: campos 10 px, tarjetas 16 px, grandes 28 px; botones y chips en cápsula. Plano: sin sombras.
- **Gráficos** (12/12, «todo de ese estilo»): sin degradados. Ingresos = línea bosque `#163300` (lima en oscuro) con área lima plana
  (`--chart-income-area`); gastos = línea roja `#cb272f` SIN relleno: se distinguen por forma y luminancia, no solo por tono (daltonismo).
  Barras mensuales: ingresos bosque, gastos rojo, beneficio azul señal `#0b4c72` (`--chart-profit`), esquinas 6 px, máx. 44 px de ancho.
  Rejilla punteada, ejes en Inter 500 con cifras tabulares, burbuja de detalle `.chart-tip` (pastilla bosque, texto blanco).
  Cifras grandes en Inter 900 (`font-black`, −0,03em); insignias de icono en círculo (lima / bosque); variaciones como píldora tintada.
  `--good` claro `#2e6b0a` (6,0:1), `--bad` `#cb272f`. Barras de listas y progreso por defecto en `--accent-strong`.

## Diseño monocromo (12/12)
Sustituye a «Diseño musgo y lima» a petición («este mejor»: guía tipo shadcn/ui). Solo tokens y unas pocas piezas:
- **Colores**: lienzo `#f5f5f5`, tarjetas blancas con línea `#e5e5e5` + sombra casi imperceptible (`--card-shadow`), tinta `#0a0a0a`,
  secundario `#6b6b6b` (5,3:1 sobre blanco, 4,9:1 sobre el lienzo; el `#737373` de la guía no llegaba a 4,5:1 sobre el lienzo).
  Botón principal y lo activo: negro `#171717` con texto `#fafafa` (17:1). Único color: rojo `#d4000a` para error/borrar y pérdidas
  (5,1:1 sobre el lienzo). Lo «bueno» ya no es verde: va en tinta.
- **Oscuro**: fondo `#0a0a0a`, tarjetas `#171717`, secundario `#a1a1a1` (6,9:1), botón principal blanco con texto negro, rojo `#ff6467`.
- **Navegación**: barra lateral `#fafafa` sin línea; barra inferior blanca translúcida con línea fina y la pestaña activa en negro.
- **Letra**: Geist variable autoalojada (`@fontsource-variable/geist`, `ss01`/`cv11`). Títulos `.font-display` (600, −0,045em); cifras grandes
  `font-semibold tracking-[-0.035em]`.
- **Esquinas**: tarjetas 24 px, anidado 10 px, campos 18 px, botones y chips en cápsula.
- **Gráficos** monocromos y sin degradados: ingresos = línea tinta con área gris suave; gastos = línea gris DISCONTINUA sin relleno
  (se distinguen por forma y luminancia); barras: ingresos tinta, gastos gris claro, beneficio gris oscuro. Burbuja `.chart-tip`
  negra (blanca en oscuro). Como texto, `text-income` = tinta y `text-expense` = gris secundario (el gris de la línea no llega a 4,5:1).
- **Todo igual que la guía** (12/12, «los iconos y todo también»): iconos Lucide a 1,75 px (`svg.lucide`), sin cuadros de color detrás;
  etiquetas de cifras en mayúsculas 12 px (+0,05em); tarjetas con 20 px de relleno en pantallas anchas; botones en 500; pestañas del negocio
  como las de shadcn (cápsula gris con la activa en blanco); logo en gris. Sin ámbar, verde ni otros tonos: avisos en tinta, estados de
  pedido en grises de claro (sin hacer) a oscuro (enviado) y rojo solo para «Sin llegar»; prioridades gris claro/medio/rojo; paletas de
  negocios y etiquetas en grises. Los colores YA GUARDADOS de negocios, etiquetas y temas no se cambian (son datos): se cambian en Editar.

### Iconos de navegación sobrios (12/12)
- A petición («estos iconos de dibujos… al estilo ese»), la barra lateral, la inferior, «Más» y Ajustes → Navegación usan iconos geométricos en vez de los más ilustrados:
  Asistente = bocadillo, Tareas = círculo con check, Proyectos = carpeta, Noticias = RSS, Redes = arroba, Ahorro = cartera, Notas = hoja, Favoritos = marcador, Ajustes = deslizadores.
  Trazo 1,5 px (2 px la pestaña activa de la barra inferior). Todo en `nav-items.ts`.

### Optimizar y preparar para enseñar/vender (14/12)
- **Zod fuera del navegador** (~380 KB sin comprimir: Zod 4 arrastra todos sus idiomas). Los componentes de cliente importan solo módulos sin Zod:
  `lib/constants.ts` (estados de pedido, iconos/colores de negocio), `lib/tasks/priority.ts`, `lib/ai/kinds.ts`, `lib/notes/url.ts`, `lib/env-public.ts`
  (cliente de Supabase y `proxy.ts`) y `lib/home/layout.ts` valida a mano (el esquema para las Server Actions está en `layout-schema.ts`). Los módulos
  originales reexportan lo movido. Resultado (JS sin comprimir): Inicio 1,43 MB → 1,04 MB; Tareas 939 → 547 KB; Negocios 922 → 533 KB; Favoritos/Redes/Gastos 1,2 MB → ~0,6 MB.
  Regla: un componente `"use client"` no importa nada que importe `zod`.
- **Tope global de IA**: con el registro abierto todas las cuentas comparten la clave de Gemini. `runAi` comprueba también el gasto de TODAS las cuentas
  del mes (`ai_spend_total`, security definer, solo service_role) contra `AI_GLOBAL_MONTHLY_CENTS` (por defecto 1000 = 10 €; 0 = sin tope). Si no se puede consultar, manda el presupuesto de cada cuenta.
- **Portada pública `/conoce`**: quien entra en `/` sin sesión la ve (el resto de rutas siguen yendo a `/login`). Capturas reales con datos de ejemplo
  (`scripts/demo/seed-demo.sql` → `landing-shots.mjs` → `to-webp.py`, WebP de 30–55 KB en `public/conoce/`). `/login?modo=crear` abre «Crear cuenta».
- Importes siempre con separador de miles («5.755,74 €», `useGrouping: "always"`): en un panel con cifras juntas, mezclar «5755» y «23.448» parecía un error.
- Widget de Ahorro en el móvil: dos tarjetas arriba y la hucha a lo ancho (antes se cortaban las tres cifras).

## Ocultar lo del dueño y ordenar Ajustes (14/12)
- Pasos 1–3 de «preparar para vender poco a poco», con la condición de que al dueño no le cambie nada.
- Dueño = `OWNER_EMAILS`; si está vacía, `ALLOWED_EMAILS`; si también, todos. Así, antes de configurar nada, todo sigue igual para todos.
- Ocultos para otras cuentas: asistente de configuración (claves VAPID, etc.), importar desde PROFITY y activar el módulo de producción (Akerra).
  No hacen falta redirecciones: las pantallas de producción ya dependen de `production_enabled`, que otra cuenta no puede encender.
- Ajustes en bloques (Cuenta / Avisos / Apariencia y menú / Funciones / Avanzado) con atajos; las dos secciones de YouTube, juntas.
- Objetivos se queda aparte de Revisión: fusionarlos movía pantallas del dueño. Se reconsiderará con los módulos opcionales (paso 4).

## Rediseño con Hallmark: tema Furrow (14/12)
- Petición: «/hallmark redesign all», rediseño completo y estilo nuevo (se preguntó; se eligió «todo» y «estilo nuevo» frente a mantener el monocromo).
- Tema repartido por Hallmark: Furrow (de Console, Furrow y Cobalt). Motivo: cuaderno de registros de trabajo, claro para el día a día, cifras con unidad;
  Console es oscuro de base y Cobalt, demasiado técnico.
- Fase 1 (sistema, cambia las 48 pantallas a la vez): tokens nuevos mapeados a los nombres de la app, Red Hat Display/Text/Mono, teclas de 6 px, campos con borde,
  tarjetas con regla, etiquetas sin mayúsculas, barra lateral con sección activa como tecla blanca con filo mandarina, barra inferior sólida (sin cristal).
- Fase 2: portada `/conoce` recompuesta (Narrative Workflow, hero Counter con la ficha de una tarea real, 4 pasos con capturas reales, conexiones como filas,
  preguntas como filas, cierre con frase). Sin cejas, sin flechas pegadas al texto, sin marco de teléfono dibujado.
- Fase 3 (pendiente): recomponer cada pantalla de la app (qué va primero, tablas antes que tarjetas), por orden de uso. Los textos con «·» del contenido se tocan ahí.
- Las huchas guardan un emoji elegido por la persona: es contenido suyo y se mantiene.

## Nueva dirección: BiBuru = negocios + creadores, fusión con Kreo (14/12)
- Petición: el enfoque deja de ser «marcas de ropa» y pasa a ser **pequeños negocios y creadores de contenido**. Kreo (crear con IA, programar y
  publicar, aprobar, agenda) se fusiona en BiBuru. El nombre que se queda es **BiBuru**; «Kreo» pasa a ser la sección de crear contenido dentro de BiBuru.
- Marca nueva: cristal líquido azul (claro = «Cristal claro», oscuro = «Noche»), mascota **Buru**, la gota de cristal con ojos de luz (ficha 2 de
  `.hallmark/estilos/fichas/`). Paleta #C3D7FC / #2875FB / #1E3FB2 / #030E50. Sustituirá al tema Furrow.
- Lo que BiBuru ya tiene de Kreo: publicar en Instagram/TikTok, calendario de publicaciones, estadísticas de redes, IA, tareas, agenda, conector con Claude.
- Lo que hay que traer de Kreo: YouTube, flujo de aprobación (borrador → pendiente → aprobado), límite diario por cuenta (anti-baneo), crear imágenes/vídeos
  con IA con créditos, mejores horas y huecos libres, resumen semanal de contenido, análisis de competencia, borradores de respuesta, planificar el tiempo.
- Las funciones de ropa (producción, DTF, bolsa, reglas) quedan como módulo opcional; al dueño no le cambia nada.
- Pendiente: acceso al código de Kreo (está en otra cuenta) para copiar en vez de rehacer.
- TikTok, 100 % legal (a petición: «busca una legal»): se deja de bajar vídeos de TikTok (página pública con cookies y respaldo tikwm.com, contra sus
  condiciones). Ahora: oEmbed oficial de TikTok (título, autor, portada) → la IA analiza texto + portada; para el vídeo entero, «Subir el vídeo» (lo sube
  la persona). `TIKTOK_FETCH_FALLBACK` ya no se usa; `scripts/e2e/tiktok-video.mjs` se quita (probaba la descarga). `tiktok_fetch` = si el oEmbed respondió.
- Respuestas a los choques de la fusión: vender implica pagar Vercel Pro + Supabase Pro (se acepta, la regla de 0 € fijos queda para el uso propio);
  Stripe y términos legales a nombre de los padres con gestoría (como Bertakoa).
- Onboarding (a petición): uno potente al crear la cuenta y otro por cada perfil/negocio nuevo que lo personaliza (tipo, módulos, redes, objetivos).
  Diseño en `docs/PLAN-ONBOARDING.md`.

## Marca Buru y tema «Cristal» (14/12)
- Sustituye a Furrow (papel manila + mandarina). Mascota Buru (gota de cristal azul) como logo e icono de la app; marca en minúscula «biburu».
- A petición («métele mejor al glass y el fondo claro más azulito»): fondo claro azul hielo con luces grandes (cielo, agua, bruma, BiBuru), tarjetas de cristal muy transparentes con reflejo y filo de luz, chips seleccionados con la cápsula brillante.
- Todo con reglas globales y tokens: ninguna pantalla cambió de clases, así el cambio es reversible desde `globals.css`.
- Segunda vuelta (14/12, «absolutamente todo glass en el claro, que se note más»): en el tema claro TODA superficie es cristal (surface, surface-2, fill, selectores de color, citas del calendario, hojas y diálogos, esqueletos) con reglas `html:not(.dark)` de baja especificidad en `globals.css`; fondo más azul con más luces, cristal más transparente y filo de luz más grueso. Noche se queda como estaba.

## Onboarding de cuenta en `/bienvenida` (15/12)
- Migración `20261215000001_onboarding.sql` (aditiva): `profiles.use_cases/onboarding_step/onboarding/onboarded_at`,
  `businesses.kind/modules/onboarded_at/brand/goal_hint`. Las cuentas y negocios que ya existían quedan como hechos (y con todos los módulos):
  al dueño no le cambia nada.
- El layout de la app manda a `/bienvenida` a quien no tenga `onboarded_at`. Cada paso se guarda al avanzar (se sigue donde se quedó).
- Al terminar crea el negocio (Producción solo si `isOwner()`), el objetivo (euros con ingresos automáticos o número), 3–5 tareas
  «Primeros pasos» y la hora del resumen. Sin `revalidatePath`: re-renderizaría `/bienvenida`, cuyo redirect se saltaba las pantallas finales.
- `scripts/e2e/up.sh` marca al usuario de prueba como hecho salvo con `ONBOARDING=1`.

## Onboarding v2: diseño de las maquetas elegidas (15/12)
- Se rehízo el diseño de `/bienvenida` con las maquetas elegidas en `docs/ideas/elegir/ELECCIONES.md`; cuando un paso tenía varias, se mezclan en una pantalla o en fases seguidas.
  - Bienvenida: 4 diapositivas.
  - «Ya te entiendo» y los índices de capítulo.
  - Objetivo con medidor, teclado y «así de cerca está».
  - Avisos en cuatro fases: hora, qué, silencio y permiso; si es iPhone sin instalar, las instrucciones de 065.
  - Acuerdo con firma, racha y carta.
  - «Encajando las piezas», confeti propio, tarjeta y camino de pasos.
- Mismas acciones (`saveOnboardingProgress`, `finishOnboarding`) y sin migración: el esquema Zod añade campos opcionales.
  - Avisos y horas de silencio van a las columnas de `profiles` que ya existían.
  - La carta es una tarea a 3 meses.
  - La firma se guarda solo como `pledged`.
- El compromiso va antes de crear nada, para que `finishOnboarding` reciba ya la carta y el compromiso.
- `.dark:not(html)` re-deriva las variables de la app: un bloque `.dark` dentro de la página en claro heredaba los valores de `:root` y el texto salía oscuro sobre noche.
- Pendiente:
  - Rachas de verdad.
  - ~~Días de silencio (068): solo se guardan las horas.~~ Hecho el 16/12 (`profiles.quiet_days`).
  - Barra inferior según los módulos.
  - Chips de periodo del teclado (055).
  - El ticket medio de 30 € de las equivalencias es una suposición fija (`AVG_TICKET_EUR`).


### 16/12 · Onboarding que se adapta, comisiones, recordar pago, stock parado y colchón
- Edad y origen en columnas de `profiles` (contables, nullables, saltables). La adaptación (barra, Inicio, categorías) solo al terminar el onboarding y sin pisar `user_ui_prefs`: el dueño no cambia.
- Tipos nuevos (a petición): Reventa, Productos digitales, Creador UGC, Personalización, Foto y vídeo; ropa con modo «estampo yo» / «compro el stock». Canales por tipo definidos pero sin guardar (no hay dónde).
- Comisiones con las reglas actuales: cambiar una regla recalcula los pedidos del negocio (beneficio «real sin pensar»; si hiciera falta, añadir vigencia). Cuentan como gasto en todas las `stats_*` sin cambiar su firma.
- Recordar pago no envía nada: abre WhatsApp, Instagram o correo con el texto y apunta la fecha.
- Descansos por persona (no por espacio): descansa quien descansa. La publicación asistida se aplaza, no se salta.
- Contador DAC7 descartado por ahora (a petición).

## Vuelve la descarga de vídeos de TikTok, solo para el dueño (16/12)
- A petición del dueño («da igual que no sea legal del todo»): se recupera lo quitado el 14/12 (commit 12402ed). Con su cuenta, el análisis baja
  el vídeo (página pública con cookies → respaldo tikwm.com) y la IA lo ve entero; si falla, sigue como el 14/12 (oEmbed: título, autor, portada + «Subir el vídeo»).
- Solo el dueño: `isOwner()` con sesión; en el cron y en segundo plano, `isOwnerEmail` con el correo del usuario (`auth.admin.getUserById`, 10 min en memoria).
  Las demás cuentas siguen con la vía oficial: así una app que se venda no baja vídeos de TikTok de nadie más.
- Interruptor: `TIKTOK_DOWNLOAD=off` lo apaga del todo; `TIKTOK_FETCH_FALLBACK=off` quita solo tikwm. Mismas protecciones que antes (solo https a
  TikTok/sus CDN/tikwm, comprobado en cada redirección; máx. 50 MB; 12 s la página, 30 s el vídeo).
- El cron vuelve a poner en cola, de 5 en 5 y una sola vez, los TikTok del dueño analizados solo con texto (`tiktok_fetch` null u «ok» sin vídeo completo);
  tras intentarlo queda «ok» (con vídeo) o «failed» (no se repite; en la ficha, «Reintentar con el vídeo»).
- Riesgo asumido: va contra las condiciones de TikTok (pueden bloquear la IP de Vercel o cambiar la página; tikwm es un tercero sin garantías).
  `scripts/e2e/tiktok-video.mjs` vuelve (el usuario de prueba es dueño).

### 16/12 · Pendientes: contraste en Noche, recordar pago, comisiones, canales, «Sobre ti» y días sin avisos
- Contraste en Noche medido sobre los colores COMPUESTOS (fondo + desenfoque + `saturate` + cristal), no sobre los tokens sueltos: con el
  cristal blanco al 7 % y `saturate(2)`, la tarjeta más azul (móvil, arriba a la derecha) quedaba en ~rgb(45 128 255) y ni el texto principal pasaba.
  - Arreglo solo con tokens de Noche (`--dk-*`): cristal oscuro `rgb(14 30 92 / .36)` (el que ya decía el diseño), `--glass-saturate` 1,2, la luz blanca
    del fondo al 10 % (`--glow-white`, en Noche era una mancha gris) y «Agua» algo más honda. Texto: muted `#c0cded`, error `#ffb0b3`, acento `#b1ceff`, verde `#74e4be`.
  - Peor caso tras el cambio: error 4,6:1, muted 5,0:1 (también sobre el fondo sin tarjeta). El claro no cambia (mismos valores con los tokens nuevos).
  - El botón «Borrar definitivamente» (`bg-danger`) lleva texto oscuro en Noche: el blanco sobre el rojo claro no se leía.
- Recordar pago desde el detalle: si al pedido le falta teléfono, Instagram o correo, se toma el más reciente de otros pedidos del mismo cliente
  (`customerContact`, misma clave de cliente que «Quién me debe»), campo a campo. No se escribe nada en el pedido.
- Comisiones: con reglas en el negocio, la barra de totales sale también sin filtros (todos los pedidos) y cada pedido con comisión la enseña con su neto.
  El CSV añade «Comisión» solo si el negocio tiene reglas: sin reglas el CSV de siempre (Akerra no cambia).
- Canales sugeridos en el pedido (`suggestChannels`): primero los ya usados en el negocio, después los del tipo que falten. Sin tabla nueva.
  «Web» solo para tienda online y digitales, porque un canal con «web» marca el pedido como pagado; a los demás se les sugiere «Correo» / «Encargo».
- Ajustes › Cuenta › «Sobre ti»: edad y «¿Por dónde nos conociste?» (opcionales, `saveAboutYou` con Zod).
- Días sin avisos (068): `profiles.quiet_days smallint[]` (0 = domingo, null = como siempre). Esos días no salen el resumen diario, las atrasadas ni
  los avisos de redes; los recordatorios de tareas y eventos con hora sí. Se eligen en la pantalla de silencio del onboarding y en Ajustes › Avisos.
  Noticias, revisiones y el aviso de ahorro no cambian (tienen su propio día u horario).

### 16/12 · Versión simple para las cuentas que no son del dueño
- Una sola regla, pura y con tests: `featuresFor({ owner })` en `src/lib/features.ts`. El servidor la calcula con `getFeatures()` (correo del JWT, sin otra llamada); el navegador recibe las listas ya hechas.
- El dueño no ve ningún cambio: mismas secciones, nombres, orden de la barra lateral, barra por defecto, «Más», widgets y Ajustes (lo comprueban los tests).
- Otras cuentas: sin Noticias, Favoritos de vídeos, Widgets de iPhone, Conector de Claude ni Proyectos. Nada se borra: solo se oculta.
  - Las URLs las redirige el proxy (a Inicio; `/api/google` a Ajustes). Las acciones que crean o gastan IA lo comprueban (`featureDenied`).
  - Las claves ya creadas (widget, atajo, Claude) dejan de valer para esas cuentas; los crons de Noticias y Vídeos solo trabajan para el dueño.
  - Para saber qué ids son del dueño sin sesión: `owner_user_ids(correos)` (solo service_role, devuelve ids, nunca correos) con caché de 10 min.
  - El conector de Claude no se desconecta si la comprobación falla por la base de datos (como con la clave).
- Barra simple «Inicio · Vender · Crear · Tareas · Más».
  - Vender = Negocios con otro nombre e icono (no hay página nueva).
  - Crear = nueva clave de sección (`crear`) que abre Redes y está activa también en Calendario; arriba de las dos, «Contenido | Calendario».
  - «Más» no repite lo que ya va dentro de una pestaña. En escritorio, las 4 arriba y el resto bajo «Más».
- No se pisa lo elegido: una barra guardada se respeta quitando lo oculto; si no queda nada, la simple. El onboarding de una cuenta que no es del dueño guarda la barra simple (`tabsFor(biz, { simple })`).
- Pendiente: la búsqueda del Asistente (chat) aún puede citar vídeos antiguos; el módulo de producción ya era del dueño (Facturas y PROFITY, sin cambios).

### 16/12 · Ruta, racha real y tarjeta «Mis números»
- La ruta se elige por el tipo y la etapa del negocio principal, y se puede cambiar. Las misiones van por id: lo hecho en una ruta cuenta en otra.
- Misiones automáticas por recuentos (`ruta_facts`) que se guardan con su día: no se desmarcan si luego baja el recuento (borrar un gasto no te quita la misión).
- Racha: un congelador por semana natural, no acumulable. Hoy sin actividad = «en peligro», no rota. Las tareas completadas cuentan para quien las creó (no hay `completed_by`).
- El dueño no ve la Ruta (encaja en `featuresFor`: `ruta = !owner`); el aviso de racha nace apagado en cuentas antiguas y encendido en las nuevas.
- Otras cuentas: Ruta como quinta pestaña de la barra simple (5 + «Más», el máximo), la última para que con el botón + pase sola a «Más».
  Se prefirió a dejarla solo en «Más» porque la racha pide abrirla a diario; en Inicio, además, el widget va arriba.
- El aviso de racha se calla en los «días sin avisos» (`quiet_days`): no es urgente, aunque ese día se pueda gastar el congelador.
- Tarjeta con next/og en el servidor (no canvas): mismo aspecto en todos los móviles. Privacidad por defecto: sin nombre del negocio; opción de ocultar importes.
- Guías al estilo PERTX: pasos concretos y números sinceros, sin promesas de dinero fácil.

### 16/12 · Diseño de Redes y Contenido (packs 20 y 21)
- Se aplica el estilo de las maquetas elegidas sin quitar funciones: cifras grandes, cápsulas, mosaico y Buru. Mismos datos que antes; nada inventado.
- Lo que las maquetas enseñan y la app no tiene se deja fuera: aprobación (055 → el tablero filtra por estado), propuestas de texto con IA (053 → solo el estudio visual), retención y «bajas» (las APIs no las dan), «Año» en el periodo y el «+» de los mejores huecos (crear con hora exacta cambiaría la acción `createDraft`).
- Mapa de horas y reloj: media de interacciones por publicación real (franjas de 2 h; un hueco cuenta con 2 publicaciones o más). Ideas = vídeos de Favoritos analizados y sin usar; «Al calendario» = «Usar como idea».
- Las cuentas van arriba solo si hay que actuar (conectar, renovar, resultado de conectar); si no, al final de la pestaña.

### 16/12 · Diseño de Pedidos, Gastos y Estadísticas (packs 17b, 18 y 31)
- Se aplica el estilo de las maquetas sin tocar funciones, rutas ni BD: cabecera «48 pedidos por …» con barra y casillas de estado (002), lista por días (001), menú de pago (015),
  detalle con anillo cobrado/debe y estados en losetas (007/008), cobro con importe enorme (013), «Quién me debe» con anillo por antigüedad (016) y vacío en verde (030), Buru en lista vacía (028),
  barra flotante y hoja de estados en la edición masiva (019/020). Gastos: mes en grande con barra por categorías y lista por días (036); reparto con barra y deslizadores (041).
- Estados con colores propios de Pedidos (`tone.ts`) en vez de cambiar `ORDER_STATUS_COLOR` (monocromo, lo usan otras pantallas).
- El estado del pedido en el detalle sigue siendo parte del formulario (se guarda con «Guardar pedido»): un botón que guardase solo el estado chocaría con el formulario abierto.
- «Deslizar» en la lista: derecha = Marcar como pagado, izquierda = Enviado (atajos de acciones que ya existían). «Hecho» de la maqueta no existe como estado.
- «¿Dónde ganas más?» (042) por canal a partir de los pedidos del periodo (coste de lo vendido + comisión), avisando de que no incluye gastos generales; «Beneficio mes a mes» compara con el mismo mes del año anterior (043).
- No aplicados aquí (son de otras secciones): hucha que se llena (a/041), stock bajo (a/044), captura en cola (a/046, b/095), aviso push (a/047), publicación (a/048), noticias (a/049), IA escribe (a/050).
  Producción (022–024), resumen bento/cartera (025–027), dictar a Buru (012) y éxito con confeti (029) quedan fuera: o son de Producción/Inicio o necesitarían funciones nuevas.
## Inicio, barra y animaciones comunes (16/12)
- Inicio mezcla las maquetas elegidas (Buru saluda, rejilla iOS/bento, creadora, anillo, cartera) SIN dejar de ser el Inicio de widgets: mismos widgets, datos y personalización; solo cambia cómo se pintan.
- El saludo de Buru no usa IA: frase y «Empieza por aquí» salen de cifras reales (pedidos sin hacer, deuda, tareas de hoy, próxima publicación); con horas de silencio Buru duerme.
- El anillo del Resumen financiero mide el beneficio del mes contra un objetivo de beneficio activo; sin objetivo, contra el mes pasado. La previsión es lineal y no sale antes del día 3 (con dos días es ruido).
- Barra inferior solo iconos con cápsula que viaja (el nombre sale un instante al cambiar y va en `aria-label`). «Más» en rejilla y la barra se elige con interruptores y vista previa; mismos datos (`user_ui_prefs`) y acciones.
- Animaciones comunes solo con transform/opacity y estado final por defecto: sin JS ni reduced-motion, todo se ve quieto y completo. La cifra de rodillo es CSS puro para usarse en componentes de servidor.
### 16/12 · Diseño elegido en Stock, Ahorro y Ajustes (packs 22, 23 y 25)
- **Stock** (072, 073, 075): prendas y DTF como matriz de casillas coloreadas (agotada / bajo mínimo / hay, con leyenda y el estado también en el nombre accesible).
  Tocar una casilla abre `QuickAdjust` (`src/components/stock/quick-adjust.tsx`): la cuenta «tienes − reservadas = libres» como ecuación, contador gigante con −/+ y
  saltos +1/+5/+10/+25 y el motivo en cápsulas. «Recuento» = `adjustStock` en modo `set`; los demás motivos apuntan la diferencia (`in`/`out`). Mínimo, editar,
  historial y «Pedir N» (la tarea «Pedir …» que ya existe) siguen ahí. La previsión «te quedas sin ninguna el viernes» de la maqueta no se puso: no hay datos de ritmo fiables.
- **Ahorro** (077, 079, 081, 082): la cifra grande «Puedes apartar» con su cuenta debajo; huchas en filas que abren el detalle con anillo y «Apartar <€/mes>»,
  o la celebración con Buru y confeti si está conseguida («Lo he comprado» = `markBought`). El cierre de mes es una tarjeta con el beneficio de cada negocio
  (`monthSuggestion` devuelve ahora `byBusiness`, agrupando las mismas filas de `stats_totals`) y la propuesta 25/50/75 % u «Otra» → hoja de Apartar.
- **Ajustes** (091–094): perfil arriba (negocios, días seguidos de la racha real, tareas y notas), accesos (espacio, IA del mes, Claude, widgets), tus negocios con
  su estado (pedidos por enviar) y los cinco bloques como tarjetas con su resumen; debajo, las mismas secciones con sus anclas. Avisos: franja de silencio de 24 h
  con luna y sol (dos `input range` accesibles) y cada aviso con interruptor y «cuándo sonará». La personalización de la barra no se tocó (es de otro agente).
### 16/12 · Diseño de Tareas, Notas, Bandeja, Búsqueda y estados vacíos
- Tareas (018/014/016): cada tarea es una tarjeta de cristal; deslizar descubre el verde «Hecha» o el azul «Mañana» y la tarjeta sale hacia su lado.
  `TaskSwipeRow` vive en `components/tasks` (no se tocó `ui/swipe-row`, que es común). Los widgets de Inicio usan la variante unida (`compact`).
- «Día cerrado» (025) con datos reales: hechas hoy (día de pared), tareas de mañana y racha de la Ruta (`getDayDoneStats`). Sin hechas = «Hoy está despejado».
- 022 (calendario mes) adaptado a «Próximos 7 días» como tira de días con puntos y «Añadir» por día: el mes entero ya está en Calendario (de otra sección).
- Borrar con «Deshacer» (090) SIN tocar las acciones: la tarea se oculta en todas las listas y `deleteTask` se manda al acabar el aviso (5 s) o al
  pasar la app a segundo plano (`tasks/pending-delete.ts`). La cuenta atrás del aviso sería de `ui/toast` (otro ámbito): no se añadió.
- Captura (083/084): a pantalla completa en el móvil; «BiBuru entiende» usa `parseQuickTask` (lo mismo que verá la bandeja). Dictado = el de siempre
  (Gemini), ahora con `useVoiceRecorder` y pantalla de Noche; la onda es decorativa (CSS), no mide el micro. Sin cámara ni adjuntos (no existen).
- Bandeja (085): propuesta con su % de seguridad; el dinero en ámbar y «Confirmar». No se añadió «Aceptar las seguras» (sería una función nueva).
- Búsqueda (090/099): filtros por tipo y resultados agrupados con lo buscado resaltado (sin HTML: `<b>` del fragmento → `mark`). Sin resultados:
  «O apúntalo ya» crea tarea (`createTaskQuick`) o nota. No hay «¿Querías decir…?» (haría falta búsqueda difusa).
- Vacíos (096–100): `components/empty/empty-state.tsx` para todas las secciones. 097 es la página `/offline` (con la cola real de capturas);
  100 es `BudgetBanner variant="rest"` (solo Bandeja; el resto de pantallas sigue con el aviso corto). 096 y 098 quedan para Contenido/Redes.
### 16/12 · Menos saturado: tareas-ajustes
Regla: un protagonista arriba + 2-3 bloques antes de hacer scroll en 390×844, y cada cifra una sola vez. No se quitó ninguna función.
- **16 Tareas** (018, 022, 025) → mezcla. Hoy y «Próximos 7 días» ya se leían bien (tira de días + lista). En «Día cerrado» la misma cifra salía tres
  veces (insignia «8 de 8», frase y fila «8 hechas hoy · 1 para mañana»): queda Buru + una frase (hechas, racha si hay, mañana) + las dos acciones.
- **28 Animaciones de tareas** (014, 016, 090): sin cambios; son gestos, no añaden bloques.
- **24 Notas y captura** (083, 084, 085, 088, 090) → mezcla. Fuera la barra «Buscar en N notas» (la lupa de la cabecera y «Buscar…» de la barra lateral hacen
  lo mismo) y la ayuda «Toca una carpeta…» del móvil. Las acciones de carpeta salen en la abierta (y al pasar en escritorio): antes cortaban «Clie…».
  En una carpeta vacía el vacío ya no repite «Nueva nota» (está justo encima). Captura, dictado, bandeja y búsqueda se quedan como estaban; el resaltado
  de la búsqueda ya no parte la palabra.
- **26 Pantallas vacías** → mezcla. «La IA descansa» (100) en la Bandeja queda en Buru + frase + «Subir el tope»: el gasto por función ya está en Ajustes
  y «Mientras tanto» repetía la frase; así las capturas por clasificar se ven antes.
- **23 Ahorro** (077, 079, 081, 082) → mezcla. 077 es el protagonista; 079 y 081 viven en la hoja de cada hucha. En el cierre de mes (082) fuera el vaso que se
  llenaba y la tarjeta «Propuesta: 50 % X €»: la cifra a apartar sale una vez, en el botón, con 25/50/75 %/Otra encima.
- **25 Ajustes** (091, 092, 093, 094) → mezcla mínima. Arriba: perfil en una fila (092, inicial + nombre + correo), los cinco bloques con su resumen (093, el índice;
  la IA del mes, Claude, widgets y cuentas sin negocio pasan a su resumen) y tus negocios con su tipo (091). Fuera las tres cifras (negocios, racha, tareas y notas),
  las filas de accesos, los atajos «#…» (las anclas siguen) y «pedidos por enviar» (no es un ajuste y repetía Pedidos). «Tu cuenta» deja solo la zona horaria
  (el correo ya está arriba y el presupuesto, editable, en Funciones). 094 (franja de silencio) sin cambios.

### 16/12 · Menos saturado: inicio-redes
- **15 Inicio** (mezcla): se quedan Buru saluda + «Empieza por aquí» arriba y el anillo del Resumen financiero. La previsión pasa dentro del anillo (una tarjeta menos);
  con el gráfico «desde el principio» sus totales eran los mismos que «X en total» y «Beneficio total», así que solo se enseñan en el gráfico. Solo rueda la cifra del anillo:
  seis rodillos a la vez (Ventas, Beneficio, Ahorro, Tareas, Seguidores, Objetivos) distraían; las acciones de Buru ya no entran en cascada. El Resumen del negocio hereda lo mismo.
  El widget de Ahorro vuelve a las tres tarjetas finas que pidió el dueño (la cartera 012 lo hacía alto y repetía «Disponible» en grande). `Odometer` pinta sus dígitos con `::before`: innerText = la cifra limpia.
- **19 Barra** (mezcla, sin cambios): 047, 048 y 050 viven cada una en su pantalla («Más», barra, Ajustes › Navegación) y se leen de un vistazo.
- **20 Contenido** (mezcla mínima): protagonista = calendario del mes (052) con su lista del día, que absorbe la cola de hoy (062: estado, vistas, error y «Reintentar ya»).
  Fuera el resumen semanal (061: repetía seguidores, mejor pieza y huecos que ya están en Estadísticas y en el colchón) y el bocadillo de Buru de las ideas (059 se queda como lista).
  El mapa de horas (057) se va a Estadísticas y sustituye al reloj (058): decían lo mismo y «tus 3 mejores huecos» se entiende sin descifrar. Estudio (053) y tablero (055) siguen.
- **21 Redes** (mezcla): cifra de seguidores (063) como protagonista, mosaico (068) con detalle (065) y cuentas (069). El día a día (070) y los gráficos por día, en «Más detalles»;
  el gráfico de seguidores repetido ahí se quita (ya está bajo la cifra). Se borran `weekPublishing` y `hourClock` (sin uso) con sus tests.


### 16/12 · Menos saturado: pedidos-stock
- **17b Pedidos** (mezcla): lista = 002 (cifra grande y casillas) + 001 (días y deslizar). Fuera la barra de colores (repetía las casillas) y el nº de «Todos» (era la cifra grande);
  «Me deben» pasa a una fila con enlace; en el cuadro de totales con filtros ya no se repiten nº de pedidos e importe. «Quién me debe» = 016 con «Ver pedidos» en vez de repetir el total.
  Detalle = 007 (cabecera tipo ticket, estados en losetas) sin el anillo de 008: el pendiente salía tres veces (anillo, fila y botón «Cobrar X»). La barra de guardar ya no repite el total. Cobro (013) y selección (019/020) sin cambios.
- **18 Gastos y Estadísticas** (mezcla): Gastos (036/041) se queda igual; Estadísticas = cifras + gráfico mensual + «¿Dónde ganas más?» (042). 043 (año anterior) va plegado: eran dos gráficos de beneficio seguidos.
- **31 Animaciones**: una entrada por pantalla. Se quitan la subida de cabeceras secundarias, el escalonado de gastos, deudas y canales, las barras que crecían en canales y el «salto» de cada parte del reparto al teclear. Quedan furgoneta, moneda, giro del estado de pago, menú y Buru.
- **22 Stock** (mezcla 072 + 075, 073 en la hoja): fuera el título «Tallas de un vistazo»; «Pedir ya» enseña 3; Catálogo / Añadir artículo / Recalcular bajan antes de «Últimos movimientos».
  En el ajuste rápido, mínimo e historial van en «Mínimo y movimientos» (plegado) y el texto bajo la cuenta solo sale si aporta (reservadas o pedir sin tarea). «Sin moverse» igual.

- De paso: el menú de pago se abre hacia arriba si la fila está al pie de la pantalla (antes quedaba fuera). e2e puestos al día con el diseño de hoy:
  `orders-bulk` (barra + hoja «Estado…»), `stock` (ajuste rápido con «Llegada») y `expense-split` (etiquetas exactas: el deslizador también dice «porcentaje»).

### 16/12 · Pulido visual: tareas-ajustes
- Revisión: las tarjetas de tareas se salían por la derecha (elemento de rejilla sin `min-w-0`); la fecha de las atrasadas ya no se corta («13/12» aparte) y «1 pedido» en singular.
- Tarea: el formulario completo va plegado en «Editar tarea» (las acciones rápidas y las subtareas, arriba); las notas ya no salen dos veces. Alta rápida y búsqueda con textos de ejemplo que caben en el móvil.
- «Próximos 7 días» y el asistente sin recuadros punteados; Objetivos vacío con `EmptyState` (Buru). Volver con `‹` igual en tarea, nota y objetivo; el título de un objetivo no parte «5.000 €».
- Nota: editor con la letra normal (no monoespaciada), título en Funnel Display, botón de fijar en cápsula y «Vista previa» solo icono en el móvil (antes se cortaba).
- Bandeja: título «Bandeja», fechas «hoy / ayer / 12 dic» y menos aire entre texto y botones. La captura a pantalla completa ya no deja ver letras de la lista de detrás.
- Ahorro: las huchas enseñan el nombre entero (cifras «960 € de 2.500 €» y % bajo la barra); la cuenta del disponible alineada en dos columnas; el anillo del detalle ya no se desborda; ancho máximo en escritorio.
- Ajustes: los siete días de «Días sin avisos» en una fila; el bloque de borrar cuenta sin hueco vacío; «Eventos con hora» no repite la antelación del selector.
### 16/12 · Pulido visual: inicio-general
- **Común (ui/layout)**: `PageHeader` con título y buscar en la misma fila (centrados) y el subtítulo debajo a todo el ancho (antes, con subtítulo largo el botón bajaba).
  Input, Select y Textarea de `ui/` comparten `.field-control` (relleno blanco de los campos): el Select ya no coge el tinte azul de los selectores de color.
  `ui/EmptyState` sin recuadro punteado (icono en burbuja). Hojas de Inicio sin doble relleno.
- **Inicio**: el anillo del beneficio arriba con su cabecera (en escritorio flotaba en medio) y «de 2.030 € el mes pasado» en euros redondos; Ingresos/Gastos también redondos.
  Ahorro: sin iconos en móvil (el nombre de la hucha ya no se corta). Bandeja = «Bandeja» en el widget pequeño; la agenda deja dos líneas al título; la captura no salta de línea.
  En edición, un widget pequeño no enseña el botón de tamaño en móvil (no cabían cuatro botones; el tamaño está en sus ajustes).
- **Resumen del negocio**: sin « · Taller Norte» repetido en cada widget (`HomeCtx.fixedBusiness` + `bizLabel`), sin cabecera «Resumen» (ya es la pestaña) y «Editar resumen» abajo junto a «Archivar».
- **Negocios**: sin raya de color a la izquierda (el icono ya lleva el color), variación en verde/rojo, fechas libres plegadas en «Elegir fechas» (también en Estadísticas).
- **Redes**: espacio de archivos en una línea («0 MB de 500 MB», con coma) y la barra solo si se usa algo; el aviso de TikTok plegado en «¿por qué?»;
  «Modo descanso» como botón ligero (cabe en la fila de «Crear para hoy»); «Más detalles» no se parte; Estadísticas vacía con `EmptyState`.
- **Calendario**: en escritorio hoy siempre en azul (antes, al estar elegido, no se marcaba); la lista del día con hora o «Todo el día» y una raya del color del negocio en vez de un bloque de 40 px.
- **Bienvenida**: las tarjetas de «¿Para qué?» con el texto siempre bajo el icono. **Login**: pestaña «Con código» (no partía en dos líneas). **Portada**: capturas nuevas con el tema Cristal
  (`landing-shots.mjs` recorta 264 px de barra lateral y acepta `OUT`; `to-webp.py` acepta `IN`). Conviene volver a sacarlas cuando se junten los pulidos de las demás pantallas.

## 16/12 · Pulido visual: pedidos
- Solo presentación (sin lógica, acciones ni BD). Revisado en móvil 390 px (claro y Noche) y escritorio con `seed-demo.sql`.
- Pedidos: cabecera en plural («4 pedidos sin hacer por …»); los selectores de estado y pago no se parten («Sin llegar», «Pago parcial»); el aviso de deslizar va junto a «Seleccionar»; los controles de cada fila se ocultan al seleccionar; el total del día solo sale si hay más de un pedido. Un negocio sin pedidos ve solo el `EmptyState`, sin casillas, filtros ni pie.
- Cobros: «Debe X» bajo la cifra, métodos en 3 + 2, un solo botón principal («Cobrar X» / «Añadir cobro»). Quién me debe: pedidos como pastillas finas, «Crear tarea» como icono junto a «Recordar pago». Recordar pago: canales en tres fichas.
- Gastos: vacío con `EmptyState`; reparto sin la frase repetida («Total 100 %» en verde basta). Estadísticas: cifras de canales con la letra normal (no mono), sin «Producto y talla» si repite productos ni «Colores» vacío. Stock: sin columnas de talla vacías, «Pedir ya» en dos líneas, enlaces con `--accent-text`. Bolsa: botones juntos.

## 16/12 · Landings del enfoque «Gana dinero en redes, aunque empieces hoy»
- **Decisión**: la parte pública deja de presentar BiBuru como «tus negocios y tu día» para autónomos y pasa a hablar a gente de 15–30 años que vende o crea en redes,
  o quiere empezar. Tres piezas: Empieza · Vende · Crea. Mismo mensaje en `/conoce`, `/empieza`, `/vende`, `/crea`, `/test` y en la frase descriptiva de `/privacidad` y `/terminos` (el texto legal no cambia).
- **Una landing por tipo de vídeo** (`/empieza`, `/vende`, `/crea`): el enlace de la bio lleva a la que cuenta lo mismo que el vídeo; cada una con su dolor concreto y las otras dos piezas al final.
  Comparten componentes (`src/components/landing/`) para no repetir código.
- **Solo lo que existe**: cada frase sale del código (Ruta y racha, «Recordar pago», «Pedir ya», `FEE_SUGGESTIONS`, colchón, modo descanso, «¿Cuándo publicar?»). El ejemplo de comisiones de `/vende`
  se calcula con `feeForOrder` y las sugerencias reales. Nada de cifras, testimonios, logos ni nº de usuarios. Se quita la ficha de `parseQuickTask` (era del mensaje antiguo).
- **Test sin guardar nada**: el resultado va en `?r=<tipo>` para compartirlo (Web Share o copiar enlace). Puntúa tipos del catálogo del onboarding y la ruta sale de `routeFor` como alguien que empieza;
  las 3 misiones omiten «Empieza tu ruta» (se marca sola al crear la cuenta). El cliente solo carga `quiz.ts` (sin Zod ni misiones); el resultado lo pinta el servidor.
- **Capturas nuevas** con datos de ejemplo de reventa (nombres inventados, sin nada de los negocios reales) y la versión de una cuenta nueva (`OWNER_EMAILS` distinto), en `public/conoce/`.
## 16/12 · Enfoque «Gana dinero en redes, aunque empieces hoy»
- **Mensaje y público**: gente de 15 a 30 años que vende o crea en redes (o quiere empezar). Tres piezas: EMPIEZA (Ruta, misiones y racha), VENDE (pedidos, cobros, stock),
  CREA (contenido y redes). Frase: «Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso.»
- **Dónde cambia el texto**: login (titular + subtítulo + «¿Qué es BiBuru?» a `/conoce`), descripción de `layout.tsx` y `manifest.ts`, privacidad, intro y final de la bienvenida,
  acuerdo de la promesa según el punto de partida, vacíos de Pedidos/Negocios/Redes y promesas de las rutas «primera-venta» y «mil-seguidores».
  Cabeceras de Vender (`/negocios`) y Crear (`/redes`) solo con `features.simpleNav`: el dueño sigue viendo «Negocios» y «Redes» como siempre.
- **Pregunta nueva** tras el nombre: «¿Ya vendes, ya creas o empiezas de cero?» (`STARTS`: sell/create/both/zero). Se guarda en el jsonb `profiles.onboarding.start` (sin migración).
  - Preselecciona (`presetFor`/`applyStart`, nunca pisa lo tocado a mano): vendo → «Vendo productos» + «Estoy empezando»; creo → «Creo contenido»; las dos → ambos; de cero → etapa «Tengo una idea» y la pantalla de uso pregunta «¿Por dónde te gustaría empezar?». El tipo sale de `suggestKind`.
  - Ruta (`routeFor(…, start)`): de cero → la de empezar de su familia (primera venta / primer cliente / 1.000 seguidores); vendo → «numeros-claros» (contenido → 1.000 seguidores); creo → «mil-seguidores»; las dos → regla de siempre. `loadRuta` también lo lee.
  - Barra e Inicio (solo cuentas que no son del dueño, sin quitar nada): creo → «Crear» antes de «Vender»; de cero → «Ruta» tras Inicio. En Inicio, vendo sube pedidos y cobros bajo «Tu ruta»; creo, los de redes.

## 16/12 · Landings v2: capturas mejores, animación y conversión
- **Capturas**: datos de ejemplo deterministas y creíbles (pedidos por Instagram, WhatsApp, Vinted y Wallapop; solo 4 pedidos recientes por cobrar —por WhatsApp/Instagram, no
  por plataformas que cobran solas—; stock con «Pedir ya»; un mes de contenido con puntos por red; racha real porque cada pedido se apunta el día de la venta).
  Recortes centrados en lo que importa (no pantallas enteras con huecos) y tarjetas sueltas (racha, colchón, canales). Fuera las de escritorio: con la barra lateral quitada
  seguían llenas de huecos y en el móvil no se leían.
- **Presentación**: marco de móvil hecho con CSS (sin barra de estado ni ventanas falsas) y capturas que se solapan giradas para dar profundidad.
- **Animación con una idea por pantalla**: el hero de cada pieza es una mini interfaz HTML/CSS en bucle suave (no vídeo); /conoce rota Empieza · Vende · Crea.
  CSS propio de las landings en `landing.css` para no cargarlo en la app. Sin JS o con «reducir movimiento» se ve el estado final; los bucles se paran fuera de pantalla.
  En el móvil las apariciones son solo verticales (de lado algo asomaba por el borde).
- **Conversión**: microlínea bajo el CTA (comprobado: gratis en pruebas, el registro no pide datos de pago y es correo + contraseña), CTA fijo en el móvil tras el hero
  que no tapa nada (el pie deja hueco), bloques por beneficio con su prueba, FAQ de objeciones y cierre grande. Menores: los términos no ponen edad mínima, así que solo se
  dice eso y se recomienda hablarlo en casa (las plataformas tienen sus propias normas). Sin cifras, testimonios ni urgencia inventados; las demos dicen «Datos de ejemplo».
- **Imágenes para compartir**: `opengraph-image.jpg` por ruta (titular + capturas), generadas con `scripts/demo/og-images.mjs` sin levantar la app.

## 17/12 · Captación: /tiendas, calculadoras, importar pedidos, /centros y embudo
- **/tiendas** (tienda online / Shopify): solo funciones que existen hoy (importar el CSV de Shopify o cualquier CSV, beneficio real con comisiones por canal, stock, programar contenido).
  «Un enlace para tu bio» y «Conecta tu asistente de IA» dependen de otras ramas (link in bio, conector IA para todos): hasta que se unan, revisar esas dos tarjetas. No se dice que haya conexión automática con Shopify.
- **Calculadoras públicas** (`/calculadoras/*`): lógica pura sin Zod en `src/lib/calculators/` (con tests), estado en la URL (compartible, `history.replaceState`), OG propia.
  Colaboraciones: fórmula a la vista y orientativa. Base = 100 $ por cada 10.000 seguidores (Hootsuite, «Influencer rates», 2026) ajustada por interacción frente a un 3 % de referencia
  (factor 0,5–2), formato (historia 0,5 · post 1 · reel 1,3 · YouTube 2), ±25 % y mínimo 20 €; UGC por niveles y derechos de uso según Billo/Gigapay. Se toma $≈€ 1:1 (se dice en la página).
- **Importar pedidos**: el archivo se lee en el navegador; al servidor solo van pedidos ya interpretados (Zod, máx. 200 por llamada y 2.000 por archivo). Se reutiliza `orders.external_id`
  (índice único por espacio que ya existía, lo usaba PROFITY) con `imp:<negocio>:<nº normalizado>` en vez de añadir una columna: los duplicados los para la BD.
  Lo importado NO descuenta stock (es historial; sin `stock_effects`) y entra revisado de pago (`payment_reviewed`), con un cobro por lo que falte tras el trigger de «web».
  **Planes**: los importados no cuentan para `ordersPerMonth` (v1): contar solo `orders.external_id is null`.
- **/centros**: formulario «Pide información» → tabla `leads` (sin acceso desde la app: RLS sin políticas y solo `service_role` ejecuta `submit_lead`). Sin correo: se leen en Supabase.
  Antispam: campo trampa + mínimo 3 s + 3 por correo/día + 30 por hora en total. Sin precios: «el precio por alumno depende del centro». Sin CTA fijo (taparía el formulario).
- **Embudo propio** (sin cookies de terceros ni herramientas externas): id anónimo en `localStorage`, primer origen (UTM o referer), `navigator.sendBeacon` a `/api/funnel`;
  `funnel_track` (solo `service_role`) atribuye a la primera fuente de cada id, los eventos únicos (test, registro, primera acción) no se repiten, máx. 60/h por id y 3.000/min global.
  «Registro» lo apunta la acción de crear cuenta (no el endpoint); «primera acción» exige sesión y actividad real (`ruta_activity_days`). Panel `/embudo` solo para el dueño, en «Más».
  Todos los CTA de las landings llevan `utm_source=biburu&utm_medium=landing&utm_campaign=<página>&utm_content=<sitio>` (`signupHref`). Privacidad actualizada.
## 17/12 · Crear: colaboraciones, ideas y guiones, y de qué publicación vino cada venta
- **Colaboraciones con marcas** (`brand_deals` + entregables + cobros parciales). Lo **cobrado cuenta como ingreso** del negocio elegido: cada cobro crea/actualiza una fila de
  `incomes` (`external_id = 'collab:<id del cobro>'`, origen «Colaboración») desde un trigger. Así Estadísticas, Inicio, Revisión, Ahorro y el conector lo ven sin tocar
  ninguna `stats_*`, y sin colaboraciones las cifras son idénticas (test en `tests/creator-tools.test.ts`). Sin negocio elegido no suma (se avisa en el formulario).
  Lo pactado pero no cobrado nunca es ingreso; «Me deben las marcas» = pactado − cobrado de las entregadas y facturadas. Pasar a «Cobrada» apunta el cobro de lo que falte (con «Deshacer»).
- Cada entregable crea un **borrador** en `social_posts` (12:00 del día de entrega): llena el calendario y el colchón. Quitar el entregable borra el borrador solo si sigue
  en borrador y sin archivos.
- **Ideas y guiones** (`content_ideas`): gancho, desarrollo y llamada a la acción; «Pasar a borrador» crea la publicación con el guion como texto. 19 plantillas por familia
  de negocio (tienda, servicios, contenido + comunes), sin cifras inventadas. La captura global NO crea ideas: el tipo «idea» de la IA ya crea notas y cambiarlo tocaría el
  flujo del dueño; la captura rápida vive en Crear › Ideas.
- **Planes** (sin tocar `plans.ts`): `collabs` y `ideas` (Básico) y `attribution` (Pro) con `getEntitlements()` en el servidor. Gratis: 1 colaboración activa
  (`limits.activeCollabs`), 10 ideas visibles (las demás se guardan, no se borran) y plantillas bloqueadas. `src/components/billing/paywall.tsx` es un muro mínimo con la API
  acordada (`<Paywall feature=… />`) que enlaza a `/planes`; si la rama de pagos trae el suyo, gana el suyo.
- **Atribución**: campo «¿De qué publicación vino?» en el pedido (`orders.source_post_id`) y enlaces `/v/<código>` (públicos, sin sesión): `track_link_click` (security definer,
  única función nueva para `anon`) suma el clic y devuelve el destino; WhatsApp lleva el texto con «ref. CÓDIGO» para reconocerlo al apuntar el pedido. Solo se cuentan clics
  (ni IP ni navegador). «Esta publicación trajo N pedidos y X €» y «Lo que más vendió» salen de `post_attribution` (security invoker; pedidos no cancelados).
- **Racha**: `ruta_activity_days` cuenta también crear ideas, avanzarlas, programar/publicar y apuntar colaboraciones.
- **Navegación**: cuentas que no son del dueño ven Contenido · Ideas · Colaboraciones · Estadísticas · Calendario arriba en Crear; el dueño las ve solo dentro de `/redes` (su barra no cambia).

## 17/12 · Rama IA: conector para todas las cuentas de pago, «Pegar conversación» y textos con IA
- **Quién usa el conector**: el dueño (como siempre) y cualquier cuenta con `can("aiConnector")` (Max). Crear la clave lo comprueba `getEntitlements()`; en cada petición al
  conector, `connectorAccess` (`src/lib/mcp/access.ts`, caché de 60 s) mira dueño o plan. Sin plan, la clave sigue existiendo pero TODAS las herramientas responden
  «Tu plan no incluye el conector de IA… /planes» (`lockTools`), así la IA lo explica en vez de «desconectarse». Si falla la lectura del plan, se deja pasar sin cachear (no castigar por un fallo nuestro).
  `planForUser` es provisional (siempre «free»): la rama de facturación lo sustituye por la suscripción real (sin sesión, por `user_id`).
- **ChatGPT**: el modo desarrollador acepta cualquier herramienta MCP por «Streamable HTTP» sin autenticación (la clave va en la URL). Para la búsqueda y la investigación de
  ChatGPT (solo lectura) se añaden `search` y `fetch` con el formato que pide OpenAI (`{results:[{id,title,url}]}` y `{id,title,text,url,metadata}`), ids `tipo:uuid`, siempre del espacio de la clave.
- **Ajustes › «Conectar tu IA»** (pestañas Claude / ChatGPT / Otras, copiar, regenerar, probar, desconectar) sustituye a «Conectar Claude» solo para quien no es el dueño;
  el dueño conserva su pantalla. Sin plan: muro de pago. También en «Más».
- **Herramientas nuevas** (ninguna borra; «cancelar» = volver a borrador):
  - Ventas: `crear_pedido` (confirmar ANTES; precios del catálogo, stock con `apply_order_stock`, cobro si ya pagó), `marcar_cobrado`, `cambiar_estado_pedido`, `recordar_pago` (mensaje + enlace de WhatsApp), `ajustar_stock` (compare-and-set + movimiento).
  - Contenido: `programar_publicacion` (siempre BORRADOR con fecha: el vídeo se sube en la app), `mover_publicacion`, `cancelar_publicacion`, `ver_publicaciones`, `apuntar_idea`/`ver_ideas`.
  - Tareas: `posponer_tarea`. Ruta: `ver_ruta`, `marcar_paso_ruta`. Colaboraciones: `apuntar_colaboracion`/`ver_colaboraciones`.
  - Ideas y colaboraciones usan las tablas de CREAR-1 (`content_ideas`, `brand_deals`, `brand_deal_deliverables`, `brand_deal_payments`) en `src/lib/mcp/adapters.ts`: cada entregable crea su borrador en Contenido (como en la app) y `marcar_colaboracion_cobrada` apunta un cobro por lo que falte; los triggers lo suman, pasan a «cobrada» y crean el ingreso. El conector no aplica los límites de ideas ni de colaboraciones activas: solo lo usan el dueño y Max, que no tienen límite.
  - Las funciones de stock que usaban la sesión (`loadBase`, `loadStockLinkContext`) aceptan un `scope` opcional `{ supabase, workspaceId }` para que el conector (clave de servicio) use el mismo código.
  - `instructions`: regla fija de confirmar antes de crear pedidos, gastos o publicaciones. El límite de publicaciones programadas al mes del plan NO se aplica desde el conector (solo crea borradores).
- **«Pegar conversación»** en Nuevo pedido (`aiPasteOrder`): `runAi` con `feature = 'paste_order'` (modelo rápido, salida JSON con esquema), recorta el chat a 8.000 caracteres,
  empareja productos con el catálogo y diseños (`matchProduct`) y RELLENA el formulario sin guardar (banner «Revísalo y guarda»; si dice que ya pagó, solo lo avisa).
- **«Escribir con IA»** en una publicación (`aiScripts`): texto (al campo) o guion (a «Notas e ideas»), `feature = 'script'`. Nunca publica ni guarda solo.
- Migración `20261217000500_ai_paste_order.sql`: amplía el `check` de `ai_usage.feature` con `paste_order` y `script`. Si otra rama también lo amplía, la última migración debe incluir todos.

## 17/12 · Aprender (lecciones al estilo Duolingo) y tutorial con Buru
- **Aprender** (`/aprender`, solo cuentas que no son del dueño: `features.learn = !owner`, como Ruta; en «Más» y en la barra lateral y se puede poner en la barra inferior).
  Camino por unidades con nodos que zigzaguean y se abren en orden; cada lección son 8 ejercicios mezclados de 7 tipos (elige, verdadero/falso, ordena, empareja,
  completa, «¿qué harías?» y cálculo de margen o precio), cada uno con su explicación.
- **Contenido escrito a mano** en `src/lib/learn/content/*.ts` (TS puro, sin Zod): tronco común «Lo básico» (5 unidades × 4: precio y margen, cobrar, contenido que vende,
  clientes, organización y dinero personal) y un curso por familia del onboarding (Vender productos, Servicios y encargos, Crear contenido; 2 × 4 cada uno). 44 lecciones, 352 ejercicios.
  Números de ejemplo marcados como tal; nada legal, fiscal, de Hacienda ni DAC7. El curso recomendado sale del tipo del negocio principal (`recommendedCourse`).
  Ids de ejercicio = `<lección>-<n>`: no se reordenan (los guarda el repaso); se añade al final. Un test valida la estructura (ids, una respuesta correcta, 8–12 ejercicios, 7 tipos por curso…).
- **Sin corazones** (la consigna lo permitía; **cambiado el 17/12 a petición: con vidas**, ver «Aprender con vidas»): en un negocio que empieza, bloquear por fallar va contra aprender y exigía relojes de recarga. En su lugar, lo fallado vuelve
  al final de la lección hasta acertarlo (como Duolingo) y entra en el repaso espaciado (cajas 1, 3, 7, 14 y 30 días; «Repasar fallos»).
- **XP**: 10 por lección nueva, +5 sin fallos, 5 por repetirla, 1 por acierto en el repaso. **Liga semanal solo contra tu semana anterior** (no hay datos de otras personas y no se inventan).
- **Racha**: la de la Ruta. Los días con XP de Aprender (`learn_progress.days`) se suman en `loadStreak` (TS) en vez de tocar `ruta_activity_days`: menos SQL y sin chocar con otras ramas.
- **Plan**: función `learn` (Básico, ya en el contrato). Gratis: la primera lección de cada curso; el resto con corona y `<Paywall feature="learn" />` (mínimo en
  `src/components/billing/paywall.tsx`, con la API acordada). Prueba (`trialing`) y dueño: todo. El repaso es gratis (solo repasa lo que ya hiciste). Se comprueba en el servidor al guardar.
- **Tabla `learn_progress`** (migración `20261217000400`): por persona y espacio, RLS por `user_id` como `ruta_progress` (excepción deliberada a la regla del espacio: es progreso personal).
- **Tutorial con Buru** (`src/lib/tour/steps.ts`, puro con tests): 5–7 pasos según `onboarding.start` (vendo / creo / las dos / de cero) y el tipo (sin «Avisa de stock» si su tipo no lleva stock;
  «encargo» en servicios). Globos anclados a `data-tour="…"` reales con el fondo oscurecido y un hueco; navega entre pantallas; si el elemento no existe (p. ej. aún no hay deudas)
  señala el siguiente de la lista o sale centrado. Estado en `profiles.onboarding` (`tour_done`, `tour_step`, `tour_run`), sin migración. Diálogo modal con foco atrapado, Esc = saltar,
  quieto con reduced-motion. «Ver el tutorial otra vez» en Ajustes › Apariencia y menú. El dueño nunca lo ve (`getTour` y las acciones lo comprueban).

## 17/12 · Tablón de marcas (publicidad y UGC) y link in bio
- **Excepción deliberada a «por espacio»**: el tablón une cuentas que no comparten espacio. `brand_profiles`, `brand_offers`, `creator_profiles` y
  `brand_offer_applications` son por persona (`user_id`) con lectura cruzada mínima: una oferta abierta, sin caducar y de marca aprobada la ve cualquier sesión;
  una solicitud solo su creadora y la dueña de la oferta. Cada parte escribe solo lo suyo (permisos por columna: nadie puede tocar `status` de su marca ni de su solicitud).
  Lo que cruza de lado pasa por funciones `security definer` pequeñas: `marketplace_decide` (solo la dueña de la oferta, bloquea la oferta y respeta las plazas),
  `marketplace_withdraw`, `marketplace_offer_counts` y `marketplace_moderate_brand` (solo service_role; el dueño de la app desde `/ofertas/moderar`). Tests en `tests/marketplace.test.ts`.
- **Lo que ve la marca** es una foto (`profile` jsonb) tomada al solicitar: nombre, seguidores (de la cuenta conectada, marcados como tal, o declarados), zona, temas, tramo de edad
  y enlaces a su página pública. Nunca el correo ni datos del espacio de la creadora. La app la vuelve a leer con `parseApplicantProfile` (nunca se confía en el jsonb).
- **Requisitos** calculados con los datos propios (`checkRequirements`, puro): seguidores por red, país/ciudad, temas y edad mínima (≥ 16 siempre; sin edad indicada = no cumple).
- **Plan**: ver el tablón es gratis; solicitar es `marketplace` (Pro) y se comprueba en el servidor (`applyToOffer`). Publicar ofertas es gratis en v1: `brand_offers.listing_fee_cents`
  queda preparado y sin permiso para las usuarias. Aviso: como el plan aún no está en la BD, una cuenta gratis podría insertar una solicitud llamando a la API directamente; cuando
  exista la tabla de suscripciones, añadir la comprobación a la política de inserción (o mover el alta a una función).
- **Colaboraciones**: al aceptar se crea un `brand_deal` «aceptada» en el espacio de la creadora y «Trabaja conmigo» crea uno «propuesta» (`insertBrandDeal` en
  `src/lib/marketplace/deals-bridge.ts`, con la clave de servicio; sin negocio para no sumar en las cifras hasta que ella lo elija). Su id queda en `deal_ref` (no se duplica).
- **Avisos**: push a la creadora al aceptar o descartar (`market:<solicitud>:<estado>` en `notification_log`) y a la dueña de una página al recibir una propuesta.
- **Link in bio**: `/@usuario` se reescribe en `proxy.ts` a `/u/usuario` (una carpeta `@x` en el App Router es un slot de rutas paralelas). `bio_pages` (una por persona, nombre
  validado y reservado frente a las rutas de la app: lista idéntica en SQL `bio_slug_reserved` y TS `RESERVED_SLUGS`, con test que recorre `src/app`), `bio_links`,
  `bio_clicks` (por enlace y día de Madrid, sin datos de quien pulsa) y `bio_inquiries`. Lectura pública solo por `bio_public(slug)` (solo publicadas, sin ids de persona).
  La página está activa solo con `linkInBio` (Básico) de su dueña; si no, «Esta página no está activa». El editor funciona sin plan, con vista previa.
- **Clics sin redirección abierta**: `/api/bio/clic` solo redirige a la dirección guardada de ese enlace (o al WhatsApp del producto). **«Trabaja conmigo»**: honeypot, mínimo 3 s
  en la página, 5 por IP cada 10 min (memoria) y 5/h y 20/día por página en la BD (`bio_inquiry_submit`, solo service_role). Sin comisión.
- **Media kit** (`mediaKit`, Pro): `/@usuario/kit`, imprimible a PDF desde el navegador; cifras de `social_daily`/`social_media` de las cuentas elegidas, o lo declarado.
- **Navegación**: «Link in bio» y «Marcas» van en Crear (pestañas de `CreateTabs`) para las demás cuentas; al dueño solo le aparecen en «Más» (su barra no cambia).
  Entrada «Soy una marca» en Ajustes › Funciones › «Marcas y colaboraciones». Landing pública `/marcas`.

## 17/12 · Facturación: Stripe en la web, pruebas de Max, afiliados y anuncios
- **Stripe sin SDK** (fetch a la API REST, versión fijada `2024-06-20`; el webhook entiende también la forma de 2025). Menos dependencias y
  la firma del webhook se comprueba con `node:crypto` en tiempo constante. Pasos y variables en `docs/STRIPE.md`.
- **Sin claves, nada cambia ni falla**: «Muy pronto» en los botones y la tabla se ve. Los límites del plan Gratis SÍ se aplican aunque no haya
  claves (decisión a revisar por el usuario si prefiere no aplicarlos hasta poder cobrar).
- **Todo por persona, no por espacio** (excepción deliberada, como `user_ui_prefs`): `subscriptions`, `billing_state`, `affiliates`, `referrals`,
  `affiliate_commissions` con RLS de solo lectura por `user_id`. Escriben el webhook (clave de servicio) y funciones `security definer` que fijan
  ellas los valores (`billing_sync`, `affiliate_apply`, `referral_claim`): nadie puede darse días de prueba ni aprobarse como afiliado.
- **Prueba de quien empieza de cero**: la concede `billing_sync` (desde `onboarded_at`, 30 días fijos en SQL = `STARTER_TRIAL_MAX_DAYS`) y la
  termina el primer pedido con algo cobrado (o colaboración con `paid_at`, si existe esa tabla). Celebración con Buru una vez
  (`celebrated_at`). El mes de afiliado gana a la de cero y, si paga durante él, los días que queden pasan a `trial_period_days` de Stripe.
- **Fundador**: plazas contadas en `billing_counters` con `UPDATE … where used < cap` + candado por persona; se reserva al abrir el pago,
  se confirma con la suscripción y se libera con `checkout.session.expired`. Solo con pago anual (`FOUNDER.interval`).
- **Comisiones**: una fila por factura (`stripe_invoice_id` único), hacia abajo al céntimo, solo los 12 primeros meses desde el primer pago
  del referido (`commissionWindowOpen`); reembolso total = anulada, parcial = recalculada; una ya pagada no se toca. Pago a mano.
- **Límites en el servidor** (`limits-server.ts`): pedidos creados en el mes «de pared», negocios no archivados (sin «Gastos generales»),
  publicaciones programadas por el mes de su fecha; stock nuevo, reglas de comisión nuevas y CSV piden Básico. La copia completa de datos en
  JSON nunca se bloquea. Las acciones devuelven `{ ok:false, error, upgrade }` y la interfaz pinta `<Paywall>` (o un aviso con «Ver planes»).
- **Anuncios**: `house_ads` global, lectura de los vigentes para cualquiera con sesión; uno por pantalla (Inicio en la rejilla, Pedidos, Redes),
  nunca en formularios ni en la bienvenida. AdSense solo con `NEXT_PUBLIC_ADSENSE_CLIENT`, y la CSP solo abre Google entonces.
- Las landings dicen «Gratis mientras está en pruebas» (MICROLINE y FAQ): no se han tocado; cambiarlas cuando se active el cobro.
- Los pedidos importados (CSV/Shopify, `external_id = 'imp:…'`) no cuentan para el límite de pedidos al mes del plan Gratis: importar el histórico no debe gastar el cupo.
- `/precios` se regenera cada 5 min (ISR) y lee las plazas de Fundador con un cliente anónimo sin cookies; con cookies la página dejaría de ser estática y la regeneración fallaría.
- La celebración de la primera venta no sale si la persona ya tiene una suscripción (su «sigue desde X €» no aplica).
- (Sustituido el 17/12 por «Prelanzamiento», abajo.) **Sin claves de Stripe no se aplica ningún límite ni muro** (decisión del coordinador, pendiente de que la vea el usuario): no se puede pagar, así que
  nadie debe quedar bloqueado. Un solo interruptor, `billingLive()` (= hay `STRIPE_SECRET_KEY`); apagado, todas las cuentas son «Todo incluido»
  (Max sin anuncios). Tampoco salen los anuncios propios que no son de mejora: preferencia del coordinador y menos ruido mientras no hay planes.
  Apagada no se llama a `billing_sync`. La prueba de quien empieza de cero se mide desde la bienvenida (`onboarded_at` + 30 días): al encender,
  las cuentas con más de 30 días ya no tienen prueba y pasan a Gratis.
- Los límites de CREAR-1 (colaboraciones activas, ideas y atribución) usan el sistema común (`limitDenied`/`can`) y devuelven `upgrade`, así la interfaz
  enseña el muro o «Ver planes».
- El plan también se comprueba en la base de datos donde la app escribe directamente con la sesión (apuntarse a ofertas del tablón): la base de datos no
  ve las variables de entorno, así que `billing_settings` guarda si se cobra y quién es el dueño (lo copian el despliegue y el servidor). Sin Stripe, sin límites
  también ahí. La migración va con el prefijo `20261217001100` porque tiene que correr después de la del tablón (`…000300`).
- `/afiliados`, `/anuncios` y `/r` se reservan como nombres de usuario de link in bio (misma lista en TS y SQL).


## 17/12 · Aprender con vidas, contenido revisado en PDF y calculadoras revisadas

**Vidas, como Duolingo (a petición; sustituye a «sin corazones»).**
- 5 vidas. Cada fallo en una lección resta una (también los fallos repetidos al final). Con 0 no se empieza una lección y tampoco se guarda una terminada
  (`completeLesson` lo comprueba). El repaso no cuesta vidas; un repaso sin ningún fallo devuelve una («practicar para recuperar»). Si no toca repasar nada y faltan
  vidas, el repaso se convierte en práctica: 5 ejercicios de lecciones ya hechas (o de la primera de cada curso si aún no hay ninguna).
- Recarga: 1 cada 5 h desde `hearts_at`, conservando el tiempo sobrante. **Siempre con la hora del servidor**: la cuenta atrás se pinta desde los milisegundos que manda
  el servidor (no se mira el reloj del móvil) y al llegar a 0 la página vuelve a preguntar.
- Seguridad: la app no puede escribir `hearts` ni `hearts_at` (se quitó el `insert/update` de tabla y se dio por columnas). Solo `learn_hearts_step(ws, delta)` (security
  definer, ±1 o 0, `now()` de Postgres) las cambia. +1 desde el cliente equivale a hacer una práctica (que es gratis e ilimitada), así que no abre ninguna trampa nueva.
  Las respuestas viajan al navegador (ya era así), así que la corrección del servidor sirve para que la vida que se resta sea la correcta, no como antitrampas.
- Ilimitadas: planes de pago (`unlimitedHearts`, nueva función con mínimo Básico), la prueba de Max, el dueño (no ve Aprender) y **con la facturación apagada todo el mundo**
  (hoy en producción nadie ve vidas limitadas hasta que se ponga `STRIPE_SECRET_KEY`).

**Contenido de las lecciones.** `npx tsx scripts/demo/learn-pdf.mts <salida.pdf>` genera un PDF (y HTML y TXT) con todos los cursos, cada ejercicio, la respuesta marcada y la
explicación, para que el usuario lo revise. Revisado a mano: cuentas comprobadas con un script (cada cálculo sale en su explicación), sin Akerra ni euskera.
Cambios: una opción con «el IVA de tu móvil» (nada fiscal) → «tus seguidores»; «calcula tu precio por hora mínimo» sumaba los gastos después de dividir (al revés: se suman antes
y se divide entre las horas que se cobran); «la mayoría elige el del medio» → «mucha gente»; «casi todo el mundo decide en 1–3 s» → «mucha gente decide en los primeros
segundos»; «las plataformas enseñan» → «suelen enseñar» (no prometer).

**Calculadoras.**
- Colaboración: la red no cambiaba nada del cálculo y la interacción se medía contra un 3 % para todas. Socialinsider (benchmarks 2025–2026, interacción por seguidores,
  https://www.socialinsider.io/social-media-benchmarks) da en TikTok varias veces la de Instagram (≈3,7 % frente a ≈0,5 % en marcas), así que un TikTok normal salía ×1,3 y un
  Instagram normal ×0,5. Ahora la referencia es por red (nuestra, para cuentas de creadores: Instagram 2 %, TikTok 4 %, YouTube 2 %) y la página lo dice.
- Los rangos por tamaño y red siguen siendo los de Hootsuite (https://blog.hootsuite.com/influencer-pricing/, 16/03/2026; comprobados: coinciden) y ahora se pintan en
  dólares, no con «€». El ×2 de vídeo de YouTube cuadra con Hootsuite (YouTube cobra 2–3 veces Instagram a igual tamaño).
- Formatos por red: historias solo en Instagram, vídeo largo solo en YouTube (antes se podía pedir «historia» de YouTube).
- El extremo bajo del rango ya no baja del mínimo de 20 € (salía 15–25 € con un «mínimo» de 20 €). Seguidores negativos o no numéricos cuentan como 0; tope de 1.000 millones.
- «Supuestos: …» en una línea junto al resultado. Importes con separador de miles siempre (es-ES no agrupa 4 cifras por defecto).
- Precio de venta: sin costes ni beneficio pedido salía 0,01 €; ahora pide al menos uno. Beneficio por venta: sin cambios (fórmula y redondeo de la comisión correctos).

## Prueba con tarjeta, link in bio gratis y comisión del tablón (17/12)
Decisiones del dueño:
- **Prueba = 15 días con tarjeta**, solo al elegir Básico/Pro/Max en Checkout; Stripe cobra solo al acabar. El plan Gratis no pide tarjeta.
  Se quita la prueba automática de 30 días (sin tarjeta) para las cuentas nuevas: migración aditiva que reemplaza `billing_sync`; las que estaban en
  marcha se respetan hasta su fecha (no se borra nada). El mes de afiliado pasa a ser la misma prueba con tarjeta, de 30 días. Una prueba por
  persona, guardada en servidor (`paid_trial_used_at`; también cuenta haber tenido cualquier suscripción). Sin tarjeta al acabar, Stripe cancela.
- Transparencia (UE): el botón dice «Empezar 15 días gratis» y debajo «15 días gratis. Después X €/mes. Cancela cuando quieras antes del dd/mm/aaaa y no se te
  cobra nada» (/planes y /precios); Ajustes › Tu plan enseña la fecha e importe del primer cobro y «Cancelar o gestionar» (portal de Stripe). Aviso 2 días
  antes por push (idempotente, respeta horas de silencio) y banda en la app. `trial_will_end` solo refresca la fila (el aviso propio va a 2 días).
- Landings: con la facturación apagada siguen «Gratis mientras está en pruebas»/«Todo incluido»; con Stripe, «Plan Gratis sin tarjeta · planes de pago con 15 días gratis».
- **Link in bio en Gratis** con «Hecho con biburu» (enlace a /conoce). Los planes de pago la quitan y enseñan los clics (`bioPro`, desde Básico). El
  resumen del media kit dentro de la página sigue saliendo como antes; la página del media kit para compartir sigue siendo Pro.
- **Publicaciones con IA cuentan**: el conector solo crea borradores; programarlos (app, mover o reintentar desde la app, `mover_publicacion` del conector)
  pasa el mismo límite. `programar_publicacion` avisa si el mes está lleno.
- **Comisión del tablón: 10 % a la marca al aceptar**, mínimo 5 € (también en ofertas solo de producto: no hay importe del que sacar el 10 %). La creadora
  cobra directamente de la marca. Publicar ofertas sigue gratis (`listing_fee_cents` queda nulo). Hasta que el webhook confirma el pago la solicitud está
  «aceptada · falta el pago de la marca» y no se crea la colaboración ni se ve el contacto (link in bio y kit pasan a una tabla propia con RLS). Sin Stripe,
  como antes. El dueño no paga comisión. Pagos que llegan para una solicitud ya rechazada o por menos importe no aceptan nada: se devuelven a mano.
  Las plazas de una oferta cuentan también las que esperan pago.

## Prelanzamiento y lista de espera (17/12)
- A petición: «Prepararlo para vender sin conectar Stripe todavía, pero restringe todo». El interruptor deja de ser `STRIPE_SECRET_KEY`: tres modos
  (`prelaunch` por defecto, `live`, `off`) en `billing_settings`, que solo cambia el dueño en /lanzamiento. `migrate.mjs` y `syncBillingSettings` no los pisan.
- Se separa «se aplican los planes» (`plansEnforced`: prelanzamiento y lanzado) de «se puede cobrar» (`canCharge`: solo lanzado). Lanzado exige clave Y
  (fecha alcanzada o «Lanzar ahora»): poner la clave antes de la fecha no cobra a nadie.
- En prelanzamiento las vidas de Aprender son limitadas, el link in bio lleva «Hecho con biburu» y no hay AdSense (sí anuncios propios, para la cuenta atrás).
- Tablón de marcas en prelanzamiento: aceptar no cobra comisión (no se puede pagar y no queremos frenar a las primeras marcas); solicitar sí pide Pro.
- Lista de espera: cada invitación adelanta 5 puestos (en un empate va delante quien ha invitado, así son 5 exactos). Los 100 primeros puestos tienen el precio
  fundador en exclusiva las 72 h tras el lanzamiento; después, abierto mientras queden plazas (mismo cupo de 100 de `founder_claims`).
- Privacidad: la IP solo se guarda como huella sha-256 con sal (para el límite por IP); apuntarse con un correo ya apuntado no revela el puesto; el nº de
  apuntadas solo se enseña en público si es real y ≥ 50. No se manda correo (no hay proveedor): aviso push a las cuentas y CSV para escribir a mano.
- Landings con ISR de 5 min (antes dinámicas al leer la fase): guardar en /lanzamiento las regenera al momento.


## 17/12 · Correo automático, afiliados automáticos y fecha de lanzamiento
- A petición: «que se manden correos automáticos y lo de afiliados también automático; lanzar el día 10 de enero».
- **Fecha**: domingo 10/01/2027 a las 19:00 (Madrid). La pone una migración solo si `launch_at` está vacía y sin tocar el modo: lo que elija el dueño en
  /lanzamiento manda.
- **Proveedor: Resend por REST** (sin SDK, como Stripe). Gratis 100/día y 3.000/mes, suficiente para empezar. Interfaz común para cambiar a Brevo
  (300/día) sin tocar nada más. Sin clave no se envía nada y la app sigue igual: la fila queda «sin proveedor» para saber qué se habría mandado.
- **Una cola en la base de datos** (`email_log`, clave única) en vez de enviar directamente: la fila se reclama antes de enviar, así dos pasadas del cron
  o un reintento del webhook nunca mandan dos veces, y además da las cifras del panel. Idempotency-Key en Resend = id de la fila (doble seguro).
- **Tope diario compartido**: la cuenta atrás va por tandas dentro del tope y guarda una reserva (10) para avisos de cuenta (cobros, afiliados).
  Si la lista no cabe en un día, la cuenta atrás empieza antes (`campaignDays`) para que todos la reciban antes del lanzamiento. Prioridad por puesto.
- **Bajas**: enlace firmado (HMAC, sin base de datos) y página que pide confirmar (los antivirus del correo abren enlaces solos); el un clic de Gmail/Apple
  (RFC 8058) va por POST. La baja solo quita los de marketing: los de cobros o comisiones siguen porque son del dinero de la persona.
- Ningún correo completo de terceros en los registros: siempre enmascarado («an***@gm***.com»).
- **Afiliados sin aprobación**: el alta es al instante y el control pasa a ser después (pausar) y automático (antifraude). Pedir aprobación frenaba a quien
  quiere compartir el enlace el mismo día. Antifraude: misma cuenta, mismo correo normalizado, mismo cliente de Stripe o misma tarjeta (huella).
- **Garantía de 30 días** antes de que una comisión esté disponible: cubre devoluciones y la mayoría de contracargos. Reembolso o contracargo la anulan.
- **Pago por defecto = saldo en su propia suscripción de biburu**: no hay que pedir datos bancarios, no hay transferencias ni impuestos de por medio, y
  la mayoría de afiliados son usuarios. Si no paga plan, se acumula. **Connect Express opcional** (`STRIPE_CONNECT=1`) para quien quiera dinero: una
  transferencia al mes desde 20 € (las comisiones de Stripe hacen que pagos pequeños no compensen). Nada de pagos a mano: se quita «Marcar pagado».
- Solo se abona en fase «Lanzado»; en prelanzamiento se apunta la gente y cuentan los registros.

## Dominio propio (16/12)
- Dominio `biburu.app` (comprado en Vercel). Principal: `www.biburu.app`; `biburu.app` redirige con 308. `bi-buru.vercel.app` sigue funcionando.
- Direcciones de respaldo del código y guías apuntan a `https://www.biburu.app`. Las URIs de vuelta ya dadas de alta en Meta/TikTok/Stripe con el dominio antiguo siguen valiendo; al cambiarlas hay que hacerlo en cada panel.

## Estudio IA: imágenes y vídeos con créditos (17/12)
- A petición: «creación de vídeos e imágenes con IA con modelos muy potentes a precios baratos, ganar 1-2 € con cada recarga». Proveedor fal.ai
  (muchos modelos punteros con una sola clave y precio por uso publicado), por REST con su API de cola y sin SDK. Interfaz `StudioProvider`
  para añadir Replicate después.
- Sondeo en vez del webhook de fal.ai: no hace falta una ruta pública más ni verificar sus firmas; se consulta al abrir /estudio (`after()`), cada 4 s
  con la pantalla abierta y en el cron de Redes (cada 5 min). Sin cron nuevo (Vercel Hobby).
- Créditos y no euros: 1 crédito ≈ 0,01 € de coste del proveedor. Packs de 4,99 / 9,99 / 19,99 € → 265 / 653 / 1.425 créditos, con 1,14 / 1,33 / 1,72 € netos
  (tras IVA 21 % y Stripe 1,5 % + 0,25 €) y al menos 1,00 € aunque fal.ai suba un 5 %. Los créditos no caducan.
- Precios de fal.ai copiados de sus páginas públicas el 16/12/2026 (enlace en cada modelo, nota «Revisar»). Ideogram y Seedance 2 quedan desactivados:
  no hay precio por unidad confirmable. Tipo de cambio 0,95 € por $ editable.
- Reserva al empezar (`studio_reserve`, saldo `for update`, nunca negativo) y devolución automática si falla o el proveedor lo rechaza (una sola por generación).
- Seguridad: filtro del proveedor siempre encendido (sin opción para apagarlo), lista propia de palabras (sexual, menores, violencia, suplantación) que
  rechaza sin gastar, foto de referencia solo subida por la persona a su carpeta del bucket privado y con casilla de consentimiento guardada,
  12 generaciones/hora y 3 a la vez por persona. Resultados 30 días en bucket privado con URL firmada; «Generado con IA» al descargar y en el borrador.
- Regalo mensual (`STUDIO_MONTHLY_CREDITS`: Pro 30, Max 60) solo con suscripción pagada (no en prueba), una vez al mes.
- El dueño lo ve solo en «Más» (su barra no cambia); las demás cuentas, en Crear y en «Más». Panel del dueño en /estudio/admin.
