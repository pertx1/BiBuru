# Encargo común para las maquetas de ideas (noche del 14 al 15/12/2026)

BiBuru es una PWA en español de España para pequeños negocios y creadores de contenido: pedidos, gastos, stock, tareas, notas,
calendario, objetivos, redes (Instagram/TikTok), contenido, ahorro personal. Mascota: **Buru**, una gota de cristal azul con ojos
de luz (`_compartido/buru.webp`, 512 px, fondo transparente; `buru-128.webp` pequeña). Tema «Cristal»: fondo azul hielo con luces,
tarjetas de cristal (blanco translúcido + reflejo + desenfoque 30 px + filo de luz), azul BiBuru #1951FC como relleno de lo principal
con texto blanco, botones en cápsula, tarjetas de 20 px. Tema oscuro «Noche»: azul noche profundo con el mismo cristal.
Letra Funnel Display (títulos y cifras), Funnel Sans (cuerpo), Red Hat Mono (cifras que se copian). Iconos de trazo fino tipo Lucide
(dibújalos en SVG inline, nada de emojis como iconos). Euros como 1.234,50 €, fechas dd/mm/aaaa.

Reglas:
- Cada maqueta es un HTML autocontenido `NNN-nombre-corto.html` (NNN con 3 cifras) que enlaza `../_compartido/marca.css` y usa
  `../_compartido/buru.webp`. Nada de recursos externos ni de red (ni CDNs ni Google Fonts).
- Todas distintas de verdad: cambia composición, jerarquía, tamaño de Buru, interacción, densidad, claro/oscuro, ritmo. Prohibido
  hacer 50 veces lo mismo con otro color. Nada de degradados morado→azul, ni tarjeta dentro de tarjeta, ni emojis como iconos,
  ni etiquetas en MAYÚSCULAS espaciadas, ni cifras inventadas presentadas como reales (datos de ejemplo verosímiles sí: es una maqueta).
- Textos en español de España, cortos, con la palabra clave resaltada en azul cuando sea título de pregunta.
- Al terminar: `node ../_compartido/render.mjs .` (desde tu carpeta; ancho y alto opcionales) captura cada HTML a JPG y crea `hoja.jpg`.
  Mira `hoja.jpg` y algunas capturas con la herramienta Read, arregla lo roto (texto cortado, scroll horizontal, cosas solapadas) y vuelve a capturar.
- Escribe `LEEME.md` en tu carpeta: una línea por maqueta (número, nombre, la idea en una frase) y al final tus 5 favoritas y por qué.
- No toques nada fuera de tu carpeta. No hagas commits ni push. No uses herramientas que gasten créditos (Higgsfield, ElevenLabs, Canva…)
  ni publiques nada. No pidas confirmaciones: la persona duerme; decide tú con buen criterio.
