# Onboarding y perfiles a medida (plan, 14/12/2026)

Petición: «un onboarding potente y que luego haya la posibilidad de crear diferentes perfiles o negocios con diferentes
cosas, con otro onboarding para personalizarlo a medida de lo que se necesita». BiBuru pasa a ser para pequeños negocios
y creadores de contenido (fusión con Kreo, ver `DECISIONES.md`).

## Dos onboardings

### 1. Al crear la cuenta (una vez, ≈ 90 s)
Una pregunta por pantalla, tarjetas grandes, Buru reacciona a cada respuesta, barra de progreso, «Saltar» siempre visible.
Cada paso se guarda al pulsar: si se cierra la app, se sigue donde se quedó.

1. **Cómo te llamas** (y cómo quieres que te hable Buru).
2. **Para qué vas a usar BiBuru** (se pueden marcar varias): vendo productos · ofrezco servicios · creo contenido ·
   llevo varias marcas o clientes · organizarme yo.
3. **Tu primer perfil**: nombre y tipo (abre el onboarding de perfil, abajo).
4. **Avisos**: hora del resumen diario, horas de silencio, permitir notificaciones (con la explicación de iOS: añadir a pantalla de inicio).
5. **Conectar** (opcional, cada uno se puede hacer luego): Instagram, TikTok, YouTube, Shopify, Claude.
6. **Listo**: Inicio ya montado con los widgets de lo elegido + una lista «Primeros pasos» (3–5 tareas) que Buru va tachando.

### 2. Por cada perfil (negocio, marca, canal o cliente)
Se lanza al crear un perfil nuevo (y desde Ajustes del perfil para rehacerlo).

1. **Nombre, color e icono.**
2. **Tipo** → preselecciona los módulos (tabla de abajo), que se pueden tocar uno a uno.
3. **Módulos**: interruptores con una línea de qué hace cada uno.
4. **Lo que se pregunta según los módulos**:
   - Ventas: dónde vendes (web, en persona, Wallapop/Vinted, por encargo), si cobras al momento o hay deudas.
   - Stock: qué vendes (prendas con talla, productos simples, digital/sin stock).
   - Contenido: redes, cuántas publicaciones a la semana, tono de marca (cercano, divertido, serio…), público, idioma de los textos.
   - Objetivo principal: facturar X € al mes, llegar a X seguidores, publicar X veces por semana → crea el objetivo.
5. **Resumen**: qué se ha creado (widgets del Resumen del perfil, objetivo, categorías de gasto, calendario de contenido inicial).

### Tipos y módulos que encienden

| Tipo                  | Ventas | Stock | Producción | Gastos | Contenido (Kreo) | Redes | Objetivos |
| --------------------- | :----: | :---: | :--------: | :----: | :--------------: | :---: | :-------: |
| Tienda online         |   ✓    |   ✓   |            |   ✓    |        ✓         |   ✓   |     ✓     |
| Tienda física / local |   ✓    |   ✓   |            |   ✓    |                  |   ✓   |     ✓     |
| Ropa personalizada    |   ✓    |   ✓   |     ✓      |   ✓    |        ✓         |   ✓   |     ✓     |
| Servicios             |   ✓    |       |            |   ✓    |                  |       |     ✓     |
| Creador de contenido  |        |       |            |   ✓    |        ✓         |   ✓   |     ✓     |
| Marca personal        |        |       |            |        |        ✓         |   ✓   |     ✓     |
| Agencia (clientes)    |   ✓    |       |            |   ✓    |        ✓         |   ✓   |     ✓     |
| Otro                  |   ✓    |       |            |   ✓    |                  |       |     ✓     |

Tareas, notas, captura, calendario y búsqueda son de la persona, no del perfil: siempre están.
«Producción» (DTF, bolsa, reglas) sigue reservado al dueño para encender (`isOwner`), como hoy.

## Datos (migración aditiva, sin tocar lo que hay)
- `businesses`: `kind text` (tipo), `modules text[]` (módulos encendidos), `onboarded_at timestamptz`, `brand jsonb`
  (tono, público, idioma, frecuencia; lo lee la IA de contenido) y `goal_hint`. Se mantienen `production_enabled` e `is_general`.
- `profiles`: `use_cases text[]`, `onboarding_step text`, `onboarded_at timestamptz`.
- **Al dueño no le cambia nada**: la migración marca las cuentas y negocios existentes como ya hechos (`onboarded_at = now()`)
  y les pone TODOS los módulos que ya usan (si tienen pedidos → ventas; stock → stock; `production_enabled` → producción…).
- Lógica pura en `src/lib/onboarding/` (preselección por tipo, qué preguntas tocan, qué se crea al terminar) con tests.

## La app se adapta
- Barra lateral, barra inferior y «Más»: solo las secciones de los módulos encendidos en algún perfil.
- Pestañas de cada negocio: solo las de sus módulos. Las URL de un módulo apagado redirigen al Resumen del perfil (como «quitar»).
- Selector de perfil arriba (como los proyectos de Kreo) para filtrar Inicio, Contenido y Redes por perfil.
- Los widgets de Inicio que dependen de un módulo apagado no se ofrecen.

## Orden de trabajo
1. Marca Buru y tema de cristal en toda la app (la base visual del onboarding).
2. Migración + lógica pura + tests.
3. Onboarding de perfil (sirve también para «Nuevo negocio»).
4. Onboarding de cuenta + «Primeros pasos».
5. Navegación y pestañas según módulos.
6. Módulo Contenido con lo de Kreo (YouTube, aprobación, límites, mejores horas, estudio de IA…).
