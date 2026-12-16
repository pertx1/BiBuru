@AGENTS.md

# BiBuru · decisiones de arquitectura y convenciones

Panel personal ("segundo cerebro") para llevar varios negocios y el día a día.
Prioridades: apuntar algo cuesta <5 s, nada se pierde, 0 € fijos al mes
(salvo la API de Gemini, tope 10 €/mes). Interfaz en español de España, euros,
fechas dd/mm/aaaa, semana desde lunes, zona `Europe/Madrid`.

## Pila
Next.js 16 (App Router, **`proxy.ts` en vez de `middleware.ts`**), React 19,
TypeScript estricto, Tailwind 4, Supabase (Postgres + Auth + RLS), Vercel Hobby.
Los componentes de `src/components/ui` son estilo shadcn/ui escritos a mano
(el registro de shadcn no es accesible desde el entorno de desarrollo): mismas
convenciones (cva + `cn`), se pueden sustituir por los oficiales sin cambiar la API.
Antes de usar una API de Next lee `node_modules/next/dist/docs/` (ver AGENTS.md).

## Estructura
- `src/app/(app)/…` secciones protegidas con barra lateral/inferior.
- `src/app/login`, `src/app/auth/confirm` acceso (código de 6 dígitos + enlace).
- `src/proxy.ts` refresca sesión y redirige a `/login` si no hay sesión o el
  correo no está en `ALLOWED_EMAILS`.
- `src/lib/supabase/{server,client}.ts` clientes; `database.types.ts` tipos.
- `supabase/migrations/*.sql` migraciones versionadas (única fuente de verdad del esquema). **Se aplican solas al desplegar en producción** (`scripts/migrate.mjs` en `npm run build`, con `POSTGRES_URL_NON_POOLING` de la integración Supabase–Vercel; registro en `biburu_meta.migrations`; también programa `configure_cron`). Nunca editar una migración ya aplicada: crear una nueva.
- `public/sw.js` service worker (estáticos + página offline; nunca cachea datos).

## Autenticación (decisiones)
- Enlace mágico **y** código de 6 dígitos en el mismo correo. En iOS la PWA instalada
  y Safari tienen almacenamiento separado: el enlace abre Safari, así que dentro de
  la PWA se entra con el código. El enlace usa `token_hash` + `verifyOtp` (sin PKCE)
  para funcionar aunque se abra en otro navegador que el que lo pidió.
- **Cuenta con contraseña (sin código del correo)**: pestañas Entrar / Crear cuenta / Con código (`src/app/login`). Requiere en Supabase «Allow new users to sign up» ON y «Confirm email» OFF. El registro está ABIERTO por defecto; el acceso lo decide `hasAccess` (`src/lib/allowed-emails.ts`): con `OPEN_SIGNUP=false` solo la lista `ALLOWED_EMAILS`. Sin verificación de correo, el primero que registra un correo se lo queda: crear primero la cuenta propia.
- Registro (modo lista) en tres capas: (1) Supabase con "Allow new users to sign up"
  desactivado (usuarios creados a mano), (2) `ALLOWED_EMAILS` en la acción de login,
  `/auth/confirm` y `proxy.ts`, (3) RLS. Lista vacía = no entra nadie.
- **Abrir el registro más adelante**: activar "Allow new users to sign up" en Supabase,
  poner `shouldCreateUser: true` en `requestLogin` y sustituir `ALLOWED_EMAILS` por
  una tabla de invitaciones (o ampliar la variable).

## Modelo multiusuario y espacios compartidos
- Cada usuario nuevo recibe, por el trigger `handle_new_user`, un `workspace`
  "Personal", una fila `workspace_members` (rol `owner`) y un `profile`.
- **Convención para TODA tabla de datos futura**: columnas `id uuid`, `user_id`
  (quien la crea), `workspace_id` (a quién pertenece), `created_at`, `updated_at`
  (trigger `set_updated_at`). Políticas RLS: `using (is_workspace_member(workspace_id))`
  para leer y escribir; `with check` además exige `user_id = auth.uid()` al insertar.
  Índice en `workspace_id`. Los inserts desde el cliente rellenan `workspace_id` con
  `profiles.default_workspace_id`.
- Hoy cada usuario solo es miembro de su espacio, así que ve solo lo suyo. **Para
  compartir**: crear un workspace nuevo y añadir miembros en `workspace_members`
  (la política `workspace_members_insert` ya lo permite a owner/admin). Ninguna tabla
  ni política cambia; solo hay que añadir UI (selector de espacio, invitaciones).
- Nunca usar `user_id = auth.uid()` en políticas de lectura de datos: rompería el
  compartir. `user_id` es autoría, `workspace_id` es pertenencia.
- Las funciones `is_workspace_member/admin` son `security definer` con
  `search_path = ''` y usan `(select auth.uid())` para evaluarse una vez por consulta.

## Negocios, dinero y estadísticas (Fase 2)
- Dinero en céntimos enteros (`src/lib/money.ts`); fechas contables como `date` ISO sin zona (`src/lib/dates.ts`),
  solo "hoy" depende de Europe/Madrid. Nunca `float` ni `Date` para importes/fechas contables.
- Agregados (totales, serie mensual, rankings) se calculan en Postgres con funciones `stats_*` `security invoker`
  (RLS aplica). Los totales de cada pedido los mantiene el trigger `refresh_order_totals`.
- Referencias entre tablas con FK compuesta `(id, workspace_id)`: un negocio de un workspace no se puede enlazar
  desde otro. Toda tabla nueva sigue la misma plantilla (ver migración 2) y su test en `tests/`.
- Borrados con "Deshacer": el cliente conserva una copia y la restaura con el mismo `id` (acciones de guardado
  aceptan `id` y hacen upsert). No hay borrado lógico.
- Tipos: `npm run db:types` regenera `database.types.ts` desde las migraciones (sin Docker).
- Server Actions en `src/app/(app)/negocios/actions.ts`; lecturas en `src/lib/data.ts`.

## Producción (Fase 2B)
- Tablas por negocio (`tshirt_stocks`, `dtf_designs`, `dtf_stocks`, `shirt_dtf_rules`, `design_dtf_rules`, `print_bag_checks`, `invoices`,
  `api_tokens`). La lógica pura vive en `src/lib/production/` (catálogo, stock, bolsa) con tests; el stock mostrado es siempre
  `base − demanda de pedidos pendientes`, nunca se guarda ya descontado.
- Helper SQL `apply_workspace_policies(tabla)`: aplica trigger `updated_at`, RLS y permisos estándar a una tabla nueva (usarlo en migraciones).
- Antola no usa la service role: `antola_snapshot(hash)` (security definer) es la única función ejecutable por `anon`.

## Tareas, calendario y objetivos (Fase 3)
- Fechas y horas «de pared»: `date` + `time` en la zona del perfil, sin convertir a UTC. El cron (Fase 5) las interpreta con `profiles.timezone`.
  Es lo que evita saltos al cambiar la hora y hace triviales las recurrencias.
- **Tareas como Antola** (migración `20261025000001_tasks_antola.sql`).
  - Prioridad 3/2/1 (alta/media/baja).
  - `repeat` (none/daily/weekdays/weekly/monthly) y `repeat_days` (0 = domingo).
  - `series_id` y `spawned_from_id` (único): completar crea la siguiente ocurrencia, y deshacer la borra si sigue pendiente.
  - `external_key` («origen:clave», única por espacio).
  - Subtareas en la tabla `subtasks` (máx. 50). `parent_id` ya no se usa.
- Lógica pura de tareas (con tests en `antola.test.ts`):
  - `src/lib/tasks/repeat.ts`: `stepRecurrence`, `nextOccurrence`, `currentOccurrence`. El día 31 pasa al último día de los meses cortos.
  - `timing.ts`: `computeTaskTiming` (hora local → `due_at`/`reminder_at`/`remind_at` en UTC; «antes» sin hora cuenta desde las 9:00).
  - `input.ts`: esquema Zod del formulario y `fieldsToRow`.
- Operaciones en `src/lib/tasks/service.ts`: completar, deshacer, `rollRecurring` (al abrir y cada hora en el cron), posponer y reprogramar. Las Server Actions están en `tareas/actions.ts`.
- La recurrencia jsonb (`recurrence.ts`) queda **solo para eventos** y para lo que entiende el alta rápida (`repeatFromQuick` la convierte).
- Pantallas:
  - `/tareas?f=hoy|semana|bandeja|sinfecha|hechas|<negocio>`. Los negocios hacen de proyectos; un negocio ajeno redirige a `/tareas`.
  - `/tareas/nueva` (admite `?negocio=&objetivo=&fecha=&volver=`).
  - `/tareas/[id]`: el detalle, que es adonde lleva la notificación.
- Valores de objetivos en punto fijo ×100 (euros = céntimos). Progreso automático calculado al leer; el histórico guarda un punto por día.

## Captura, notas y búsqueda (Fase 4)
- Una captura nunca depende de la red ni de la IA: `enqueue` (IndexedDB) → `captureItem` (idempotente por `client_id`) → bandeja. La IA (Fase 6)
  solo añade una propuesta (`inbox_items.proposal`); si falla, la captura sigue ahí.
- Búsqueda: columnas `fts` generadas (`to_tsvector('spanish', …)`) + GIN; `search_all(ws, q)` es `security invoker` y construye la consulta
  con prefijos (`prefix_tsquery`). Los vídeos se añaden en la Fase 7 ampliando esa función.
- Carpetas: sin ciclos (trigger); borrar una carpeta sube sus subcarpetas y deja las notas sin carpeta.
- Markdown: `react-markdown` sin HTML en bruto; imágenes e iframes desactivados.
- DnD nativo de HTML5: hay que poner `dropEffect = "move"` en `dragover` o Chromium cancela el soltado.

## Avisos (Fase 5)
- Planificación pura en `src/lib/notifications/planning.ts` sobre hora «de pared» local (sin convertir a UTC); el orquestador
  `cron.ts` consulta, **reclama** cada aviso en `notification_log` (único por usuario+clave) y solo entonces envía. Si ningún dispositivo lo
  recibe por un fallo temporal se libera la reclamación (reintento al minuto siguiente); 404/410 borran la suscripción.
- El cron usa la clave de servicio (`createAdminClient`, solo servidor) porque no hay sesión de usuario. `/api/cron/*` y `/api/antola/*`
  son públicos para el proxy de sesión pero exigen su propio secreto (comparación en tiempo constante).
- Tareas: cada una guarda su próximo aviso en `remind_at` (UTC). Lo calcula la app al guardar; si ya ha pasado, no se programa.
  - El cron (`planTaskPushes`) envía con la clave `task:<id>:<remind_at>` y la etiqueta `task:<id>`, y abre `/tareas/<id>`.
  - Después pone `remind_at = null` con compare-and-set. Con más de 2 h de retraso lo descarta.
  - Respeta `profiles.task_reminders_enabled` y las horas de silencio.
