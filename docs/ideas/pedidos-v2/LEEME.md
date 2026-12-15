# Pedidos v2 · 30 pantallas nuevas (390×844)

Todas las funciones reales de Pedidos, con 3 versiones de cada una para elegir. 15 en claro (Cristal) y 15 en Noche.
Datos de ejemplo de Akerra (Eguzkilore, Gatazka, Itsasoa, Lauburu; Ane, Jon, Irati, Maialen). Las cifras cuadran entre pantallas
(diciembre: 48 pedidos, 2.140,00 €; te deben 158,50 € entre 4 personas). Capturas con `node ../_compartido/render.mjs .`; vista general en `hoja.jpg`.

| Nº | Función | Versión | Idea |
|---|---|---|---|
| 001 | Lista | Deslizar (claro) | Lista por días; deslizas una fila y aparecen «Cobrar» y «Hecho», como en Tareas. |
| 002 | Lista | Estados (Noche) | 48 pedidos en grande, barra de estados y 5 casillas que filtran; debajo, «Sin hacer» del más antiguo. |
| 003 | Lista | Calendario (claro) | Mes con puntos por pedido (rojo si alguien debe) y el día elegido debajo. |
| 004 | Filtros | Hoja completa (claro) | Todos los filtros en una hoja: estado, pago, fecha y rango, canal, cliente y producto, con «Ver 6 pedidos». |
| 005 | Filtros | Frase (Noche) | Una frase con huecos que se tocan: «Pedidos sin pagar que llegaron por Instagram…», con la URL que se recuerda. |
| 006 | Filtros | Búsqueda con píldoras (claro) | Buscas «gatazka», sugiere productos/clientes, filtros como píldoras quitables y exportar esos resultados a CSV. |
| 007 | Detalle | Ticket (claro) | Ticket con la línea de estados, líneas con prenda/color/talla, lo que descuenta de stock, cobros y deuda. |
| 008 | Detalle | Anillo de cobro (Noche) | Anillo cobrado/debe, estado en 5 botones, lo descontado, «No pagado» y «Cobrar 24,50 €». |
| 009 | Detalle | Historia (claro) | Tres cifras arriba y la línea de tiempo de todo lo que pasó: creado, stock, cobros, hecho, enviado. |
| 010 | Pedido nuevo | Paso a paso (claro) | Tres pasos; la prenda es obligatoria y se marca en rojo si falta; diseño, color, talla, cantidad y precio. |
| 011 | Pedido nuevo | Líneas (Noche) | Cliente, canal y líneas en una pantalla con aviso de stock dentro de la línea y total fijo abajo. |
| 012 | Pedido nuevo | Díselo a Buru (claro) | Escribes o dictas el pedido y Buru lo ordena; tú revisas y guardas (nada sin confirmar). |
| 013 | Apuntar cobro | Hoja (claro) | Importe enorme, Todo / La mitad / Otra cantidad, Bizum / Efectivo / Tarjeta, fecha y cómo quedará. |
| 014 | Apuntar cobro | Deslizar (Noche) | Anillo con lo que se cobra ahora y «Desliza para apuntar» para no cobrar sin querer. |
| 015 | Apuntar cobro | Selector y Deshacer (claro) | El selector de pago de la lista (Pagado / otro cobro / Marcar no pagado) y el aviso con «Deshacer». |
| 016 | Quién me debe | Anillo (Noche) | Anillo por antigüedad (< 7, 7–14, > 14 días) y cada persona con su botón de recordar. |
| 017 | Quién me debe | Buru y recordatorio (claro) | Buru dice quién lleva más; el mensaje de WhatsApp ya escrito, «Enviar» o «Ya me pagó». |
| 018 | Quién me debe | Eje de días (Noche) | Burbujas por persona sobre un eje de días (tamaño = importe) y los pedidos «sin revisar» aparte. |
| 019 | Edición masiva | Barra de acciones (claro) | Casillas y barra flotante: Hechos, Enviados, Pagados o Estado…, con total seleccionado. |
| 020 | Edición masiva | Elegir estado (Noche) | Hoja con los 6 estados en grande para pasar los 5 seleccionados; el stock se ajusta solo. |
| 021 | Edición masiva | Resultado (Noche) | Aviso con anillo de cuenta atrás para Deshacer, los pedidos cambiados resaltados y «Marcarlos pagados». |
| 022 | Producción | Matriz (Noche) | Diseño × talla como mapa de calor con totales y la falta de stock enlazada a su tarea. |
| 023 | Producción | Tallas por diseño (claro) | Anillo 6 de 12; tocas cada talla al terminarla y al final marcas los pedidos como hechos. |
| 024 | Producción | Bolsa (Noche) | Prendas por tipo y color con casillas, lo que tienes y lo que falta, y la tarea «Pedir» creada. |
| 025 | Resumen | Bento (Noche) | Vendido con curva, sin hacer, me deben, web pagados solos, ticket medio, canales y qué estampar. |
| 026 | Resumen | Anillo de estados (claro) | Anillo de los 48 pedidos por estado, Buru, leyenda que filtra y cobrado del mes. |
| 027 | Resumen | Cartera de canales (Noche) | Canales apilados como tarjetas de cartera; Web delante («se cobran solos») y exportar CSV. |
| 028 | Vacío | Sin pedidos (claro) | Buru grande, «Aún no hay pedidos» y qué podrás hacer cuando apuntes el primero. |
| 029 | Éxito | Pedido guardado (Noche) | Buru con confeti, resumen del pedido, cobro, stock descontado y tarea de pedir. |
| 030 | Vacío | Nadie te debe (Noche) | Buru dentro de un anillo verde completo y el último cobro. |

## Mis 5 favoritas
- **002** · la cifra grande y las casillas de estado hacen de filtro y resumen a la vez; muy en la línea del bento Noche que eligió.
- **016** · el anillo Noche que le gustó en Inicio, aplicado a la deuda: se entiende de un vistazo quién urge.
- **022** · la matriz diseño × talla es exactamente lo que se mira al estampar, sin contar a mano.
- **012** · apuntar un pedido hablando es lo más rápido (< 5 s) y Buru tiene un papel útil, no decorativo.
- **027** · la cartera de canales es la más visual y deja claro que la web se cobra sola.
