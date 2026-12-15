# Kreo → BiBuru: inventario y orden para portar (15/12)

Decisión (15/12): Kreo no se lanza aparte; todo lo útil pasa a BiBuru. Kreo vive en el repo `pertx1/pnl`.

## Diferencias de base
- Kreo usa **fal.ai** (imagen, vídeo, Whisper), **Anthropic** (9 agentes de texto) y **ElevenLabs** (voz, música), con créditos (`credit_balances`/`credit_ledger`).
  BiBuru usa Gemini vía `runAi` con tope en euros. Los agentes de texto pasan a Gemini sin coste nuevo; imagen y vídeo necesitan tope propio.
- Un «proyecto» de Kreo = un negocio de BiBuru.
- Conector: BiBuru ya tiene MCP (clave en URL, 35+ herramientas). No hace falta el OAuth de Kreo; sí copiar la política «gastar solo si está activado y con tope diario».

## Funciones (✅ BiBuru ya la tiene · 🟡 a medias · ❌ no)
| Función | BiBuru | Esfuerzo | Riesgo / coste |
|---|---|---|---|
| Mejores horas (patrón por red + historial ponderado) | 🟡 `bestTimes()` | S | ninguno |
| Resumen semanal (programado la semana próxima, fallidas) | 🟡 Revisión | S | ninguno |
| Kit de marca por negocio (tono, público, colores, logo) | ❌ | S | ninguno; requisito de toda la IA |
| Textos de publicación con IA (Guionista) | ❌ | S | Gemini, barato |
| Mi agenda (bloques, huecos libres) | 🟡 calendario | M | ninguno |
| «Planifica mi tiempo» (propone, la persona acepta) | ❌ | M | ninguno |
| Borradores desde Claude + aprobación + límite diario por cuenta | 🟡 | S/M | ninguno |
| Opciones de TikTok de las Content Sharing Guidelines | ❌ | S/M | requisito de la auditoría de TikTok |
| Búsqueda de productos (Ad Library, puntuación, margen, Cazador) | ❌ | M | token personal de Meta con identidad verificada |
| Ganchos, «crear parecido», plantillas, series | 🟡 Favoritos | S/M | ninguno |
| Crear imágenes con IA | ❌ | M | ≈0,04 $/imagen; tope propio |
| Estrategia, hoja de ruta, planificador de borradores, calentamiento | 🟡 objetivos/tareas | M | ninguno |
| Publicar en YouTube (subida directa navegador → YouTube) | 🟡 OAuth de solo lectura | M/L | verificación de Google; sin ella el permiso caduca cada 7 días |
| Análisis de competencia | ❌ | M/L | Meta: Facebook Login + App Review; YouTube: 30 días; sin TikTok |
| Vídeo con IA | ❌ | M/L | 0,35–0,70 $ por clip de Kling |
| Voz y música (ElevenLabs) | ❌ | S/M | cuota fija mensual |
| Clipper (vídeo largo → shorts) | ❌ | L | coste por minuto, colas largas |
| Informes PDF, Shopify, equipo y roles, 2FA, centro de avisos | ❌/🟡 | S–L | solo si hay necesidad |
| Publicación programada, calendario, estadísticas, Inicio, conector | ✅ | — | — |

## No portar
Bandeja de mensajes y comentarios (quitada a petición y la de más riesgo de auditoría), facturación y créditos con Stripe (hasta decidir precio), afiliados, web pública de Kreo.

## Orden recomendado
1. Mejores horas completas + `get_best_times` en el conector.
2. Resumen semanal ampliado en Revisión.
3. Kit de marca + textos con IA en Publicar.
4. Mi agenda + «Planifica mi tiempo» (+ herramientas del conector).
5. Borradores desde Claude, aprobación, límite diario y opciones de TikTok.
6. Búsqueda de productos.
7. Ganchos, «crear parecido», plantillas y series.
8. Imágenes con IA con tope propio (+ `generate_image` con interruptor de gasto).
9. Estrategia, hoja de ruta, planificador y calentamiento.
10. YouTube (empezar la verificación de Google ya, en paralelo).
11. Competencia (YouTube primero).
12. Vídeo, voz y música con IA.
13. Clipper, PDF, Shopify, equipo: bajo demanda.

Detalle con rutas y tablas de Kreo: ver el informe del 15/12 en el chat del socio; fuentes en `pertx1/pnl` (`src/lib/mcp/server.ts`, `src/inngest`, `src/lib/agenda/core.ts`, `src/lib/analytics/best-time.ts`).