- Días sin avisos: `profiles.quiet_days` (0 = domingo, null = todos). Esos días no salen resumen, atrasadas ni redes (`isQuietDay`); los recordatorios con hora sí.
- Eventos: los recordatorios se calculan en cada pasada. `reminders` solo guarda los recordatorios sueltos.
- El service worker muestra SIEMPRE una notificación por cada push (obligatorio en iOS) y abre `/aviso/<tipo>/<id>`.

## Seguridad
- Secretos solo en servidor; en el cliente únicamente `NEXT_PUBLIC_*` (URL y clave
  publishable de Supabase).
- Toda entrada se valida con Zod. Respuesta de login idéntica exista o no el correo.
- Cabeceras de seguridad en `next.config.ts`.
- Tests de permisos: `npm run test:db` (Postgres real + stub de Supabase en
  `supabase/tests/`); deben ampliarse con cada tabla nueva.

## Convenciones de código
- Español en la interfaz y comentarios; identificadores de código en inglés.
- Dinero en céntimos enteros (Fase 2). Fechas en UTC en base de datos, mostrar en la
  zona del perfil.
- Campos: `Input`/`Select`/`Textarea` de `ui/` (clase `.field-control`, relleno blanco común); un `<select>` suelto nuevo, con esa clase.
- Zonas táctiles ≥ 44 px (`min-h-11`), inputs `text-base` en móvil (evita zoom de iOS),
  áreas seguras con `.pt-safe`/`.pb-safe`.
- Commits pequeños y descriptivos. CI: lint, typecheck, test, test:db, build.

## IA (Fase 6)
- Toda llamada al modelo pasa por `runAi` (`src/lib/ai/run.ts`); nunca usar el SDK directamente desde páginas o acciones.
- Presupuesto en micro-euros, tope mensual en `profiles.ai_monthly_budget_cents`; el gasto se calcula desde `ai_usage` (RPC `ai_spend`).
- Gasto y pedidos solo se crean tras confirmación humana; la autoaplicación se limita a task/note/idea/event con confianza ≥ 0,85.
- Pruebas con `fakeProvider`; `server-only` está aliasado a un stub en `vitest.config.mts`.
- Si cambian modelos o precios de Gemini: variables `GEMINI_MODEL_*` y precios editables en Ajustes (tabla `ai_prices`).

## Favoritos (Fase 7)
- `saved_videos` / `video_categories` siguen la convención por espacio. `integrations` es la excepción deliberada: credencial personal, RLS por `user_id`, sin insert desde el cliente y sin permiso de lectura del token (`refresh_token_enc`); solo el servidor (clave de servicio) lo lee y descifra.
- Los módulos de `src/lib/favorites/*` que usan servidor no se importan desde componentes de cliente (usar `labels.ts` para constantes compartidas).
- Cualquier fetch a dominios externos desde enlaces del usuario se limita a dominios conocidos (anti-SSRF).
- Análisis de vídeos: máx. `VIDEO_CONCURRENCY` (2) a la vez por espacio (reclamo + cola en `analyzeAndDrain`); más daban 429 en Gemini. Un 429 vuelve a la cola con la espera de Gemini sin gastar intento (`src/lib/ai/errors.ts`). Velocidad: `mediaResolution: low`, `thinking: "low"` (`src/lib/ai/thinking.ts`), menos fps en vídeos largos y la lista se refresca sola.
- TikTok (16/12, vuelve la descarga SOLO para el dueño, a petición; va contra las condiciones de TikTok): con `isOwner()` (o `isOwnerEmail` del usuario en el cron, `tiktokDownloadFor`) el análisis baja el vídeo (página pública con sus cookies → respaldo tikwm.com) con `fetchTiktokVideo` (`src/lib/favorites/tiktok-video.ts`: solo https a TikTok/sus CDN/tikwm también en cada redirección, máx. 50 MB, tiempos máximos) y la IA lo ve entero; `tiktok_fetch` = si se bajó. Si falla, o para las demás cuentas, vía oficial: título, autor y portada con el oEmbed, la IA analiza texto + portada y «Subir el vídeo». `TIKTOK_DOWNLOAD=off` lo apaga del todo (`TIKTOK_FETCH_FALLBACK=off` quita tikwm). El cron vuelve a analizar una vez los TikTok del dueño hechos solo con texto. Re-analizar respeta categoría y negocio ya puestos.
- Importar Favoritos/«Me gusta» de TikTok desde el archivo de «Descargar tus datos» (`tiktok-export.ts`, se lee en el navegador; `importTiktokExport` recibe solo números de vídeo; `added_via = 'tiktok_import'`). TikTok no tiene API para esto.
- Atajo de iPhone «Compartir → BiBuru»: `POST /api/compartir` (`{ clave, enlace }`, público en el proxy) con clave personal en `share_tokens` (solo hash, RLS por `user_id`); lógica en `src/lib/favorites/share.ts`.
- Listas por RSS (`youtube_feeds`, `src/lib/favorites/rss.ts`): alternativa sin Google Cloud. Solo se pide `https://www.youtube.com/feeds/videos.xml?playlist_id=<id validado>`; el feed trae ~15 vídeos y nada privado/oculto. Las revisa el cron de `/api/cron/videos` (las que llevan >1 h) y, de respaldo, abrir Favoritos (`after()`).

## Proyectos (categorías con subcategorías)
- Las categorías de Favoritos (`video_categories`) tienen `parent_id` (sin ciclos, trigger) y `description`, y sirven también para notas y tareas
  (`notes.category_id`, `tasks.category_id`, FK compuesta por espacio). El nombre es único por padre. Lógica pura del árbol en `src/lib/categories/tree.ts`
  (`buildTree`, `flatten`, `descendantIds`, `resolveProposed` para la IA de vídeos, que ve las rutas «IA › Claude»).
- `/proyectos` (árbol con recuentos) y `/proyectos/[id]` (descripción, subcategorías, tareas rápidas, notas y vídeos, incluidas las de sus subcategorías).
  Datos en `src/lib/projects/data.ts`; acciones en `proyectos/actions.ts`. Filtrar Favoritos por una categoría incluye sus subcategorías.
- Reordenar categorías sin volver a analizar (`src/lib/favorites/recategorize.ts`, `feature = 'recategorize'`): título + resumen de 40 vídeos por llamada al modelo rápido. `saved_videos.recategorized_at` (null = pendiente; se reclama la tanda antes de llamar, porque las precargas de la página lanzan varias pasadas a la vez) y `category_manual` (elegida a mano: no se toca). Corre al abrir Favoritos, en el cron de vídeos y con «Reordenar vídeos con IA».

## Inicio personalizable y navegación
- Barra lateral (`sidebarFor` en `src/lib/features.ts`; iconos en `nav-items.ts`) sin Revisión ni Objetivos (a petición): siguen en «Más», en la barra inferior si se eligen y en sus widgets.
- Catálogo de widgets en `src/lib/home/layout.ts` (metadatos puros: grupo, tamaños, ajustes, vista previa, por defecto) y componentes en
  `src/components/home/registry.tsx`. **Añadir un widget** = crear su componente (async, carga sus datos) + darlo de alta en `WIDGETS` y en el registro.
- Disposición y barra en `user_ui_prefs` (por usuario + espacio; RLS `user_id = auth.uid()`, como `push_subscriptions`: son preferencias personales).
  `null` = por defecto. Todo lo leído pasa por `normalizeLayout` / `normalizeTabs` (nunca confiar en el jsonb guardado).
- Gráficos mensuales (`finance-summary`, `sales-monthly`): el ajuste «6» = desde el principio, mínimo 6 meses (`resolveChartMonths` + `chartMonths`, primer día con pedidos/gastos/ingresos); muestran el total del periodo.
- Cada widget va envuelto en `WidgetBoundary` + `Suspense` (aislado). El periodo de Inicio va en la URL (`?periodo=&comparar=0`); `homeRange` da actual y anterior.
- Cifras de negocio de Inicio: siempre `stats_totals` / `stats_monthly` / `stats_daily` (las mismas que Estadísticas). Colores de gráficos en tokens
  `--chart-income` / `--chart-expense` / `--chart-profit` / `--good` / `--bad` (ver «Diseño»).
- Barra inferior: hasta 5 secciones + «Más» (fijo). El botón + de captura es opcional (`user_ui_prefs.show_capture_button`, apagado por
  defecto; con él caben 4). Sin él, las capturas pendientes de enviar se marcan en la primera pestaña.
- Arrastrar: `@dnd-kit` con asa (`touch-none`) para que funcione con el dedo en iOS; el DnD nativo de HTML5 no sirve en táctil.
- IA en Inicio: `src/lib/ai/home.ts` (función `brief` en `ai_usage`). Textos cacheados en `ai_home_notes` (único por usuario+espacio+tipo+día):
  el resumen se genera una vez al día al abrir Inicio; la sugerencia solo al pulsar y se reutiliza 3 h. Nunca generar en el render del servidor.
- Ajustes de widgets con elementos del usuario (objetivo, carpeta, categoría): `kind` "goal" | "folder" | "category", "" = automático;
  las listas se piden al abrir los ajustes (`loadWidgetOptions`), no en cada carga de Inicio.

## Noticias
- `src/lib/news/`: `feeds.ts` (RSS/Atom/YouTube/Google News/Mastodon + JSON público de Bluesky, og:image), `text.ts` (enlaces canónicos, clave de titular),
  `select.ts` (24 h, duplicados entre medios/redes, ya publicadas, «No me interesa», descartes por palabras, reparto por tema), `digest.ts` (esquema JSON,
  instrucciones, composición con nota ≥ 3 y máx. 10, sin IA = titulares por tema, aviso), `service.ts` (servidor: recogida, comprobación, generación, cron).
- Solo titular, entradilla, enlace, medio/autor e imagen (dirección original, carga diferida). Nunca artículos completos. Sin X, Instagram ni TikTok; sin scraping.
- Toda descarga de direcciones de usuario pasa por `src/lib/net/safe-fetch.ts` (solo IPs públicas, tiempo y tamaño máximos, redirecciones comprobadas).
  `SAFE_FETCH_ALLOW_LOCAL=1` solo existe para `scripts/e2e/news.mjs` y se ignora en Vercel.
- Idempotencia: `news_digests` único por usuario+espacio+día y se «reclama» (fila `pending`) antes de llamar a la IA; el aviso usa `notification_log`
  (`news:<día>`) desde `/api/cron/reminders`, así respeta horas de silencio. «Generar ahora»: `manual_runs` ≤ 2 (restricción en BD).
- Cron `biburu-news` cada 15 min (`/api/cron/news`): recoge 12 fuentes por pasada y genera desde 20 min antes de `profiles.news_time`.
  Respaldo: abrir Noticias genera con `after()` si ya tocaba. Una llamada a Gemini por día y usuario (`feature = 'news'`, cuenta en el presupuesto).
- Fuentes precargadas se crean «sin comprobar»; la primera recogida las marca `ok` o `down`. Las nuevas se comprueban antes de guardarse.

## Pedidos: cobros y deuda
- `order_payments` (por espacio) + `orders.paid_cents` (trigger `refresh_order_paid`) + `orders.due_cents` (columna generada: total − cobrado; 0 si
  `payment_reviewed = false` o cancelado). Pedidos anteriores a los cobros = «Sin revisar» (no son deuda) hasta `reviewOldOrders`.
