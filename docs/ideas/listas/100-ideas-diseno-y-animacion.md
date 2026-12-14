# 100 ideas · Diseño y animación (tema Cristal y Buru)

Fuentes: [NN/g: glassmorphism, buenas prácticas](https://www.nngroup.com/articles/glassmorphism/) · [Apple: adoptar Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass) · [Figma: glassmorphism (pocos desenfoques por pantalla, contenido moviéndose detrás)](https://www.figma.com/resource-library/glassmorphism/)

Leyenda: ⭐ = de las 10 mejores · (S) pequeño, (M) medio, (L) grande. Regla para todas: con `prefers-reduced-motion` se sustituye el movimiento por un fundido; con `prefers-reduced-transparency` el cristal pasa a sólido (ya existe).

## Sistema y principios
1. ⭐ **Tres curvas de movimiento con nombre** (S) — Tokens `--ease-gota` (rebote suave para Buru), `--ease-cristal` (salida rápida para hojas) y `--ease-dato` (lineal para cifras); prohibido usar otras.
2. **Tres duraciones** (S) — 120 ms (pulsar), 240 ms (aparecer), 420 ms (cambiar de pantalla); nada más largo salvo celebraciones.
3. **Máximo tres capas con desenfoque por pantalla** (S) — Auditoría: barra, hoja abierta y una tarjeta destacada; el resto con relleno translúcido sin `backdrop-filter` para el rendimiento.
4. **Cristal solo en lo que flota** (M) — Navegación, hojas y botones flotantes de cristal real; listas largas con superficie casi opaca para leer mejor.
5. **Ruido sutil en el cristal** (S) — Textura de grano SVG al 3 % sobre `--glass-fill` para quitar el aspecto plástico y las bandas del degradado.
6. **Filo de luz que sigue al dedo** (M) — En escritorio, el reflejo `--glass-sheen` se desplaza unos píxeles según el puntero (desactivado en táctil).
7. **Luces de fondo que respiran** (S) — Las `--color-glow-1..4` se mueven 20 px en 30 s; imperceptible pero da vida; pausado con batería baja si se puede detectar.
8. **Contraste comprobado en CI** (M) — Script que renderiza pantallas claras y oscuras y mide el contraste del texto sobre cristal (≥ 4,5:1).
9. **Escala tipográfica fluida** (S) — `clamp()` para títulos Funnel Display: cifras grandes del Inicio que nunca se cortan en 360 px.
10. **Cifras tabulares siempre** (S) — `font-variant-numeric: tabular-nums` en todas las cifras para que no bailen al animarse.

## Transiciones entre pantallas
11. ⭐ **View Transitions entre lista y detalle** (M) — La tarjeta del pedido se expande hasta convertirse en el detalle (API View Transitions con `view-transition-name`).
12. **Barra inferior con burbuja líquida** (M) — El indicador de la pestaña activa es una gota que se estira entre pestañas al cambiar.
13. **Hojas que suben con inercia** (S) — `dialog` desde abajo con ligero rebote al final y fondo que se desenfoca progresivamente.
14. **Cerrar hojas arrastrando** (M) — Deslizar hacia abajo con resistencia y la sombra que se aclara mientras baja.
15. **Volver atrás con gesto lateral** (M) — En la PWA instalada, deslizar desde el borde izquierdo con la pantalla anterior asomando.
16. **Cambio de espacio con «ola»** (S) — Al cambiar de espacio, una ola de cristal barre la pantalla de izquierda a derecha.
17. **Carga de página como gota llenándose** (S) — Indicador de carga superior que es una línea de agua que avanza, no una barra fina.
18. **Esqueletos de cristal** (S) — Placeholders con brillo que pasa en diagonal, con la misma forma exacta de cada widget.

## Inicio
19. ⭐ **Cifra principal que cuenta hasta su valor** (S) — Beneficio del periodo anima de 0 al valor en 600 ms la primera vez del día; luego estático.
20. **Widgets que entran en cascada** (S) — 40 ms de diferencia entre tarjetas al cargar Inicio, solo en la primera visita del día.
21. **Reordenar con «imán»** (M) — Al arrastrar un widget, los demás se apartan con muelle y el hueco brilla.
22. **Saludo según la hora con luz** (S) — Las luces del fondo cambian de tono por la mañana (cálido), tarde (neutro) y noche (azul).
23. **Gráfico que se dibuja** (S) — La línea de ingresos se traza de izquierda a derecha al aparecer en pantalla.
24. **Punto de hoy que late** (S) — En los gráficos mensuales, el último punto pulsa suavemente.
25. **Comparación con flecha líquida** (S) — La flecha de ↑/↓ frente al periodo anterior se rellena como un termómetro.
26. **Widget vacío con Buru en miniatura** (S) — Cada widget sin datos muestra a Buru pequeño con una frase propia del widget.

## Pedidos y cobros
27. ⭐ **Marcar pagado con moneda que cae** (M) — Al cambiar a pagado, una gota-moneda cae dentro del chip y lo vuelve verde.
28. **Deslizar para cambiar estado** (M) — En la lista, deslizar a la derecha avanza el estado con color de fondo que se revela.
29. **Deuda que se vacía** (S) — En «Quién me debe», la barra de cada persona se vacía animada al registrar un cobro.
30. **Pedido nuevo destacado** (S) — Con `?nuevo=`, la fila aparece con un halo azul que se apaga en 2 s.
31. **Barra de selección masiva flotante** (S) — Sube como cápsula de cristal con el contador animado.
32. **Filtros como chips que se ordenan** (S) — Los filtros activos se mueven al principio con transición FLIP.

## Gastos y ahorro
33. **Reparto de gasto como tarta de cristal** (M) — Al ajustar porcentajes, los sectores se mueven en vivo.
34. **Hucha que se llena de agua** (M) — Cada hucha es una gota que se llena según el % con superficie que ondula al apartar.
35. ⭐ **«Conseguida» con explosión de cristal** (M) — Al llegar a la meta, la gota se rompe en destellos y aparece Buru celebrando.
36. **Disponible que respira** (S) — Si el disponible baja, la cifra hace un pequeño temblor y cambia a tono neutro (nunca rojo alarmante si es positivo).
37. **Sacar dinero con gota que sale** (S) — Animación inversa: gota que sale de la hucha hacia el disponible.
38. **Ticket escaneado que se aplana** (M) — La foto del ticket se recorta y encoge hasta convertirse en la fila del gasto.

## Stock y producción
39. **Barras de stock con nivel de agua** (S) — Nivel por artículo, que se vuelve ámbar bajo mínimo y gotea si está a cero.
40. **Bolsa de impresión que se cierra** (M) — Al completar la comprobación de la bolsa, cremallera animada y tic.
41. **Tarjeta «Pedir ya» que pide atención** (S) — Un único pulso al entrar en Stock, nunca en bucle.
42. **Matriz de tallas con calor** (S) — Celdas tintadas según cantidad para ver de un vistazo lo que falta.

## Tareas y calendario
43. ⭐ **Completar tarea con gota que estalla** (S) — El círculo se llena de azul, estalla en tres gotitas y la fila se desliza fuera.
44. **Deshacer con la fila que vuelve** (S) — La fila regresa por el mismo camino por donde salió.
45. **Prioridad como brillo** (S) — Alta = filo de luz azul más intenso; sin iconos extra.
46. **Calendario con zoom de pellizco** (M) — Pasar de mes a semana a día con pellizco y transición continua.
47. **Arrastrar publicaciones con sombra elevada** (S) — Al coger un post en el calendario, se eleva con sombra mayor y ligera rotación.
48. **Hoy marcado con burbuja** (S) — El día de hoy dentro de una burbuja de cristal con reflejo.
49. **Racha de días como gotas en fila** (S) — Siete gotas en la cabecera de Tareas que se llenan según los días con algo hecho.
50. **Posponer con reloj que gira** (S) — Las manecillas giran hasta la nueva hora al posponer.

## Notas, captura y búsqueda
51. ⭐ **Botón + que se convierte en el formulario** (M) — El botón de captura crece y se transforma en la hoja de captura (morph).
52. **Captura enviada como gota que vuela a la bandeja** (S) — Al guardar, una gota viaja hasta el icono de la bandeja y lo hace botar.
53. **Pendiente sin red con gota en pausa** (S) — Capturas en cola con un icono de gota con reloj que gira lento.
54. **Búsqueda con resultados que flotan** (S) — Los resultados aparecen con un leve ascenso y el término resaltado en azul.
55. **Carpetas que se abren** (S) — Icono de carpeta con tapa animada al entrar.
56. **Modo lectura de nota** (S) — Fondo con menos luces y cristal más opaco para leer textos largos.

## Redes y contenido
57. **Previsualización del post en móvil de cristal** (M) — Marco de teléfono translúcido con la publicación como se verá en Instagram/TikTok.
58. **Estado de publicación como cadena de gotas** (S) — Subiendo → procesando → publicado, con la gota actual palpitando.
59. **Seguidores que suben con contador** (S) — Al refrescar, la cifra rueda dígito a dígito (tipo odómetro).
60. **Mejores horas como mapa de calor de cristal** (M) — Rejilla días × horas con celdas que brillan más donde hay mejor respuesta.
61. **Error de publicación amable** (S) — Tarjeta con Buru preocupado y el mensaje en español, botón «Reintentar» destacado.

## Ajustes y perfil
62. **Selector de color del perfil en gota** (S) — Muestras de color como gotas que se inflan al tocarlas.
63. **Interruptores líquidos** (S) — El círculo del interruptor se estira como gota al cambiar de lado.
64. **Vista previa del tema en vivo** (S) — Al elegir claro/oscuro/sistema, mini-captura del Inicio con transición circular desde el toque.
65. **Avatar con aro de cristal** (S) — Foto de perfil dentro de un aro con reflejo, coherente con Buru.
66. **Ajustes en bloques plegables** (S) — Los cinco bloques se abren con altura animada y la flecha que gira.

## Modo oscuro «Noche»
67. ⭐ **Noche con estrellas muy sutiles** (S) — Puntos de luz al 2 % en el fondo oscuro que titilan lento; sustituyen las luces del claro.
68. **Buru brilla en la oscuridad** (S) — En Noche, sus ojos de luz tienen un halo y él ilumina un poco la tarjeta donde está.
69. **Transición claro→noche al atardecer** (M) — Con «sistema», el cambio de tema funde colores en 800 ms en vez de saltar.
70. **Cristal oscuro con filo cian** (S) — `--glass-hi` en Noche ligeramente cian para separar capas sin bordes duros.

## Onboarding y portada
71. **Portada con Buru que sigue el scroll** (M) — En `/conoce`, Buru baja con la página y cambia de pose en cada paso del Narrative Workflow.
72. **Capturas reales que se montan** (M) — En la portada, las capturas entran como piezas de cristal que encajan.
73. **Preguntas de onboarding como burbujas** (S) — Las opciones aparecen como burbujas que se posan con rebote ligero.
74. **Progreso como gota que se llena** (S) — Igual que la marca: la barra es el interior de Buru.
75. **Paso final con amanecer** (S) — Las luces del fondo se intensifican y Buru aparece en primer plano al terminar.

## Buru en la interfaz
76. ⭐ **Buru con parpadeo y respiración** (M) — Sprite o Lottie con parpadeo aleatorio cada 3–7 s y respiración de 4 s; estático si se reduce el movimiento.
77. **Buru mira hacia lo importante** (M) — Sus ojos se orientan al elemento que señala (botón, cifra).
78. **Buru reacciona al pulsarlo** (S) — Tocarlo hace que se aplaste y rebote (squash & stretch) con una frase aleatoria.
79. **Reflejo de la pantalla en Buru** (L) — El cuerpo de Buru refleja ligeramente el color de la tarjeta que tiene detrás (capa con `mix-blend-mode`).
80. **Tamaños fijos de Buru** (S) — Cuatro tamaños (24, 48, 96, 192 px) con versiones optimizadas; prohibido escalar a mano.
81. **Buru en el icono de la app según el día** (L) — En la PWA no se puede cambiar el icono dinámicamente; alternativa: favicon con Buru durmiendo de noche.

## Microinteracciones generales
82. **Botones que se hunden** (S) — `scale(0.97)` y sombra interior al pulsar en todas las cápsulas.
83. **Toasts que caen como gotas** (S) — Aparecen desde arriba con forma de gota que se aplana a cápsula.
84. **Copiar con destello** (S) — Al copiar una cifra en Red Hat Mono, destello que recorre el texto.
85. **Campos con foco líquido** (S) — El borde de foco se dibuja alrededor del campo en 200 ms en vez de aparecer de golpe.
86. **Errores de formulario con temblor corto** (S) — Sacudida de 3 px y mensaje debajo; nunca solo color.
87. **Pull to refresh con Buru** (S) — Al tirar, Buru se estira hacia abajo y suelta al refrescar.
88. **Scroll con borde de cristal** (S) — Al hacer scroll bajo la barra superior, esta gana desenfoque y sombra gradualmente.
89. **Haptics en Android** (S) — Vibración de 10 ms en completar tarea y marcar pagado.
90. **Tooltips de cristal con flecha suave** (S) — Explicaciones en globo translúcido que aparecen con escala desde la flecha.

## Accesibilidad y rendimiento
91. **Modo «Cristal ligero» manual** (S) — Interruptor en Ajustes para quitar desenfoques en móviles lentos aunque el sistema no lo pida.
92. **Detección de FPS bajos** (M) — Si una animación cae de 40 fps, desactivar `backdrop-filter` automáticamente en esa sesión.
93. **Foco visible de alto contraste** (S) — Aro azul de 2 px + halo blanco que se ve en claro, oscuro y sobre cristal.
94. **Textos alternativos para Buru** (S) — `alt` con la emoción («Buru celebrando») o vacío si es decorativo.
95. **Animaciones con `will-change` medido** (S) — Solo durante la animación, para no gastar memoria en iOS.
96. **Imágenes de Buru en AVIF/WebP con tamaños** (S) — `srcset` para no cargar 512 px donde se ve a 48 px.

## Identidad y detalles
97. **Iconos propios con gota** (M) — Variantes de 6 iconos clave (pedidos, gastos, stock, tareas, contenido, ahorro) con un detalle de gota en el trazo.
98. **Sonidos de la marca** (M) — Kit de cuatro sonidos de agua/cristal (tocar, completar, cobrar, error), muy cortos y opcionales.
99. **Fondos de temporada** (S) — Luces de fondo con tonos de temporada (Navidad dorado suave, verano turquesa) durante una semana.
100. ⭐ **Capturas para compartir con marco Cristal** (M) — Botón «Compartir este número» que genera imagen con fondo de luces, cifra y Buru pequeño.
