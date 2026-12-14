# 100 ideas · Onboarding

Fuentes: [Duolingo: registro retrasado (First Round / Taplytics)](https://taplytics.com/blog/duolingo-ab-test-onboarding) · [Finch: onboarding con mascota (screensdesign)](https://screensdesign.com/articles/finch-app-onboarding-design/) · [Duolingo: personalización + mascota (Appcues GoodUX)](https://goodux.appcues.com/blog/duolingo-user-onboarding)

Leyenda: ⭐ = de las 10 mejores · (S) pequeño, (M) medio, (L) grande. Parte del onboarding ya hecho (`docs/PLAN-ONBOARDING.md`): estas ideas lo amplían.

## Primera impresión (antes de crear cuenta)
1. ⭐ **Probar antes de registrarse** (M) — Como Duolingo: dejar apuntar un pedido o una tarea de prueba en `/conoce` y pedir la cuenta solo para «guardarlo»; lo apuntado se migra al crear la cuenta.
2. **Buru saluda con una frase, no con un muro** (S) — Primera pantalla: Buru, «Hola, soy Buru. Te ayudo a llevar tu negocio sin líos», y un único botón «Empezamos».
3. **Elegir el idioma de trato** (S) — Primera pregunta opcional: «¿Te hablo de tú o de usted?»; cambia todas las frases de Buru.
4. **Cuenta con Apple/Google en un toque** (M) — Además de contraseña y código, «Continuar con Apple» para quitar el paso de inventar contraseña en el móvil.
5. **Promesa en tres tarjetas deslizables** (S) — «Apunta en 5 s», «Sabe cuánto ganas de verdad», «Publica sin abrir 4 apps»; se pueden saltar.
6. **Instalar la PWA desde el principio en iOS** (M) — Si entra desde Safari, una hoja animada que señala «Compartir → Añadir a inicio» con la flecha real de su versión de iOS.
7. **Recordar el paso donde lo dejó** (S) — Si cierra a mitad, al volver: «Íbamos por tus avisos, ¿seguimos?» con el progreso intacto.
8. **Modo demo con datos de ejemplo** (M) — Botón «Ver un negocio de ejemplo» que carga la tienda ficticia de `seed-demo.sql` en un espacio aparte y se borra con un toque.
9. **Velocidad visible** (S) — Indicar «≈ 90 s» arriba y una barra que se llena con agua de cristal (la gota Buru se va llenando).
10. **Cero jerga** (S) — Revisar textos para que no aparezcan «workspace», «módulo» ni «widget»: «espacio», «función», «tarjeta».
11. **Saltar siempre, sin castigo** (S) — «Saltar» visible en cada pantalla; lo saltado se convierte en un paso de «Primeros pasos» en vez de perderse.
12. **Pantalla de bienvenida según de dónde viene** (M) — Si llega desde un vídeo de TikTok sobre contenido, el onboarding abre ya en «creo contenido» (parámetro `?desde=`).

## Preguntas que personalizan
13. ⭐ **«¿Qué te quita más tiempo?»** (S) — Tarjetas: cobrar, saber qué falta de stock, publicar, apuntar gastos, organizarme; la elegida decide la primera tarjeta de Inicio.
14. **Tamaño del negocio sin pedir cifras** (S) — «Estoy empezando / ya vendo cada semana / vendo a diario»; ajusta la densidad de Inicio y los ejemplos.
15. **Dónde vende, con logos** (S) — Web propia, Shopify, Wallapop/Vinted, Etsy, mercadillos, Instagram DM, en persona; crea los canales de venta ya.
16. **Cómo cobra** (S) — Bizum, transferencia, efectivo, tarjeta, web; preconfigura métodos de cobro y activa «Quién me debe» si hay fiado.
17. **Primer producto en una línea** (M) — «Escribe algo que vendas y su precio»: Buru lo entiende («sudadera negra 35») y crea producto y precio.
18. **Importar en vez de teclear** (L) — Subir un CSV/Excel de pedidos o de Shopify y que Buru proponga el mapeo de columnas.
19. **Gastos fijos en tarjetas** (S) — Cuota de autónomo, Shopify, Canva, alquiler, gestoría: tocar para crear el gasto recurrente con importe editable.
20. **Su semana de contenido** (S) — «¿Cuántas veces quieres publicar a la semana?» con selector 1–14 y Buru reaccionando («¡Ambicioso!» a partir de 7).
21. **Tono de marca con ejemplos** (M) — Tres textos del mismo post (cercano, divertido, serio) y elige cuál suena a su marca; se guarda en `brand`.
22. **Objetivo con plantilla realista** (S) — «Facturar 1.000 € al mes» precargado con el valor medio de su tamaño; Buru avisa si el objetivo parece muy alto para empezar.
23. **Para qué ahorra** (S) — Pregunta opcional: «¿Estás ahorrando para algo?» que crea su primera hucha.
24. **Su hora buena** (S) — «¿Cuándo sueles revisar el negocio?» mañana/mediodía/noche: fija el resumen diario y la revisión semanal.
25. **Horas de silencio desde el principio** (S) — «¿A qué hora no quieres que te molestemos?» con un control de luna y sol.
26. **Varios negocios a la vez** (M) — Si marca «llevo varias marcas», un bucle rápido «Añadir otra» con nombre y tipo, sin repetir todo el cuestionario.
27. **Socio o empleado** (M) — «¿Lo llevas tú solo?»; si no, ofrece invitar a alguien al espacio al final (no en medio).
28. **Gestoría** (S) — «¿Tienes gestor/a?»; si sí, activa la exportación trimestral y añade la tarea «Enviar gastos al gestor» cada trimestre.
29. **Preguntas con respuesta por defecto inteligente** (S) — Cada pregunta tiene una opción preseleccionada razonable para poder avanzar con «Siguiente» sin pensar.
30. **Resumen editable antes de crear** (S) — Pantalla final con todo lo elegido en chips tocables para corregir sin volver atrás.

## Micro-momentos con Buru
31. ⭐ **Buru reacciona a cada respuesta** (M) — Cada tarjeta elegida cambia la pose de Buru (gafas con «finanzas», cámara con «contenido»); da sensación de conversación.
32. **Nombre propio en la siguiente frase** (S) — Tras decir el nombre: «Encantado, Lucía» con un pequeño salto de Buru.
33. **Buru se llena de color con el negocio** (M) — Al elegir el color del perfil, el interior de la gota toma ese tono un segundo.
34. **Confeti de gotitas al terminar** (S) — Al crear el primer perfil, gotas de cristal caen y se funden en la pantalla de Inicio.
35. **Sonido opcional** (S) — Un «plic» de agua suave al avanzar (respeta modo silencio y está apagado por defecto en escritorio).
36. **Vibración háptica** (S) — `navigator.vibrate` corto al elegir tarjeta en Android; en iOS, animación de pulsado equivalente.
37. **Frases de Buru que no se repiten** (S) — Banco de 3 variantes por reacción para que repetir el onboarding de perfil no suene igual.
38. **Buru se cansa si tardas mucho** (S) — Tras 40 s quieto: bosteza y dice «Sin prisa, aquí sigo».
39. **Pequeños datos curiosos mientras carga** (S) — Al crear el espacio: «¿Sabías que el 1 de cada mes es cuando más gastos fijos entran?» (datos propios de la app, no inventados).
40. **Buru firma el primer resumen** (S) — El primer aviso diario termina con «— Buru» y su cara pequeña.
41. **Celebrar el primer pedido de verdad** (S) — Momento especial: Buru con una moneda brillante y «¡Tu primera venta en BiBuru!».
42. **Celebrar el primer gasto también** (S) — «Apuntar gastos es lo que casi nadie hace. Tú sí.» Refuerza el hábito menos agradecido.
43. **Logro silencioso de la semana** (S) — Al completar 7 días, Buru aparece con una insignia «Semana uno» sin interrumpir.
44. **Buru pide un nombre para el negocio de ejemplo** (S) — Pequeño juego: bautizar la tienda de demo crea vínculo antes de usar la real.
45. **Buru explica una sola cosa por pantalla** (S) — Nunca dos consejos a la vez; burbuja de máximo 90 caracteres.

## El primer «ajá»
46. ⭐ **Beneficio real en el minuto 2** (M) — Tras apuntar un pedido y un gasto, mostrar «Has ganado X € este mes» calculado de verdad: es la promesa de la app hecha visible.
47. ⭐ **Captura de voz como primer gesto** (M) — «Mantén pulsado y di: “pedido de Ana, dos camisetas, 40 €”»; ver cómo se convierte en pedido.
48. **Primer post programado en 60 s** (M) — Para creadores: subir un vídeo, la IA propone texto y hora buena, y queda en el Calendario.
49. **«Quién me debe» con un ejemplo** (S) — Si cobra a plazos, crear un pedido sin pagar de ejemplo para ver cómo aparece la deuda.
50. **Stock que avisa** (M) — Al dar de alta un producto con 2 unidades, mostrar la tarea «Pedir…» que se crea sola al bajar del mínimo.
51. **Inicio ya montado** (S) — Nada de pantalla vacía: widgets elegidos según respuestas, con datos de ejemplo grises «así se verá».
52. **Estados vacíos que enseñan** (S) — Cada sección vacía tiene a Buru y un botón para crear el primer elemento, no un «No hay datos».
53. **Primer resumen de IA el mismo día** (M) — Generar el resumen de Inicio a la primera apertura aunque haya pocos datos («Hoy empiezas: 1 pedido, 0 deudas»).
54. **Conectar Instagram muestra algo al instante** (M) — Tras conectar, enseñar seguidores y las 3 últimas publicaciones con sus números en vez de «sincronizando…».
55. **Widget de iPhone guiado** (M) — Paso opcional con capturas animadas de Scriptable para tener las ventas de hoy en la pantalla de inicio.
56. **Conectar Claude en un toque** (S) — Para quien usa Claude: copiar la URL del conector con un botón y vídeo de 15 s.
57. **Primer objetivo con barra viva** (S) — El objetivo creado aparece ya con el progreso del mes calculado, no a cero.
58. **Lista «Primeros pasos» que se tacha sola** (S) — Cada paso se completa al hacerlo en la app, con Buru tachándolo y un contador 3/5.

## Permisos e instalación
59. ⭐ **Pedir avisos en el momento de valor** (S) — No en el paso 4: pedirlo cuando crea la primera tarea con hora («¿Te aviso a las 10:00?»).
60. **Vista previa del aviso** (S) — Mostrar cómo se verá la notificación en la pantalla bloqueada antes del permiso del sistema.
61. **Plan B si deniega** (S) — Si rechaza avisos, explicar cómo activarlos después y ofrecer el resumen por correo.
62. **Comprobar instalación en iOS** (S) — Detectar `display-mode: standalone` y, si no está instalada, recordar una vez a los 3 días por qué conviene.
63. **Cámara solo al escanear** (S) — El permiso de cámara se pide al pulsar «Escanear ticket», nunca antes.
64. **Ubicación nunca** (S) — Explicitar en la pantalla de privacidad que BiBuru no pide ubicación; genera confianza.
65. **Privacidad en una tarjeta** (S) — «Tus datos son tuyos: se pueden exportar y borrar» con enlace a `/privacidad`.
66. **Conexiones opcionales en una sola pantalla** (S) — Instagram, TikTok, YouTube, Shopify, Claude con estado y «Más tarde» común.

## Los primeros 7 días
67. ⭐ **Plan de 7 días visible** (M) — Tarjeta en Inicio con un mini-reto por día (día 1 pedido, día 2 gasto, día 3 objetivo, día 4 post, día 5 captura, día 6 revisión, día 7 resumen semanal).
68. **Racha suave, no culpable** (M) — Contar días con algo apuntado; si se rompe, Buru dice «Volvemos cuando quieras», sin llanto.
69. **«Congelar racha» gratis los findes** (S) — Para negocios que no trabajan sábado y domingo, la racha no se rompe esos días.
70. **Día 2: el gasto olvidado** (S) — Aviso: «¿Pagaste algo ayer para el negocio? Apúntalo en 5 s».
71. **Día 3: tu primer «quién me debe»** (S) — Si hay pedidos sin cobrar, aviso con el total pendiente.
72. **Día 5: la captura rápida** (S) — Enseñar el botón + y el atajo de iPhone «Compartir → BiBuru» con un vídeo corto.
73. **Día 7: primera revisión semanal guiada** (M) — Revisión con Buru: qué fue bien, qué falta, objetivo de la semana que viene; termina con un resumen compartible.
74. **Desbloquear funciones poco a poco** (M) — Las secciones avanzadas (Producción, Reglas, Noticias) aparecen en «Más» con un punto azul cuando ya ha usado las básicas.
75. **Consejo del día ligado a su tipo** (S) — Banco de consejos por tipo de negocio (tienda, creador, servicios) mostrado en Inicio los 14 primeros días.
76. **Medir el «momento ajá» por persona** (M) — Marcar `activated_at` cuando tiene ≥ 3 pedidos o ≥ 2 posts programados; a partir de ahí, menos guía.
77. **Recuperar a quien no volvió** (S) — Si no abre en 48 h tras registrarse, un único correo con su dato más útil («tienes 1 tarea para hoy»).
78. **Tour bajo demanda** (S) — Botón «Enséñame esta pantalla» en cada sección con 3 puntos de luz, nunca automático tras el primer día.
79. **Encuesta de 1 pregunta el día 3** (S) — «¿Qué te falta para que BiBuru te sirva?» con texto libre que va a una tabla de feedback.
80. ⭐ **Plantillas por sector** (M) — Ropa personalizada, cerámica, fotografía, peluquería, creador UGC: categorías de gasto, productos y objetivos ya puestos.
81. **Invitar al socio en el día 4** (S) — Solo si dijo que no lo lleva solo: «¿Invitamos a Mikel para que vea los pedidos?».
82. **Cierre de la primera semana con Buru orgulloso** (S) — Pantalla especial con lo hecho en números reales y botón para compartir en stories.

## Correos y avisos de bienvenida
83. ⭐ **Correo de bienvenida útil, no de marketing** (S) — Tres cosas: el enlace para instalar, el atajo de captura y cómo entrar con código desde la PWA.
84. **Firmado por la persona fundadora** (S) — Texto corto en primera persona con respuesta directa por correo: las respuestas son oro para mejorar.
85. **Correo del día 3 con su dato** (M) — Plantilla que incluye un número real suyo (pedidos, deuda, posts) en vez de texto genérico.
86. **Correo del día 6: «lo que la gente no sabe que puede hacer»** (S) — Tres trucos: repartir gastos, `?apartar=`, conectar Claude.
87. **Avisos con la cara de Buru** (S) — Icono de notificación con Buru en distintas expresiones según el tipo de aviso.
88. **Tono de los avisos según el trato elegido** (S) — Tú/usted y nivel de humor aplicados también a los push.
89. **Nunca más de un aviso de onboarding al día** (S) — Regla dura en `notification_log`: los avisos de activación comparten un cupo diario.
90. **Darse de baja por tipo** (S) — Cada correo enlaza a ajustes con interruptores por categoría (consejos, resumen, novedades).
91. **Resumen semanal por correo opcional** (M) — Los lunes, cifras de la semana en un correo con el estilo Cristal (imagen ligera, texto accesible).
92. **Notificación de «primer euro ahorrado»** (S) — Al apartar por primera vez en una hucha, aviso celebrando con Buru sosteniendo una gota-moneda.
93. **Correo de fin de prueba honesto** (S) — Tres días antes: lo que ha usado, lo que perdería y precio exacto, sin cuenta atrás agresiva.
94. **Mensaje al cumplir un mes** (S) — «Un mes juntos»: total apuntado, horas estimadas ahorradas (con el cálculo explicado) y una pregunta de valoración.

## Medir y mejorar
95. **Embudo por paso** (M) — Registrar en una tabla propia qué paso abandona cada persona (sin herramientas de terceros) y verlo en un panel del dueño.
96. **Tiempo hasta el primer pedido** (S) — Métrica principal del onboarding: minutos desde el registro hasta el primer pedido o post.
97. **Pruebas A/B sencillas** (M) — Bandera por cuenta para alternar el orden de dos pasos y comparar activación al cabo de 7 días.
98. **Grabación de 5 personas reales** (S) — Antes de vender, ver a cinco autónomos hacer el onboarding en voz alta y anotar dónde dudan.
99. **Rehacer el onboarding desde Ajustes** (S) — «Volver a personalizar» por perfil, conservando datos y solo cambiando módulos y tarjetas.
100. ⭐ **Onboarding conversacional opcional** (L) — Alternativa «Cuéntaselo a Buru»: escribir o dictar en un párrafo a qué se dedica y la IA rellena todas las respuestas para confirmar.