- Lógica pura en `src/lib/orders/payments.ts` (estado de pago, «Quién me debe», antigüedad, filtros de la URL); lecturas en `src/lib/orders/data.ts`.
- Filtros en la URL (`q, estado, pago, fecha, desde, hasta, cliente, producto, canal`); el último se recuerda en `localStorage`. Detalle con `?abrir=`, nuevo destacado con `?nuevo=`.
- `Sheet variant="panel"`: pantalla completa en móvil y panel lateral en escritorio (formularios largos).

## Stock
- Reutiliza `tshirt_stocks`/`dtf_stocks` (Producción, con `min_quantity`) y añade `stock_items` (genéricos, vínculo opcional con pedidos por producto o nombre)
  y `stock_movements`. Claves de artículo: `tshirt|modelo|talla`, `dtf|diseño|variante`, `item|<id>`.
- Hay que pedir cuando disponible (`tienes − reservado`) ≤ 0 o < mínimo (como «Pedir ya» y BATU); reservan los pedidos `sin_hacer` y `sin_llegar`.
  Lógica pura en `src/lib/stock/shortage.ts` (`planTasks` = `applyItems` de BATU).
- `syncStockTasks(businessId)`: tarea «Pedir …» para hoy y prioridad alta por artículo (`tasks.stock_key`); una tachada que sigue faltando no se repite;
  con stock se suelta la clave (y la pendiente se completa sola). Se llama tras tocar pedidos o stock y al abrir Stock, Producción y Tareas
  (`syncAllStockTasks`). Nunca lanza.
- Pedidos de la web (canal con la palabra «web») salen pagados solos: triggers → `sync_web_payment` (cobro `auto_web` por lo que falte; `orders.auto_paid_off` si se marca «No pagado» a mano).
- Pago: `markOrderUnpaid` / `restorePayments` (selector de estado de pago en la lista, con «Deshacer»).
- Edición masiva en la lista («Seleccionar» → casillas + barra): `setOrdersStatus` (devuelve el estado previo; «Deshacer» con `restoreOrdersStatus`) y `markOrdersPaid`. Máx. 500; el stock lo ajustan los triggers.

## Gastos generales y gastos repartidos
- `expense_splits` (por espacio, `percent_bp` 1–10000 = 0,01–100 %, FK compuestas al gasto y al negocio) + `businesses.is_general` (negocio «Gastos generales»,
  creado por la migración `20261130000001` en cada espacio con negocios). Un gasto se apunta UNA vez (en su negocio); con reparto cuenta en cada negocio su parte.
- Cifras: `expense_shares(ws, desde, hasta)` (resto mayor: cada parte hacia abajo y los céntimos sobrantes, de uno en uno, a las de mayor decimal —90 € entre 3 = 30+30+30—, migración `20261201000001`; porcentajes normalizados) y TODAS las `stats_*` la usan.
  Misma regla en TS: `src/lib/expenses/split.ts` (`splitShares`, `shareFor`, `equalSplit`, `parsePercent`, `splitError`), con tests.
- Lista de Gastos y CSV de un negocio: `business_expenses(ws, biz)` (los suyos + los repartidos con parte), mostrando su parte. `getExpense` no filtra por negocio
  y el formulario conserva el negocio de origen. `saveExpense(payload, splits)`: undefined = no tocar, null/[] = quitar, si no debe sumar 100 %.
- Los recurrentes generados copian el reparto (trigger `copy_expense_splits`). Un gasto nuevo en «Gastos generales» sale repartido a partes iguales.

## Correo de Outlook (quitado)
- El correo de Outlook se quitó entero (a petición): sin página, ajustes, widgets, avisos, pestaña «Mensajes» del negocio ni tarea programada
  (`configure_cron` ya no la crea y la migración `…000007` la quita). `/correo` y `/negocios/[id]/mensajes` redirigen. Las tablas `mail_*` siguen
  en la BD (migraciones solo aditivas) sin uso.

## Redes (Instagram y TikTok)
- Tablas comunes: `social_accounts` (tokens cifrados, ilegibles desde la app; visibles para el espacio), `social_daily` (foto diaria), `social_media`,
  `social_posts` + `social_post_targets` (una fila por red; `mode` direct/draft/assisted) + `social_post_files` (bucket privado `social-media`, carpeta del espacio).
- `src/lib/social/instagram.ts` (graph.instagram.com, contenedor → estado → publicar) y `tiktok.ts` (Login Kit, Display API, Content Posting con subida de
  archivo en un trozo). `service.ts` es el cron común (`/api/cron/social`, cada 5 min); TikTok se registra con `registerSocialHooks` desde `tiktok-service.ts`
  (impórtalo donde haga falta TikTok). Cada cuenta/destino va en su try/catch: un fallo no para a los demás.
- Instagram tiene dos variantes según la app de Meta: inicio de sesión de Instagram (por defecto, graph.instagram.com) o con Facebook (`INSTAGRAM_LOGIN=facebook`, graph.facebook.com, token de la página vinculada que no caduca, `INSTAGRAM_FB_CONFIG_ID` opcional). Todo en `instagram.ts` con `igMode()`.
- TikTok sin auditoría = privado: por defecto no se pide `video.publish`; modo con `tiktokModeFor` (directa solo con `TIKTOK_DIRECT_POST_AUDITED=1`).
- Las publicaciones salen en el Calendario (`postsToItems`) y se arrastran con `@dnd-kit` (asa `touch-none`, pulsación larga en táctil).
- Publicar (v2, migración `20261109000002`): `processPost` reclama cada destino con `claim_social_target` (UPDATE atómico + `locked_until`) antes de cada paso: nunca dos envíos.
  Reintentos 5/15/45 min (`RETRY_MINUTES`); errores de las APIs en español (`src/lib/social/errors.ts`). Instagram mira `content_publishing_limit` antes del contenedor (sin cupo = +1 h sin gastar intento).
  Archivos borrados en cuanto todo sale bien (`filesNoLongerNeeded`; la asistida los conserva). Texto por red: `social_posts.caption_instagram/caption_tiktok` → `captionFor`.
  «Publicar ahora» = `savePost({ now: true })` + `after()` con `publishPostNow`. TikTok borrador no admite texto: «Copiar texto para TikTok» + aviso push al quedar en la bandeja.
- Comprobaciones antes de subir en el navegador (`src/lib/social/validate.ts`: formato, 50 MB, 3 s–15 min, 9:16, texto ≤ 2.200, 30 hashtags); PNG → JPEG en el móvil.
- e2e real: `scripts/e2e/fake-social.mjs` (Instagram/TikTok falsos, `SOCIAL_API_TEST_BASE` → `socialFetch`, ignorado en Vercel) + storage en memoria en `mock-supabase.mjs` + `social-publish.mjs`. Guía: `docs/REDES-GUIA.md`.

## Diseño (tema Cristal, marca Buru, 14/12; ver `DESIGN.md`)
- Cristal líquido azul. Tokens en `globals.css`: claro «Cristal claro» (fondo azul hielo `--color-paper` + luces fijas `--color-glow-1..4` y `--color-wash-*` en `body`), oscuro «Noche» (`--dk-*` conectados en `.dark`).
  - Tarjetas (`rounded-xl+ border-border bg-surface`): blanco translúcido (`--glass-fill`) + reflejo `--glass-sheen` + desenfoque 28 px + filo de luz (`--glass-hi`/`--glass-lo` en `--card-shadow`). Reglas globales: ninguna pantalla cambia de clases.
  - Azul BiBuru #1951FC como RELLENO de lo principal con texto blanco: `.key-primary` (degradado cielo → BiBuru con brillo); los chips `bg-accent border-accent` lo reciben solos. Como texto, `--accent-text`. Verde = va bien, rojo = error/pérdida.
  - Botones, chips y enlaces-botón en cápsula (999 px); campos 12 px; tarjetas 20 px; barra lateral y barra inferior = `.glass` flotante.
  - En el claro TODO es cristal (reglas `html:not(.dark)`: surface-2, fill, selectores, `.cal-chip`, hojas `dialog`); Noche aparte.
  - `prefers-reduced-transparency` y `prefers-contrast` quitan el cristal.
- Redes (16/12, packs 20 y 21, «menos saturado»): Contenido = calendario del mes con puntos por red (052, protagonista; su lista del día hace de cola de hoy 062: estado, vistas, error y «Reintentar ya») + colchón + tablero Borrador › Programada › Publicada (055) + ideas de Favoritos (059, sin bocadillo).
  Estadísticas = cifra de seguidores (063) + mosaico «Lo que mejor funcionó» con detalle (068/065) + «¿Cuándo publicar?» (057: 3 mejores huecos; mapa y días de la semana plegados) + «Más detalles» (día a día 070 y gráficos). Sin resumen semanal (061) ni reloj (058): repetían cifras.
  Todo sale de `social_media`/`social_daily`/`social_posts` (lógica pura en `src/lib/social/insights.ts`); sin aprobación, retención, audiencia ni IA de textos (no existen). `/calendario` en móvil: día elegido `.cal-pick` y su lista debajo.
- Pedidos y dinero (16/12, pedidos-v2 + pantallas-a 036/041–043): colores de estado SOLO de Pedidos en `src/components/orders/tone.ts` (`ORDER_TONE`, nunca texto: `toneText`), anillo común `orders/ring.tsx`,
  lista por días con raya de estado, menú de pago fijo (`data-pay`), deslizar = Cobrar / Enviado (`SwipeRow`). «¿Dónde ganas más?» = `getChannelStats` (`channelBreakdown`: ventas − coste − comisión, sin gastos generales).
  Animaciones `ped-*` al final de `globals.css` (furgoneta al enviar, moneda al cobrar, reparto que se divide; solo transform/opacity).
  Menos saturado (16/12): arriba solo «N pedidos por X €» + casillas de estado (sin barra ni nº repetido en «Todos») y «Me deben» en UNA fila (el anillo solo en «Quién me debe»);
  el detalle sin anillo (Cobrado/Pendiente en una fila) ni total repetido en la barra de guardar; Estadísticas = cifras + un gráfico + canales, el año anterior plegado;
  Stock = «Pedir ya» (3) + matrices, botones de catálogo/artículo/recalcular abajo, mínimo e historial del ajuste plegados. Una sola entrada animada por pantalla (lista de pedidos: filas).
- Letra Funnel Display (títulos, cifras grandes) y Funnel Sans (cuerpo), autoalojadas; `.num` en Red Hat Mono. Marca en minúscula «biburu» con Buru (`public/brand/buru*.webp`, iconos en `public/icons`).
- Iconos Lucide de 1,75 px. Gráficos: ingresos tinta + área suave, gastos `--color-contour` discontinua, beneficio azul.
- Claro/oscuro según el sistema (`defaultTheme="system"`). Un color nuevo para texto debe pasar 4,5:1 en claro y en oscuro.
  - En Noche se mide sobre el color COMPUESTO de la tarjeta más azul (fondo + desenfoque + `--glass-saturate` + cristal oscuro `--dk-glass-fill`), no sobre el token suelto.
- Inicio (16/12, pack 15): «Buru saluda» (`components/home/greeting.tsx`, lógica pura en `lib/home/greeting.ts`) + rejilla tipo iOS/bento (`WidgetCard` 22 px, `BigNum`);
  Resumen financiero = anillo del mes hacia un objetivo de beneficio (o el mes pasado) con la previsión dentro; si el gráfico va «desde el principio», los totales solo salen en él (no en las tarjetas). Ahorro = tres tarjetas finas (no la cartera 012); Redes = fichas de creadora.
  En Inicio solo rueda la cifra del anillo (`Odometer`); `BigNum` y las demás cifras van quietas, y «Empieza por aquí» no entra en cascada (sí la rejilla, una vez por sesión). Barra inferior solo iconos con cápsula que viaja (`bottom-nav.tsx`), «Más» en rejilla, Navegación con vista previa e interruptores.
- **Animaciones comunes** (solo transform/opacity; estado final por defecto; reduced-motion las apaga): `<Buru mood="breathe|surprise|think|sleep|offline">` y `<Thinking />` (`components/brand/buru.tsx`),
  `<Odometer value="1.486 €" />` (cifra de rodillo, vale en servidor), `<ProgressRing pct label>`, `<SaveButton>` (Buru salta mientras guarda; `useFormStatus` o `pending`), `<Switch>`;
  clases `.press` (pulsar hunde; ya en `Button`), `.anim-rise` (cascada con `--i`), `.anim-grow-x/.anim-grow-y` (barras), `.anim-sprout`, `.anim-pop` (insignias), `.anim-ring`. Ver bloque «Animaciones comunes» en `globals.css`.
- Stock/Ahorro/Ajustes (16/12): matriz de tallas con `.stk-cell` (`stk-out`/`stk-low`, colores en el bloque «stock, ahorro y ajustes» al final de `globals.css`) y ajuste rápido `QuickAdjust`;
  Ahorro con cifra grande, detalle con anillo (`.sav-ring-*`), «conseguida» con Buru y confeti (`.sav-confetti`) y cierre de mes por negocio (`monthSuggestion().byBusiness`;
  la cifra a apartar solo en el botón); Ajustes arriba = perfil en una fila + los cinco bloques con su resumen (el índice) + tus negocios (`settings/overview.tsx`;
  sin cifras de constancia, accesos ni atajos `#…`: cada dato sale una vez) y franja de silencio `QuietRange` + `Toggle` (`settings/quiet-range.tsx`).
- Estados vacíos y avisos (pantallas-b/096–100): SIEMPRE `EmptyState` de `src/components/empty/empty-state.tsx` (Buru con ánimo, título con `highlight` en azul,
  acción principal/secundaria; `EmptyLinks` = «Cómo arreglarlo», `EmptyChecks` = «Mientras tanto»). Nada de recuadros punteados nuevos.
- Tareas: `TaskSwipeRow` (014/016/018), «Día cerrado» (`DayDone`, 025: Buru + una frase con las cifras, sin insignia ni fila de cifras) y borrar con «Deshacer» diferido (`tasks/pending-delete.ts`, sin tocar acciones).
  Notas sin barra «Buscar en N notas» (buscar ya está en cabecera y barra lateral); un vacío no repite un botón que ya está a la vista.
  Captura a pantalla completa con dictado de Noche (`useVoiceRecorder`); búsqueda agrupada con `mark.hit`. CSS en el bloque «Tareas, notas…» al final de `globals.css`.
- Landings públicas: ver «Landings (enfoque redes)».

## Móvil
- `npm run test:mobile` (con la app local levantada, ver `scripts/e2e/README.md`) falla si alguna pantalla tiene scroll horizontal; informa de zonas < 44 px y letra < 16 px.
- Zonas de 44 px solo en móvil (`min-h-11 md:min-h-…`). Gestos: `SwipeRow` (tareas) y `PullToRefresh` (layout).
- Los avisos (`ToastProvider`) se muestran como `popover` para quedar encima de los `<dialog>` abiertos y, con una hoja modal abierta, se pintan DENTRO de ella (portal): fuera, el modal los deja inertes y «Deshacer» no se puede pulsar.

## Sincronización de redes (sin mensajes)
- Los mensajes y comentarios de Instagram y TikTok se quitaron (a petición). Las tablas `social_threads`/`social_messages`/`social_saved_replies`
  siguen en la BD (migraciones solo aditivas) pero la app no las lee ni escribe; no hay webhook de Meta ni permisos de mensajes.
- `src/lib/sync/service.ts`: seguidores y publicaciones cada hora (desde el cron de Redes), `refreshIfStale` (al abrir, >15 min) y «Actualizar todo»;
  si una red limita, `rate_limited_until` = +1 h. Pantalla común `RedesView` (Contenido y Estadísticas) para `/redes` y `/negocios/[id]/redes`.
  Ajuste: `profiles.social_alerts_enabled`.

## Pedidos que descuentan stock
- Prenda fija por diseño (`dtf_designs.garment_model`): un modelo («Sudadera negra») manda sobre el color del pedido; la familia «Sudadera» = la sudadera del color del pedido (gris/negra/blanca; sin color, la negra) con `designGarment`. Akerra: Eguzkilore = «Sudadera» (migración `20261109000001`); también al elegir el DTF a mano (`resolveLineStock` añade la prenda de esa talla).
- Camiseta / sudadera / otro en cada línea (`order_items.garment`, migración `20261124000001`): obligatorio en negocios con prendas (formulario y `saveOrder`);
  `chosenGarment` decide el modelo (lo marcado manda; la prenda fija del diseño solo si es del mismo tipo; «otro» = sin prenda; null = pedidos antiguos, se deduce como antes).
  Elige también la versión del diseño («Gatazka Camiseta/Sudadera») y, con el DTF elegido a mano, añade la prenda marcada. Al editar pedidos antiguos se propone lo deducido (`guessGarment`).
  La comprobación del formulario va en `onSubmit` (con `action`, React vacía los campos aunque no se guarde).
- `order_items.stock_key` (artículo elegido) y `stock_effects` ([{key,label,qty}], null = sin vincular). Lógica pura en `src/lib/stock/link.ts` (`resolveLineStock`, mismo código en formulario y servidor).
- `apply_order_stock(order, clear)` (security invoker, `for update`): aplica la diferencia entre lo que debe descontar y sus movimientos (`stock_movements.order_id`, `source`). Triggers: cambio de estado y borrado.
  `saveOrder` y la IA la llaman tras guardar. Nunca restar «a mano» en el código: siempre esta función.
- Lo vinculado ya está restado: `pendingLines`/`getStockOverview`/`antola_snapshot` solo cuentan líneas con `stock_effects is null`. «Recalcular desde pedidos»: `recalcPreview`/`applyRecalc`.

## Negocios: pestañas y Resumen
- Pestañas en `business-tabs.tsx`; Producción, Ingresos, Tareas y Objetivos son redirecciones. Bolsa/Facturas/Reglas en `/negocios/[id]/{bolsa,facturas,reglas}` con `ProductionGate`.
- Resumen = `HomeGrid` con `businessId` (solo `BUSINESS_WIDGETS`, negocio fijo con `withBusiness`), disposición en `user_ui_prefs.business_widgets[bizId]`. `renderWidgetNodes` sirve a Inicio y Resumen.
  Títulos de widget con « · Negocio» siempre con `bizLabel(biz, ctx)` (en el Resumen, `ctx.fixedBusiness`, no se repite).

## Revisión
- `src/lib/review/period.ts` (pura: periodos, `isDue`), `build.ts` (cifras con cualquier cliente: filtrar SIEMPRE por espacio/persona), `service.ts` (actual, histórico, IA, `runReviewCron` desde `/api/cron/reminders`).
- Tabla `reviews` (única por espacio+persona+tipo+inicio). Ajustes en `profiles.review_*`. Widget `review-today`; `SEED_WIDGETS` añade widgets fijos una vez.

## Widgets de iPhone
- Con Scriptable (iOS no permite widgets de una PWA): `src/lib/widget/` (código generado, datos, simulador para tests), `GET /api/widget` con clave en `widget_tokens` (solo hash). Ajustes → «Widgets de iPhone».

## Páginas públicas
- Dominio: `www.biburu.app` (principal; `biburu.app` → 308 a www; `bi-buru.vercel.app` sigue vivo). Respaldo de origen en código = `https://www.biburu.app`.
- `/privacidad` y `/terminos` (las piden Meta y TikTok); están en `PUBLIC_PATHS` del proxy.

## Conector de Claude (MCP)
- `POST /api/mcp/<clave>` (claude.ai → Conectores → personalizado; vale en web, móvil y escritorio) o `POST /api/mcp` con `Authorization: Bearer` (Claude Code).
  JSON-RPC «Streamable HTTP» sin estado ni SDK (`src/lib/mcp/protocol.ts`, puro con tests); GET/DELETE → 405. `/api/mcp` y `/.well-known` son públicos en el proxy.
- Clave personal en `mcp_tokens` (solo hash, RLS por `user_id`, una por persona+espacio), Ajustes → «Conectar Claude». Las herramientas (`src/lib/mcp/tools.ts`)
  usan la clave de servicio: **toda consulta filtra por el espacio de la clave**. Ninguna borra datos (como mucho completa una tarea). Los pedidos solo se leen;
  los gastos se apuntan con `apuntar_gasto` (`src/lib/mcp/expense-tools.ts`: importe en texto o número, negocio o reparto —sin negocio va a «Gastos generales»—, categoría que se crea si falta, repetir); Claude debe confirmar antes.
- `apuntar_pendiente`: lo que se queda a medias en Claude/Claude Code va como tarea sin fecha al proyecto fijado «Pendiente de Claude» (o al indicado);
  mismo título abierto = se actualiza. Las `instructions` de `initialize` le piden a Claude usarla; en Ajustes hay texto para preferencias / `~/.claude/CLAUDE.md`.
- «Verlo todo» (solo lectura, `src/lib/mcp/read-tools.ts`, `MCP_READ_TOOLS` se suman en `http.ts`): negocios, `resumen_negocio` (stats_* con periodo y comparación), mes a mes,
  pedidos (filtros, `ver_pedido`, `quien_me_debe`), gastos, stock (a 0 o bajo mínimo = PEDIR), calendario (eventos + tareas + publicaciones), objetivos (progreso en vivo),
  redes, vídeos, notas, noticias y revisiones. Periodos con `periodRange`/`previousRange` (puros, en `format.ts`). Siguen sin crear ni cambiar pedidos ni gastos.
- Estabilidad: solo una clave que NO existe da 401 (Claude lo toma como desconexión). Fallo de la base de datos al comprobarla = 1 reintento y, si sigue,
  se responde igual (`initialize`/`tools/list` sin base de datos) y las herramientas devuelven «no responde, reintenta» (`ctx` null). Nunca HTML de error: siempre JSON-RPC.
  La zona horaria se recuerda 10 min; el último uso se apunta con `after()`.
- Región: `vercel.json` → `regions: ["cdg1"]` (París), la misma que el Supabase de la integración (`store … metadata.region`). Antes iad1: cada consulta cruzaba el Atlántico.
- Proyectos por ruta («IA › Claude»): `ensureCategory` crea lo que falte. Añadir una herramienta = `tool({...})` con esquema Zod en `MCP_TOOLS`.
- Categorías vacías: `deleteEmptyCategories` (sin fijar, sin descripción, >24 h, sin vídeos/notas/tareas/hijas) tras reordenar y con «Borrar vacías».

## Ahorro (personal)
- Dinero PERSONAL aparte de los negocios: `personal_finance` (solo el ajuste del aviso mensual; `opening_cents` ya no se usa), `personal_movements` (income/expense personales que no vienen de los negocios;
  `owner_pay` antiguos se muestran pero no suman), `savings_jars` (huchas: meta opcional, fecha, estado active/paused/achieved/archived) y `savings_moves` (+ apartar / − sacar).
  RLS por `user_id` (como `user_ui_prefs`): ni alguien del mismo espacio lo ve. Ninguna `stats_*`, objetivo ni revisión lo lee; apartar nunca es gasto de un negocio.
- **Disponible = beneficio neto de todos los negocios desde el principio (`stats_totals`, solo lectura) + ingresos personales − gastos personales − ahorrado** (a petición: «el beneficio neto menos lo ahorrado»).
  Sin saldo inicial. Lógica pura en `src/lib/savings/calc.ts` (`savingsTotals`, con tests); servidor en `service.ts` (`loadSavings`).
- Apartar no puede pasar de lo disponible ni sacar más de lo que hay; al llegar al objetivo = «conseguida» 🎉; «Comprado» = gasto personal por lo apartado + archivar.
- Widget `savings` (grupo «ahorro», solo tamaño «l»; a petición, tres tarjetas finas como las del Resumen financiero: Disponible, Ahorro y la hucha más próxima con su barra en el borde; en móvil el €/mes se oculta para que quepa; sembrado tras el Resumen financiero) y sección `/ahorro` (barra lateral y «Más»). `?apartar=<céntimos>` abre «Apartar».
- Aviso el último día del mes a las 19:30 (`planSavingsPush`, ventana hasta las 22:00, clave `savings:<AAAA-MM>`): 50 % del beneficio del mes de todos los negocios.
- Huchas sin meta (`target_cents` null, migración `20261203000001`): «Ahorro general» (`GENERAL_JAR`), donde va lo apartado sin objetivo; sin barra ni «conseguida» y fuera del widget.
- Conector: `ver_ahorro` (disponible, total y cada objetivo ahorrado / meta / %), `apartar_ahorro(importe, concepto, fecha, objetivo?)` (objetivo «AirPods Max 306 €» con `parseGoal`: busca la hucha o la crea con esa meta; sin objetivo → «Ahorro general»; nunca es gasto de un negocio), `crear_hucha`, `apartar_a_hucha`, `sacar_de_hucha`, `apuntar_movimiento_personal` (`src/lib/mcp/savings-tools.ts`).

## Rendimiento y portada pública
- Ningún componente `"use client"` importa (ni directa ni indirectamente) un módulo con `zod`: constantes en `lib/constants.ts`, `tasks/priority.ts`, `ai/kinds.ts`,
  `notes/url.ts`, `env-public.ts`; `home/layout.ts` sin Zod (esquema de servidor en `layout-schema.ts`). Ver `docs/DECISIONES.md` › «Optimizar y preparar».
- Tope de IA de todas las cuentas: `AI_GLOBAL_MONTHLY_CENTS` (por defecto 10 €; `ai_spend_total` solo service_role), además del presupuesto de cada cuenta.
- `/conoce` = portada pública (sin sesión, `/` redirige allí). Importes con separador de miles siempre.


## Cuentas de otros (preparar para vender)
- `isOwnerEmail` (`src/lib/owner.ts`, servidor: `isOwner()` en `owner-server.ts`): `OWNER_EMAILS`, si no `ALLOWED_EMAILS`, si no todos. Solo el dueño ve en Ajustes
  el asistente de configuración y PROFITY (y sus acciones lo comprueban) y puede ENCENDER «Módulo de producción» (otra cuenta lo conserva si ya estaba activo).
- Ajustes en cinco bloques con atajos arriba: Cuenta, Avisos, Apariencia y menú, Funciones, Avanzado. Se mantienen `#sin-negocio`, `#revisiones`, `#redes`, `#claude`, `#widgets`.
  «Listas de YouTube» va dentro de «YouTube y vídeos». Objetivos NO se fusiona con Revisión (cambiaría la navegación del dueño).
- **Versión simple (16/12)**: `featuresFor({ owner })` (`src/lib/features.ts`, pura) decide qué ve cada cuenta; servidor `getFeatures()`, al cliente por props. El dueño no ve NINGÚN cambio.
  - Sin dueño: fuera Noticias, Favoritos (YouTube/TikTok/RSS/atajo), Widgets de iPhone, Conector de Claude y Proyectos. Nada se borra.
  - URLs: `blockedRedirect` en `proxy.ts`. Acciones: `featureDenied`. Claves de widget/atajo/Claude: `isOwnerUserId`. Crons de noticias y vídeos: `ownerUserIds` (RPC `owner_user_ids`, solo servidor).
  - Barra simple «Inicio · Vender · Crear · Tareas · Más» (`SIMPLE_TABS`): Vender = Negocios renombrado; `crear` abre Redes y cuenta en Calendario (`CreateTabs` arriba).
  - Navegación siempre con `sectionsFor` / `visibleTabs` / `moreFor` / `sidebarFor`: lo guardado se respeta quitando lo oculto. Widgets: `filterLayout` y `hiddenWidgetGroups`.
  - Función nueva solo del dueño = una bandera en `Features` + su regla ahí (y su test).

## Onboarding (cuenta, 15/12)
- `/bienvenida` (fuera de `(app)`): `src/components/onboarding/onboarding.tsx` (cliente, sin zod) + `bienvenida/actions.ts` (`saveOnboardingProgress`, `finishOnboarding`).
  `(app)/layout.tsx` redirige allí si `getContext().onboarded` es falso. Plan y pasos pendientes en `docs/PLAN-ONBOARDING.md`.
- Catálogo puro `src/lib/onboarding/catalog.ts` (usos, tipos, módulos, colores), lógica pura `plan.ts` (pasos, módulos por tipo, objetivo, primeros pasos; tests),
  esquema Zod solo de servidor `schema.ts`. Columnas nuevas en `profiles` y `businesses` (migración `20261215000001`); las cuentas antiguas ya cuentan como hechas.
- `finishOnboarding` reclama `onboarding_step = 'building'` con compare-and-set (sin `.or()` en UPDATE: PostgREST falla) y nunca llama a `revalidatePath`.
- e2e: `ONBOARDING=1 bash scripts/e2e/up.sh` deja al usuario de prueba sin onboarding.
- Diseño v2 (maquetas elegidas en `docs/ideas/elegir/ELECCIONES.md`):
  - `onboarding.tsx` solo orquesta; cada paso vive en su archivo de `src/components/onboarding/` (`intro`, `about`, `statements`, `business`, `goal`, `notify`, `promise`, `build`, `done`).
    Piezas comunes en `ui.tsx` y `buru.tsx` (Buru con ánimos `breathe|surprise|think|sleep`), iconos en `icons.ts`.
  - Orden (`STEPS` en `plan.ts`): intro, name, use, stage, statements, understand, pause, business, kind, modules, goal, pause2, notify, promise, build, done.
    El compromiso va ANTES de crear nada; `pause`/`pause2` son índices de capítulo (`chaptersFor`).
  - Escenas: `pause`, `pause2`, `build` y dos diapositivas del inicio van en Noche aunque el sistema esté en claro (raíz con `dark ob-night`). `.dark:not(html)` en `globals.css`
    vuelve a derivar `--foreground`, `--muted`, etc., porque se calculan en `:root`. Animaciones `ob-*` en `globals.css`: solo transform/opacity, y respetan reduced-motion.
- Qué se guarda, sin migración nueva:
  - Avisos → `daily_digest_enabled`, `task_reminders_enabled`, `overdue_alert_enabled`, `social_alerts_enabled`, `daily_digest_time` y `quiet_hours_start/end`.
  - `onboarding` jsonb → `{stage, statements, goalNetwork, pledged}`. La firma solo cuenta como «firmado».
  - La carta → tarea con la carta en `notes` para dentro de 3 meses (`letterDate`).
  - Objetivo de seguidores con red (`goalNetwork`) en el título.
  - La racha es solo motivación: la app aún no tiene rachas.

## Onboarding que se adapta (16/12)
- Preguntas que se pueden saltar: edad (`profiles.age_range`: under_16/16_17/18_24/25_34/35_plus/undisclosed) tras el nombre y «¿Por dónde nos conociste?»
  (`heard_from` + `heard_from_other` ≤ 80, solo con «Otro») tras «En qué punto». Migración `20261216000001`.
- Tipos con `family` (shop/services/content): + resale, digital, custom_made, photo_video, ugc. «Ropa personalizada» pregunta el modo
  (`businesses.apparel_mode` print/stock): «stock» = sin Producción (`modulesFor(kind, { allowProduction, apparelMode })`).
- La app se adapta SOLO en `finishOnboarding` (cuenta nueva): `uiPrefsFor` → `user_ui_prefs` (barra `tabsFor`, Inicio `homeLayoutFor`) con upsert
  `ignoreDuplicates` (nunca pisa); categorías de gasto `expenseCategoriesFor`; primeros pasos por tipo.
- Canales: `suggestChannels` (usados en el negocio + los de `businesses.kind`) como chips y datalist en el pedido; nada en BD. «Web» solo para tienda online y digitales (marca pagado).
- Edad y origen se cambian en Ajustes › Cuenta › «Sobre ti» (`saveAboutYou`).
- Primera pregunta tras el nombre: «¿Ya vendes, ya creas o empiezas de cero?» (`STARTS`, paso `start`), en el jsonb `profiles.onboarding.start` (sin migración). Preselecciona uso y etapa (`applyStart`, sin pisar lo tocado),
  la ruta (`routeFor(kind, stage, hasBiz, start)`: de cero → la de empezar de su familia, vendo → «numeros-claros», creo → «mil-seguidores») y el orden de barra e Inicio (`uiPrefsFor({ start })`, solo no dueño, sin quitar nada).
  Mensaje del producto: «Gana dinero en redes, aunque empieces hoy» (login, metadatos, manifest, bienvenida y vacíos; ver `docs/DECISIONES.md`).

## Comisiones por canal
- `channel_fees` (por espacio, FK compuesta al negocio): canal + `percent_bp` (0–5000) + `fixed_cents` (0–100 €), única por negocio y `channel_key` (`fee_channel_key`: sin mayúsculas ni acentos).
- `orders.fee_cents` lo mantiene SIEMPRE la BD (trigger `orders_set_fee`; `channel_fees_refresh_orders` recalcula el negocio al tocar una regla): refleja las reglas actuales.
  Gana la regla cuyo canal aparece como palabras completas en el del pedido (la más larga); % redondeado al céntimo + fijo, nunca más que el total. Mismo cálculo en `src/lib/orders/fees.ts`.
- Con reglas, la lista de pedidos enseña los totales también sin filtros y la comisión de cada pedido; el CSV añade «Comisión» solo entonces.
- La comisión es un gasto más: `stats_totals/monthly/daily` la suman a `expense_cents` y `stats_expenses_by_category` añade «Comisiones». Sin reglas, cifras idénticas (`tests/channel-fees.test.ts`).
- UI: Editar negocio → «Comisiones por canal» (sugerencias orientativas con aviso); el pedido muestra «Comisión −X €» y el neto.

## Recordar pago
- `src/lib/orders/reminder.ts` (mensaje, wa.me / ig.me / mailto, «Recordado hace N días»). Desde el detalle, lo que falte del contacto sale del pedido más reciente del mismo cliente (`customerContact`). Hoja `RemindPaymentButton` en Quién me debe, detalle del pedido y widget de cobros;
  `markReminded` guarda `orders.last_reminder_at`. Contacto opcional en el pedido (`customer_phone`, `customer_instagram`, `customer_email`) y `businesses.payment_note` («Cómo pagarme», ≤ 200). Nunca se inventa el dato de pago.

## Stock parado
- `stock_idle(ws, biz?)` (security invoker): última salida (movimiento negativo) y entrada por artículo; `src/lib/stock/dead.ts` aplica 30/60/90 días. Coste `unit_cost_cents`
  (nulo = «sin coste»; en artículos, el del producto vinculado). Vista «Sin moverse» bajo Stock (`?parado=`), acción `setStockCost`, widget `stock-dead` (solo desde «Editar»).

## Colchón de contenido y modo descanso
- `src/lib/content/buffer.ts` (puro, días de pared): cuentan programada/publicando/publicada y borradores con fecha; objetivo en `user_ui_prefs.content_buffer_days` (7).
  Bloque en RedesView y widget `content-buffer`; «Crear para el …» = `createDraft({ day })` (borrador a las 12:00).
- `rest_periods` por persona (RLS `user_id`). En descanso: no hay huecos, sin alertas de redes (`restingNow`), la asistida de TikTok se aplaza a `restEnd` y la Revisión cuenta el descanso aparte. Lo programado sale igual.

## Ruta y racha (16/12)
- `/ruta`: camino por etapas según el negocio principal (primer negocio no archivado ni general). Datos puros en `src/lib/ruta/` (sin zod):
  `catalog.ts` (5 rutas: primera-venta, primer-cliente, mil-seguidores, numeros-claros, organizate; `routeFor(kind, stage, hasBusiness)`),
  `missions.ts` (cada misión: por qué, pantalla `href` con `{biz}`, comprobación automática opcional y guía de 3–6 pasos + 2–3 consejos Truco/Error típico/Números reales; `variants` por tipo o familia),
  `progress.ts` (vista y `syncAuto`). Detalle con pasos marcables en `/ruta/[mision]`.
- `ruta_progress` (por persona + espacio, RLS `user_id`): ruta elegida, `missions` (id → día hecho) y `steps` (id → pasos marcados), `best_streak`. El progreso va por misión, así que se comparte entre rutas.
- Comprobación automática con `ruta_facts(ws)` (recuentos, security invoker). Una misión detectada se guarda con su día y ya no se desmarca sola.
- Racha real (`streak.ts`, pura, días de pared): cuenta un día si la persona apunta algo (pedido, gasto, nota, captura, publicación, tarea completada; `ruta_activity_days`) o completa una misión.
  Un congelador por semana (lunes–domingo) tapa el primer día perdido; un segundo fallo la rompe. Hoy sin actividad no la rompe todavía.
- Aviso «Racha en peligro» (`planStreakPush`, clave `streak:<día>`, `/api/cron/reminders`): a `profiles.streak_alert_time` (20:30), ventana de 2,5 h sin pasar de medianoche, respeta horas de silencio y `quiet_days`.
  Solo a quien tiene `ruta_progress`. `streak_alert_enabled`: false en cuentas antiguas, true en las nuevas (el onboarding guarda «Sin rachas» = false). Ajustes → Avisos.
- Dueño: no ve nada (flag `features.ruta = !owner`): ni sección, ni «Más», ni widget (grupo oculto), ni botón en Estadísticas, ni ajuste del aviso. La URL `/ruta` no se bloquea.
- Otras cuentas: barra simple «Inicio · Vender · Crear · Tareas · Ruta · Más» (`SIMPLE_TABS`; Ruta la última: con el botón + caben 4 y pasa a «Más»), también en la barra lateral.
  `tabsFor(…, { simple })` la incluye (sin perfil: Inicio · Tareas · Calendario · Notas · Ruta); `homeLayoutFor` pone el widget arriba; `finishOnboarding` crea la ruta con «start» hecha.
- Tarjeta «Mis números» (`/api/ruta/tarjeta`, next/og): 1080×1920 o 1080×1350, mes actual (mismos días del anterior) o pasado, cifras de `stats_totals`, racha.
  Por defecto oculta el nombre del negocio; «Ocultar importes» deja solo % y racha. Fuentes TTF estáticas y Buru en PNG en `assets/ruta/` (Satori no lee woff2 variables).
  Botón «Compartir mis números» en `/ruta` y Estadísticas (Web Share con archivo; si no, descarga). Muestras: `npx tsx scripts/demo/ruta-cards.tsx <carpeta>`.

## Landings (enfoque redes)
- Mensaje único de TODAS las páginas públicas: «Gana dinero en redes, aunque empieces hoy» · «Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso.»
  Tres piezas: Empieza (Ruta, racha, Buru, tarjeta «Mis números»), Vende (pedidos, Quién me debe, recordar pago, stock «Pedir ya», comisiones), Crea (calendario, colchón, programar, estadísticas, descanso).
  Nada del mensaje antiguo («segundo cerebro», autónomos), ni cifras, testimonios, logos o nº de usuarios inventados. Solo funciones que existen.
- `/conoce` (portada), `/empieza`, `/vende`, `/crea` (una por tipo de vídeo, para el enlace de la bio) y `/test`; todas en `PUBLIC_PATHS` de `proxy.ts`. CTA siempre a `/login?modo=crear`.
  Piezas comunes en `src/components/landing/` (`ui.tsx`, `chrome.tsx` = cabecera, tarjetas de piezas y cierre; `piece-page.tsx` = plantilla de pieza + `landingMetadata` con `es_ES`).
- `/test` «¿Qué negocio de redes te va?»: 6 preguntas (sin edad), lógica pura en `src/lib/landing/quiz.ts` (sin Zod, la usa el cliente) y resultado en `result.ts`
  (solo servidor: tipo del catálogo del onboarding + `routeFor(tipo, "idea", true)` + 3 primeras misiones sin «start»). El resultado va en la URL `?r=<tipo>` (compartible); no se guarda nada.
- Capturas (v2, 16/12): `scripts/demo/seed-demo.sql` (determinista: pedidos de Instagram/WhatsApp/Vinted/Wallapop, 4 que se deben, stock «Pedir ya», calendario con puntos,
  racha real por `created_at`, ruta a medias) → `landing-shots.mjs` con `OWNER_EMAILS=otro` (recortes: «pantalla» 390 × 760 sin barra inferior ni botón flotante, o «tarjeta»
  sola; 2x, claro) → `to-webp.py`; tarjeta «Mis números» con `ruta-cards.tsx`; imágenes para compartir con `og-images.mjs` → `src/app/<ruta>/opengraph-image.jpg` (Next las enlaza solo).
- Presentación: marco de móvil SOLO con CSS (`Phone`/`PhoneShot` de `ui.tsx`, sin barra de estado ni ventana falsa), capturas que se solapan girando (`Duo`, `HeroMedia`),
  `width`/`height` siempre, `loading="lazy"` salvo el hero. Bloques por beneficio (`Benefit`: «Sabes quién te debe»…), cada uno con su captura; antes/después en `before-after.tsx`.
- Animación: heros con mini interfaz HTML/CSS (`demos.tsx`: Vende = chats → lista → «Cobrado» con moneda; Empieza = misiones, barra, Buru salta, racha 11 → 12; Crea = puntos
  por red + colchón) y en /conoce el selector `DemoSwitch` que rota solo. CSS en `src/components/landing/landing.css` (solo lo cargan las landings; `lp-*`, `lpv-*`, `lpe-*`, `lpc-*`):
  solo transform/opacity, estado final por defecto, bucles dentro de `prefers-reduced-motion: no-preference`. `motion.tsx` (IntersectionObserver) pone `.lp-js` y `data-in`
  (`[data-reveal]` aparece al hacer scroll; `[data-play]` para los bucles fuera de pantalla); sin JS todo se ve. `StickyCta`: botón fijo en móvil tras el hero (`#lp-hero`), se va en el cierre (`#lp-final`).
- Conversión: CTA «Crear cuenta gratis» + `MICROLINE` («Gratis mientras está en pruebas · sin tarjeta · en 1 minuto»), FAQ común `FAQ_BASE` (precio, datos, sin negocio,
  instalar, menores: las condiciones NO fijan edad, no prometer nada más), enlaces cruzados (`PieceCards withTest`) y cierre en tarjeta con Buru.
  `npm run test:mobile` incluye las landings; `sloplint.mjs --render --url …` limpio en las cuatro.

## Captación (17/12)
- `/tiendas`, `/centros`, `/calculadoras{,/beneficio,/precio,/precio-colaboracion}` públicas (en `PUBLIC_PATHS`), con OG propia (`src/lib/landing/og-image.tsx`). Calculadoras: lógica pura en `src/lib/calculators/` (sin Zod), estado en la URL.
  Colaboración (`collab.ts`): interacción de referencia POR RED (`REFERENCE_ER_BP`), formatos por red (`formatsFor`), mínimo también en el extremo bajo, rangos de Hootsuite en $ (`usd`) y «Supuestos: …» junto al resultado (`collabAssumptions`).
- Importar pedidos (Vender › Pedidos › «Importar»): CSV de Shopify o genérico con columnas (`src/lib/orders/import/`, se lee en el navegador; acciones en `negocios/import-actions.ts`). Clave `orders.external_id = imp:<negocio>:<nº>` (duplicados por índice único).
  No descuenta stock. **Los importados no cuentan para `ordersPerMonth`: contar solo `external_id is null`.**
- `leads` y `funnel_events`: excepción deliberada, sin acceso desde la app (solo `service_role` vía `submit_lead` / `funnel_track` / `funnel_daily`). Eventos en `src/lib/funnel/` (`browser.ts` cliente, `server.ts` servidor), endpoint `/api/funnel`, panel `/embudo` (solo dueño, en «Más»).
- Todo CTA de landing usa `signupHref(campaña, sitio)` (UTM). `SiteFooter sticky={false}` quita el CTA fijo.
## Crear: colaboraciones, ideas y atribución (17/12)
- Migración `20261217000200_creator_tools.sql`: `brand_deals` (+ `brand_deal_deliverables`, `brand_deal_payments`), `content_ideas`, `tracking_links`, `orders.source_post_id`.
  Lógica pura sin zod: `src/lib/collabs/status.ts`, `src/lib/ideas/{status,templates}.ts`, `src/lib/attribution/links.ts`; lecturas en `src/lib/creator/data.ts`; acciones en `redes/{collab,idea,link}-actions.ts`.
- Cobros de colaboraciones = `incomes` con `external_id 'collab:<cobro>'` (trigger); `paid_cents` y el paso a «cobrada» los mantiene la BD. Nunca sumar colaboraciones a mano en las `stats_*`.
- Entregable = borrador en `social_posts`; idea → «Pasar a borrador». Pantallas en `RedesView` (`?vista=ideas|colaboraciones`), widget `collabs-due`.
- `/v/<código>` público (en `PUBLIC_PATHS`), `track_link_click` es la única función nueva para `anon`. Planes: `collabs`/`ideas`/`attribution` con `getEntitlements()`.
- e2e: `scripts/e2e/creator.mjs` (MODE=cuenta|dueno).

## Conectar tu IA, pegar chats y textos con IA (rama IA, 17/12)
- Conector abierto a Max (`can("aiConnector")`) además del dueño: `connectorAccess` (`src/lib/mcp/access.ts`, caché 60 s; `planForUser` provisional hasta facturación). Sin plan = herramientas bloqueadas con «Tu plan no incluye el conector… /planes» (`lockTools`), nunca 401.
- ChatGPT: `search`/`fetch` (`chatgpt-tools.ts`, ids `tipo:uuid`). Herramientas nuevas en `sales-tools.ts`, `content-tools.ts`, `more-tools.ts` (todas en `ALL_TOOLS` de `http.ts`); ideas (`content_ideas`) y colaboraciones (`brand_deals` + entregables con su borrador + cobros; `marcar_colaboracion_cobrada`) en `adapters.ts`, con las mismas tablas que Redes. Ninguna borra.
- Ajustes › «Conectar tu IA» (`components/account/ai-connector.tsx`, `#ia`) para quien no es dueño; el dueño mantiene «Conectar Claude». `loadBase`/`loadStockLinkContext` aceptan `scope` para usarse sin sesión.
- «Pegar conversación» (`aiPasteOrder`, `feature='paste_order'`, `src/lib/orders/paste.ts` + `ai/paste-order.ts`) rellena Nuevo pedido sin guardar. «Escribir con IA» en publicaciones (`aiScripts`, `feature='script'`). Muro mínimo `components/billing/paywall.tsx`.
- e2e: `scripts/e2e/ia.mjs` (`MODE=owner|free`).

## Aprender y tutorial con Buru (17/12)
- `/aprender` (flag `learn = !owner`, como Ruta): contenido en `src/lib/learn/content/*.ts` (puro; constructores en `build.ts`; ids de ejercicio `<lección>-<n>`, no reordenar), lógica en `engine.ts`
  (camino, XP, repaso espaciado de Leitner, liga contra tu semana anterior), servidor en `service.ts`, acciones en `aprender/actions.ts`. Con vidas (a petición, 17/12; antes «sin corazones»): lo fallado vuelve al final y al repaso, y cuesta una vida.
- `learn_progress` (RLS por `user_id`): `lessons`, `xp`, `days` (día → XP; cuentan para la racha en `loadStreak`), `review`. Plan: función `learn`; gratis = primera lección de cada curso; muro `<Paywall feature="learn" />`.
- Solo la lección abierta viaja al navegador (`LessonPlayer` por props); no importes `content/index.ts` en componentes de cliente. CSS en `components/learn/learn.css` (`ln-*`).
- Tutorial: pasos puros en `src/lib/tour/steps.ts`, estado en `profiles.onboarding.tour_*`, `getTour()` en el layout (nunca al dueño), `Tour` cliente con `data-tour="…"` en los elementos
  (`nav:<href>`, `biz:<pestaña>`, `create:<href>`, `new-order`, `debts`, `stock-reorder`, `calendar`, `new-note`, `new-post`, `ruta-next`, `ruta-streak`, `learn-first`, `learn-path`). Añadir un paso = su `data-tour` + su entrada en `tourSteps`.
- **Vidas** (migración `20261217001300`): 5; cada fallo en una lección resta 1 (el navegador corrige al instante y llama a `answerExercise`, que vuelve a corregir con `gradeAnswer` y resta);
  con 0 no se empieza ni se termina una lección (`OutOfHearts`: cuenta atrás, «Repasar para ganar una vida», `<Paywall feature="unlimitedHearts">`). El repaso no quita vidas y uno sin fallos devuelve 1;
  si no toca nada, `reviewSession` da 5 ejercicios ya vistos para practicar. Recarga 1 cada 5 h con la hora del SERVIDOR: `heartsNow` (puro) = `learn_hearts_step(ws, ±1|0)` (security definer, now()).
  Las columnas `hearts`/`hearts_at` no las puede escribir la app (permisos por columna): solo esa función. Ilimitadas (`heartsUnlimited`): fase «off», dueño o `can("unlimitedHearts")` (Básico+, también la prueba).

## Tablón de marcas y link in bio
- **Excepción a «por espacio»** (cruza cuentas): `brand_profiles` (pending/approved/rejected, la modera el dueño en `/ofertas/moderar`), `brand_offers`, `creator_profiles`,
  `brand_offer_applications`. RLS por `user_id`; una oferta abierta de marca aprobada la lee cualquier sesión; una solicitud, solo su creadora y la dueña de la oferta.
  Cambios de estado solo con funciones `security definer`: `marketplace_decide`, `marketplace_withdraw`, `marketplace_offer_counts`, `marketplace_moderate_brand` (service_role).
- Lógica pura en `src/lib/marketplace/` (`catalog`, `requirements` = «Cumples»/«Te falta…», `format`); servidor `service.ts`, acciones en `ofertas/actions.ts`. Solicitar = `marketplace` (Pro),
  publicar gratis (`listing_fee_cents` preparado). Al aceptar (y con «Trabaja conmigo»), `createDealFrom` (`deals-bridge.ts`) crea la fila en `brand_deals` del espacio de la creadora («aceptada» / «propuesta», sin negocio) y guarda `deal_ref`.
- Link in bio: `/@slug` → `/u/slug` (reescritura en `proxy.ts`; `@` es un slot paralelo). Tablas `bio_pages`, `bio_links`, `bio_clicks`, `bio_inquiries`; lectura pública solo
  con `bio_public(slug)`. Nombres reservados en `RESERVED_SLUGS` = `bio_slug_reserved` (test: una carpeta nueva en `src/app` obliga a reservarla). Activa con `linkInBio`
  (`planForUserId`, provisional: dueño = max); kit con `mediaKit`. `/api/bio/clic` (sin redirección abierta) y `/api/bio/contacto` (honeypot + límites) son públicos. Editor en `/bio`.
- Muro de pago común: `<Paywall feature="…" />` (`src/components/billing/paywall.tsx`, a `/planes`). e2e: `market-seed.sql` + `market.mjs`.
- Comisión del 10 % a la marca al ACEPTAR (mínimo 5 €; `MARKETPLACE_FEE_*` en `plans.ts`, `src/lib/marketplace/fee.ts` = `marketplace_fee_cents` en SQL). En fase «live» (`canCharge()`; en prelanzamiento se acepta gratis) y marca que no es el dueño,
  `marketplace_decide` deja la solicitud en `awaiting_payment` (`fee_cents`, `fee_status` due/paid/canceled) y `decideApplication` abre Checkout de pago único (`createFeeCheckout`, `price_data`);
  el webhook llama a `marketplace_fee_paid` (solo service_role, idempotente, `amount_mismatch` si paga menos) y a `finishAcceptance` (colaboración + aviso). Sin pagar no hay aviso, colaboración ni contacto.
- Contacto de la creadora (link in bio y media kit) en `brand_offer_application_links` (RLS: la creadora; la marca solo con la solicitud `accepted` o sin facturación), no en `profile`.
- Link in bio también en Gratis (`linkInBio: "free"`) con «Hecho con biburu» a `/conoce` (`branded`); `bioPro` (Básico) la quita y enseña los clics. El media kit para compartir sigue en Pro.

## Facturación (Stripe, planes, afiliados y anuncios)
- Contrato en `src/lib/billing/plans.ts` (precios y límites: nunca escribirlos a mano). `getEntitlements()` real: dueño = Max; suscripción viva; prueba
  (`billing_sync`, security definer: empieza de cero hasta el primer cobro o 30 días; mes de afiliado) = Max; si no, Gratis. `getBilling()` da el detalle.
- Lógica pura con tests: `effective.ts`, `pricing.ts`, `commission.ts`, `ads.ts`, `affiliate-code.ts`, `stripe-core.ts` (firma, formularios, objetos de Stripe).
  Servidor: `stripe.ts` (REST sin SDK), `webhook.ts`, `limits-server.ts` (`limitDenied`, `paidFeatureDenied` → `{ ok:false, error, upgrade }`), `offer-server.ts`.
- Tablas por PERSONA (RLS solo lectura por `user_id`): `subscriptions`, `billing_state`, `affiliates`, `referrals`, `affiliate_commissions`; `stripe_events`,
  `billing_counters`, `founder_claims` solo servidor; `house_ads` global (lectura de los vigentes). Migraciones `20261217000100–0102`.
- `/api/stripe/webhook` (firma + idempotencia por id), `/r/<código>` (cookie `bb_ref` 60 días; el proxy llama a `referral_claim`), `/precios` público, `/planes`,
  `/afiliados` (gestión del dueño en `#gestion`), `/anuncios` (dueño). Ajustes › «Tu plan» (`#plan`). Muro común `<Paywall feature>` en `components/billing/paywall.tsx`.
- **El interruptor ya NO es solo `STRIPE_SECRET_KEY`** (17/12): manda la FASE (`getLaunch()` / `billingPhase()` en `src/lib/launch/server.ts`, regla pura `resolvePhase`),
  que sale del modo que elige el dueño en /lanzamiento (`billing_settings.mode` + `launch_at`) y de si hay clave (`stripeKeySet()`, antes `billingLive()`):
  `off` («Todo incluido»: `getBilling()` da `UNBILLED`, sin límites, muros, pruebas ni anuncios), `prelaunch` (POR DEFECTO, también sin clave: planes aplicados y muros,
  pero `canCharge()` falso: ningún botón paga, todos apuntan a la lista de espera) y `live` (clave + «Lanzar ahora» o fecha alcanzada). `plansEnforced()` ≠ `canCharge()`.
  Ver «Lanzamiento y lista de espera».
- Límites de CREAR-1 con el sistema común: colaboraciones activas = `limitDenied("activeCollabs")` (cuenta `brand_deals` activas), ideas y plantillas devuelven
  `upgrade: "ideas"`; `attribution` con `getEntitlements().can`. El primer logro también cuenta una colaboración cobrada (migración `20261217000103`).
- Plan sin sesión (conector de IA, link in bio): `planForUserId` (`src/lib/billing/plan-by-user.ts`, clave de servicio; sin Stripe = «max»).
  En SQL: `billing_plan_of(uid)` / `billing_my_plan_at_least(min)` leen `billing_settings` (live + ids del dueño), que copian `scripts/migrate.mjs` en cada
  despliegue y `syncBillingSettings()`; la política de `brand_offer_applications` exige Pro (migración `20261217001100`). Comprobación nueva de plan en SQL = esta función.
- `ordersPerMonth` no cuenta los pedidos importados (`external_id` que empieza por `imp:`). `/precios` es ISR (5 min, cliente anónimo sin cookies para las plazas).
- `<AdSlot placement="home|orders|redes">` solo con `showAds`; AdSense opcional (`NEXT_PUBLIC_ADSENSE_CLIENT`, CSP solo entonces). Pasos de Stripe en `docs/STRIPE.md`.
- Prueba gratis SOLO con tarjeta al elegir un plan de pago (Checkout `trial_period_days` = `PAID_TRIAL_DAYS` 15, o `AFFILIATE_FREE_DAYS` 30 con afiliado; `payment_method_collection: always`).
  Una por persona (`billing_state.paid_trial_used_at`, lo marca el webhook; oferta en `trialOfferDays`, `src/lib/billing/trial.ts`). `billing_sync` ya no da pruebas nuevas (migración `20261217001200`); las antiguas en marcha acaban en su fecha.
  Textos con `trialTerms`/`trialButton` («15 días gratis. Después X €/mes. Cancela cuando quieras antes del dd/mm/aaaa…»); Ajustes › Tu plan = `firstChargeLine` + «Cancelar o gestionar» (portal).
  Aviso 2 días antes: `planTrialEndPush` (clave `trial-end:<sub>:<día>`) en `/api/cron/reminders` + `TrialEndBanner` en el layout. Landings: `microline(phase)`/`faqBase(phase)` cambian solos con la fase.
- Toda vía que programa publicaciones (acciones de Redes, reintentar, mover, herramientas MCP) pasa `scheduledPostsPerMonth`: `limitDenied` con sesión o `scheduledPostsDeniedFor` (clave de servicio).
- e2e: `scripts/e2e/billing-trial.mjs` (MODE=live con `fake-stripe.mjs` en :9800 o MODE=off) + `market-seed.sql`.
- **Afiliados automáticos** (migración `20261217001501`): alta al instante (`affiliate_apply` deja `approved`; el dueño solo PAUSA o cambia el % en `#gestion`).
  Comisión por `invoice.paid` → `pending` `AFFILIATE_HOLD_DAYS` (30, `available_at`) → `available` (cron de avisos, `matureCommissions`) → `applied` (saldo negativo en el cliente
  de Stripe del afiliado, `createBalanceCredit`) o `paid` (Connect Express con `STRIPE_CONNECT=1`, una transferencia al mes ≥ `AFFILIATE_CONNECT_MIN_CENTS`). `void` con
  `void_reason` (refund/dispute/self_referral/manual) por `charge.refunded` / `charge.dispute.created`; nunca se toca una ya abonada (`payout_id`).
  Pagos en `affiliate_payouts` (uno pendiente por afiliado; `affiliate_payout_claim` / `affiliate_payout_finish`, Idempotency-Key = id del pago). Solo se abona con `canCharge()`.
  Antifraude puro en `src/lib/affiliates/rules.ts` (`selfReferral`: misma cuenta, `normalize_email`, mismo cliente o huella de tarjeta en `billing_fingerprints`); servidor en `service.ts` (`runAffiliateCron`).
  Sin pagos a mano (`markCommissionsPaid` ya no existe). e2e: `scripts/e2e/email-affiliates.mjs`.

## Correo automático (Resend)
- `src/lib/email/`: `providers.ts` (Resend por REST sin SDK, Brevo con `EMAIL_PROVIDER=brevo`; `EMAIL_TEST_BASE` → `scripts/e2e/fake-email.mjs`, ignorado en Vercel),
  `templates.ts` (puro: HTML con tablas y estilos en línea + texto; marketing/transaccional en `TEMPLATE_CATEGORY`), `unsubscribe.ts` (token HMAC, `maskEmail`),
  `budget.ts` (topes `EMAIL_DAILY_LIMIT` 100 / `EMAIL_MONTHLY_LIMIT` 3.000, reserva para transaccionales), `campaigns.ts` (cuenta atrás y lanzamiento, puro), `send.ts` (cola),
  `cron.ts` (desde `/api/cron/reminders`), `notify.ts` (`emailUser`). Sin `RESEND_API_KEY` + `EMAIL_FROM` no sale nada ni falla (fila `skipped` «sin proveedor»).
- **Todo correo pasa por `enqueueEmail`/`sendEmailNow`**: fila en `email_log` (solo service_role, `dedupe_key` única) ANTES de enviar; `email_claim` reclama
  (transaccionales primero), fallo temporal = reintento con espera, permanente = `failed`. Nunca enviar con el proveedor directamente. Claves: `waitlist-welcome:<código>`,
  `waitlist-up:<id>:<día>`, `launch-3d:<fecha>`, `launch:<fecha>`, `welcome:<user>`, `trial-end:<sub>:<día>`, `payment-failed:<factura>`, `sub-canceled:<sub>`, `aff-*`.
- Marketing (lista, cuenta atrás, lanzamiento, bienvenida de cuenta) lleva «Darte de baja» y `List-Unsubscribe(-Post)`; las bajas en `email_suppressions` (`/baja`, pública,
  pide confirmar; `POST /api/email/baja` = un clic). Los transaccionales no llevan baja. Logs SIEMPRE con `maskEmail`. Panel en /lanzamiento › «Correo automático» (`#correo`).

## Lanzamiento y lista de espera (17/12)
- Tres modos sin volver a desplegar (`billing_settings.mode`, migración `20261217001400`): `prelaunch` (por defecto), `live`, `off`. Fase = `resolvePhase` (TS) = `billing_phase()` (SQL,
  con `billing_settings.live` = hay clave y `owner_list` = hay lista de dueño; sin lista de dueño = off). `billing_plan_of`/`billing_is_live` miran la fase: en prelanzamiento se aplican los planes
  pero el tablón acepta SIN comisión. `scripts/migrate.mjs` y `syncBillingSettings` escriben `live`, `owner_ids` y `owner_list`; NUNCA `mode` ni `launch_at` (solo el panel).
- `getLaunch()` lee `launch_info()` (anon, también en páginas públicas) con caché de 30 s; si falla, el último valor o prelanzamiento. Las landings son ISR (`revalidate = 300`) y guardar en /lanzamiento las regenera.
- Botones de mejora: `UpgradeCta` / `JoinWaitlist` (`src/components/launch/upgrade-cta.tsx`, contexto `LaunchProvider` del layout): en prelanzamiento «Lanzamos el dd/mm/aaaa» + «Apúntate y consigue precio fundador (−40 %)» (un toque, correo de la cuenta).
  Banda cerrable `LaunchAppBand` (no dueño), franja `LaunchStrip` en `SiteHeader` de las landings (solo prelanzamiento; nº de apuntadas solo si es real y ≥ 50), `/precios` «Disponible el…». Sin fecha = «Muy pronto».
- `waitlist` (excepción deliberada: datos de la web pública, solo service_role vía `waitlist_join`/`waitlist_status`/`waitlist_ranking`/`waitlist_daily`/`waitlist_founder_priority`): una fila por correo, código propio,
  quien invita, origen/UTM, huella de IP con sal (nunca la IP; 10/h por IP, 600/h en total). Puesto = llegada − 5 × invitadas (empate: quien invitó más; `rankWaitlist` igual). `/lista` pública (formulario con campo trampa y ≥ 2 s; correo repetido no revela el puesto).
- Fundador: los 100 primeros puestos tienen el cupón en exclusiva las 72 h tras el lanzamiento (`founderAllowed` antes de `claim_founder_seat` en `startCheckout`); después, quien llegue mientras queden plazas.
- Panel `/lanzamiento` (dueño, en «Más»): modo, fecha/hora (Madrid), «Lanzar ahora» con confirmación, clave de Stripe sí/no (nunca el valor), apuntadas por día/origen, quién invita más, CSV y «Antes de lanzar» (`launchChecklist`: solo presencia de variables).
- Al lanzar, push a las cuentas apuntadas (`runLaunchPush` en `/api/cron/reminders`, clave `launch:<fecha>`, 72 h, horas de silencio). La cuenta atrás y el correo del lanzamiento salen solos (ver «Correo automático»); el CSV sigue para escribir a mano.
- Fecha de lanzamiento: domingo 10/01/2027 a las 19:00 (Madrid), puesta por la migración `20261217001502` solo si no había fecha (el panel manda).
- e2e: `scripts/e2e/launch.mjs` (MODE=prelaunch|live); los demás fijan el modo con `scripts/e2e/launch-mode.mjs` (up.sh pone `LAUNCH_CACHE_MS=0`, ignorado en Vercel).

## Estudio IA (imágenes y vídeos con créditos, 17/12)
- Proveedor fal.ai por REST (cola: enviar → estado → resultado), sin SDK: `src/lib/ai-studio/provider.ts` (interfaz `StudioProvider`, solo servidor; `FAL_KEY` nunca sale del servidor).
  Sin `FAL_KEY` la sección enseña «Muy pronto». e2e: `scripts/e2e/fake-fal.mjs` + `AI_STUDIO_TEST_BASE` (ignorada en Vercel) y `ai-studio.mjs`.
  Los modelos de texto siguen por `runAi`; el Estudio lleva su propio registro (`studio_generations`, `studio_ledger`).
- Catálogo en `studio_models` (global, editable en /estudio/admin; modelo sin precio confirmado = inactivo) y ajustes en `studio_settings` (tipo de cambio, IVA, Stripe, colchón, margen, packs).
  Lógica pura: `catalog.ts` (entrada de cada modelo, con el filtro de seguridad SIEMPRE encendido), `pricing.ts` (créditos y packs con 1–2 € netos), `safety.ts` (lista propia), con tests.
- Créditos por PERSONA (RLS solo lectura por `user_id`): `studio_wallets`, `studio_ledger`, `studio_generations`. Escribir solo con funciones security definer (service_role):
  `studio_reserve` (saldo `for update`, nunca negativo), `studio_refund` (idempotente), `studio_topup` (una vez por sesión de Stripe), `studio_gift`. Nunca tocar el saldo a mano.
- Recargas: `createTopupCheckout` (pago único, `price_data`) solo con `canCharge()`; el webhook llama a `handleStudioTopup` (`topup.ts`) y no hace nada más del Estudio.
- Sondeo: al abrir /estudio (`after()`), cada 4 s con la pantalla abierta y `runStudioCron` en `/api/cron/social`. Atascadas > 30 min = fallo con devolución. Tope global `AI_STUDIO_GLOBAL_MONTHLY_CENTS`.
- Resultados en el bucket privado `ai-studio` (carpeta del usuario), URL firmada, 30 días; «Usar en una publicación» copia el archivo a `social-media` y crea un borrador «Generado con IA».
- Navegación: flag `studio` (todas las cuentas); el dueño solo en «Más», las demás en Crear (`CreateTabs`) y «Más». `/estudio/admin` solo dueño. `estudio` es nombre reservado del link in bio.
