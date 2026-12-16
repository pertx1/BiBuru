# Pagos con Stripe (suscripciones en la web)

BiBuru cobra los planes en la web con Stripe Checkout (no hay App Store). **Sin claves de Stripe la app funciona igual**: los
botones de pagar dicen «Muy pronto», la tabla de precios se ve y no falla nada. Los precios, la oferta Fundador, los días de
prueba y la comisión de afiliados salen SIEMPRE de `src/lib/billing/plans.ts` (`PLANS`, `FOUNDER`, `AFFILIATE_*`): lo que crees en
Stripe tiene que coincidir con lo que diga ese archivo.

> **La cuenta de Stripe va a nombre de una persona adulta** (padre o madre): es quien firma el contrato con Stripe, recibe los
> pagos en su cuenta bancaria y responde de la facturación. Hazlo con sus datos y su DNI.

## 1. Crear la cuenta
1. https://dashboard.stripe.com/register con el correo de la persona adulta. País: España. Moneda: EUR.
2. Completa «Activar pagos» (datos de la persona, actividad, IBAN). Mientras tanto puedes probar todo en **modo de prueba**.
3. Ajustes › Facturación › Facturas: activa el envío de facturas y recibos por correo.
4. Ajustes › Impuestos: los precios de `PLANS` llevan **IVA incluido**. Crea los precios como «impuesto incluido» si activas Stripe Tax.

## 2. Productos y precios (6 precios)
Catálogo de productos › «Añadir producto», uno por plan de pago. Cada producto con **dos precios recurrentes** en EUR:

| Producto | Precio mensual | Precio anual | Variables |
| --- | --- | --- | --- |
| BiBuru Básico | `PLANS.basico.monthCents` | `PLANS.basico.yearCents` | `STRIPE_PRICE_BASICO_MONTH`, `STRIPE_PRICE_BASICO_YEAR` |
| BiBuru Pro | `PLANS.pro.monthCents` | `PLANS.pro.yearCents` | `STRIPE_PRICE_PRO_MONTH`, `STRIPE_PRICE_PRO_YEAR` |
| BiBuru Max | `PLANS.max.monthCents` | `PLANS.max.yearCents` | `STRIPE_PRICE_MAX_MONTH`, `STRIPE_PRICE_MAX_YEAR` |

(Los importes están en céntimos en `plans.ts`: 699 = 6,99 €.) Copia el id de cada precio (`price_…`) en su variable.
Un plan sin su precio sale como «Muy pronto»; se pueden activar de uno en uno.

## 3. Oferta Fundador (cupón)
Catálogo de productos › Cupones › «Nuevo»:
- Tipo: porcentaje, `FOUNDER.percentOff` % (40).
- Duración: **«Varios meses» = 12** (el primer año).
- Sin límite de usos en Stripe: **las plazas (`FOUNDER.seats` = 100) las cuenta la base de datos** de forma atómica
  (`claim_founder_seat`), una por persona; si alguien abre el pago y no paga, su plaza se libera sola cuando Stripe avisa
  de que el pago caducó (24 h).
- Solo se aplica con pago **anual** (`FOUNDER.interval`). Con el cupón no se pueden meter códigos promocionales en ese pago.

Variable: `STRIPE_COUPON_FOUNDER=<id del cupón>`. Sin ella no hay oferta Fundador (ni banda en /planes y /precios).

## 4. Portal del cliente
Ajustes › Facturación › Portal del cliente: actívalo y permite **cancelar** (al final del periodo; durante la prueba, cancelar = no se cobra nada), **cambiar de plan**
(entre los 6 precios de arriba), actualizar la tarjeta y ver facturas. Pon el enlace a `/privacidad` y `/terminos`.

## 5. Webhook
Desarrolladores › Webhooks › «Añadir destino»:
- URL: `https://www.biburu.app/api/stripe/webhook`
- Versión de la API: **2024-06-20** (la que fija la app; el webhook entiende también la forma de 2025).
- Eventos: `checkout.session.completed`, `checkout.session.expired`, `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`,
  `customer.subscription.resumed`, `customer.subscription.trial_will_end`, `invoice.paid`, `invoice.payment_failed`,
  `charge.succeeded` (huella de la tarjeta, antifraude de afiliados), `charge.refunded`, `charge.dispute.created`,
  `checkout.session.async_payment_succeeded` (comisión del tablón o recarga del Estudio IA pagadas con un método que tarda) y, solo con Connect
  (`STRIPE_CONNECT=1`), `account.updated`.
- Si ya tenías el webhook creado: **añade** `invoice.payment_failed`, `charge.succeeded`, `charge.dispute.created` y
  (con Connect) `account.updated`; `customer.subscription.deleted` y `charge.refunded` ya estaban.
- Copia el «secreto de firma» (`whsec_…`) en `STRIPE_WEBHOOK_SECRET`.

La ruta comprueba la firma (HMAC, 5 min de margen), apunta cada evento en `stripe_events` (idempotente: un evento repetido no
hace nada) y, si algo falla, responde 500 para que Stripe lo reintente.

## 6. Variables en Vercel (Settings › Environment Variables)
| Variable | Qué es |
| --- | --- |
| `STRIPE_SECRET_KEY` | Clave secreta (`sk_live_…`; en pruebas `sk_test_…`). Solo servidor. Sin ella no se puede cobrar (`canCharge()`). Ya **no** es el interruptor: los planes se aplican desde el prelanzamiento y el cobro empieza al lanzar (ver «Cómo lanzar»). |
| `STRIPE_WEBHOOK_SECRET` | Secreto del webhook (`whsec_…`). |
| `STRIPE_PRICE_{BASICO,PRO,MAX}_{MONTH,YEAR}` | Los 6 ids de precio. |
| `STRIPE_COUPON_FOUNDER` | Id del cupón Fundador (opcional). |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya existe (la usan el webhook y los paneles del dueño). |
| `RESEND_API_KEY` | Clave de Resend (`re_…`) para los correos automáticos. Sin ella no sale ningún correo y nada falla. Ver «Correo». |
| `EMAIL_FROM` | Remitente, p. ej. `biburu <hola@tudominio.es>` (dominio verificado en Resend). Obligatoria junto a la clave. |
| `EMAIL_REPLY_TO` | Opcional: a dónde van las respuestas. |
| `EMAIL_UNSUB_SECRET` | Opcional: secreto de los enlaces de baja (si falta se usa `CRON_SECRET`). Cambiarlo invalida los enlaces ya enviados. |
| `EMAIL_DAILY_LIMIT` / `EMAIL_MONTHLY_LIMIT` | Opcionales: 100 y 3.000 por defecto (plan gratis de Resend). Súbelos si cambias de plan. |
| `EMAIL_PROVIDER=brevo` + `BREVO_API_KEY` | Opcional: Brevo en vez de Resend (300/día gratis; pon `EMAIL_DAILY_LIMIT=300`). |
| `STRIPE_CONNECT` | Opcional, `1` = pagos a afiliados por transferencia (Stripe Connect). Sin ella, solo saldo en su suscripción. |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Opcional, `ca-pub-…`. Sin ella no hay AdSense (y la CSP no abre Google). `NEXT_PUBLIC_ADSENSE_SLOT` opcional. |

Vuelve a desplegar tras ponerlas. `STRIPE_API_TEST_BASE` y `EMAIL_TEST_BASE` solo existen para pruebas locales y se ignora en Vercel.

## Cómo lanzar
La app tiene tres modos que elige el dueño en **/lanzamiento** (Más › Lanzamiento), sin volver a desplegar:
- **Prelanzamiento** (por defecto): los planes se aplican (Gratis con sus límites para todos menos el dueño), pero no se puede pagar.
  Cada botón de mejora dice «Lanzamos el dd/mm/aaaa» y apunta a la lista de espera. Sin AdSense; los anuncios propios sí. El tablón de marcas acepta sin comisión.
- **Lanzado**: se cobra. Llega solo cuando hay `STRIPE_SECRET_KEY` **y** pasa la fecha de lanzamiento, o al pulsar «Lanzar ahora» (con la clave puesta).
- **Todo incluido**: como antes de cobrar, sin límites para nadie. Solo para volver atrás.

Pasos:
1. Haz los pasos 1–6 de arriba (cuenta, 6 precios, cupón `STRIPE_COUPON_FOUNDER`, portal, webhook y variables) y vuelve a desplegar. Con la clave puesta
   la app sigue en prelanzamiento hasta la fecha: nada se cobra antes.
2. En /lanzamiento, «Antes de lanzar» debe salir todo en verde (clave, webhook, los 6 precios, clave de servicio de Supabase y de Gemini; solo dice si existen).
3. Elige día y hora (hora de Madrid) y guarda: las landings, /precios y la app enseñan la cuenta atrás. Sin fecha dicen «Muy pronto».
4. El día llega solo a esa hora. Si quieres adelantarlo, «Lanzar ahora» (pide confirmación).
5. Con el correo configurado (ver «Correo»), la lista recibe sola la cuenta atrás (3 días antes; antes si la lista no cabe en el tope diario) y el correo
   del día del lanzamiento. Además cada cuenta apuntada recibe un aviso push (una vez). El CSV de /lanzamiento sigue ahí por si quieres escribir tú.
6. Precio fundador: las 72 h siguientes al lanzamiento el cupón es solo para los 100 primeros de la lista (se comprueba por cuenta o correo en el Checkout);
   después, para cualquiera mientras queden plazas (`claim_founder_seat`). Las 100 plazas del cupón son las mismas.

Volver atrás: elige «Prelanzamiento» (deja de vender, las suscripciones ya hechas siguen) o «Todo incluido». Quitar la clave de Stripe vuelve a prelanzamiento.

## 7. Probar en modo de prueba
1. Pon las claves `sk_test_…`, los precios de prueba y el webhook de prueba.
2. /planes → «Elegir Max» → tarjeta `4242 4242 4242 4242`, cualquier fecha futura y CVC.
3. Vuelve a /planes: «¡Gracias!»; en segundos Ajustes › Tu plan dice Max y «Se renueva el …».
4. «Gestionar suscripción» abre el portal; cancela y comprueba «Cancelado: sigues con Max hasta el …».
5. Reembolsa el pago desde el panel de Stripe: la comisión de afiliado (si la había) pasa a anulada.
6. Con otra cuenta: «Empezar 15 días gratis» → Checkout pide tarjeta y dice «15 días gratis»; Ajustes › Tu plan dice «El dd/mm/aaaa se cobran X €».
   Con el reloj de pruebas de Stripe (Test clocks) avanza 13 días: sale el aviso en la app y el push; avanza 2 más y se cobra la primera factura.
7. Tablón: con una cuenta de marca aprobada, acepta una solicitud → «Aceptar y pagar X €» → paga con `4242…` → la solicitud pasa a «Aceptada».

## Prueba gratis con tarjeta (15 días)
- Solo al elegir un plan de pago, por Checkout: `subscription_data.trial_period_days = 15` (`PAID_TRIAL_DAYS`; 30 = `AFFILIATE_FREE_DAYS`
  si llegó por un afiliado), `payment_method_collection = always` y `trial_settings.end_behavior.missing_payment_method = cancel`.
  Stripe cobra solo al acabar. No hay que configurar nada en los productos: la prueba la pone la app en cada pago.
- Una prueba por persona: el webhook marca `billing_state.paid_trial_used_at` en cuanto llega una suscripción con `trial_end`;
  quien ya tuvo una suscripción o una prueba no ve la oferta (`trialOfferDays`).
- El plan Gratis no pide tarjeta. Las pruebas automáticas de 30 días de antes ya no se dan a cuentas nuevas; las que estaban en marcha
  terminan en su fecha.
- Aviso 2 días antes del primer cobro: push desde `/api/cron/reminders` (clave `trial-end:<suscripción>:<día>` en `notification_log`,
  respeta las horas de silencio) y una banda en la app. Stripe además puede mandar su propio correo: Ajustes › Facturación ›
  Suscripciones y correos › «Enviar recordatorio antes de que acabe la prueba» (recomendado, es gratis).

## Comisión del tablón de marcas (10 %)
- Al aceptar a una creadora, la marca paga a biburu el 10 % de lo que paga a la creadora (`MARKETPLACE_FEE_BP`), mínimo 5 €
  (`MARKETPLACE_FEE_MIN_CENTS`; también para ofertas solo de producto). La creadora cobra directamente de la marca.
- Pago único por Checkout (`mode = payment`) con `price_data`: **no hace falta crear producto ni precio en Stripe**.
- Hasta que el webhook confirma el pago la solicitud está «aceptada · falta el pago de la marca»: no se avisa a la creadora, no se ve
  su link in bio ni su media kit y no se crea la colaboración. En prelanzamiento (y en «Todo incluido») se acepta como siempre, sin comisión.
- Si la marca rechaza después de pagar (no debería pasar: al pagar ya queda aceptada) o paga una sesión caducada, el webhook lo deja
  en el registro: la devolución se hace a mano desde el panel de Stripe. Total cobrado en /ofertas/moderar.

## Cómo decide la app el plan (`getEntitlements()`)
1. Dueño (`OWNER_EMAILS`) = Max gratis, sin anuncios ni muros.
2. Suscripción viva (`active`, `trialing` o `past_due` mientras Stripe reintenta) = su plan.
3. Prueba con tarjeta (suscripción `trialing` de Stripe) = su plan. Las pruebas antiguas sin tarjeta (quien empezaba de cero o
   el mes de afiliado) que sigan en marcha cuentan como Max hasta su fecha; ya no se crean nuevas.
4. Si no, Gratis (con los límites de `PLAN_LIMITS` y anuncios).

## Afiliados (automático)
- Alta al instante en /afiliados («Activar mi enlace»): no hay aprobación. El dueño puede **pausar** a alguien (o cambiar su %) en /afiliados › Gestión.
- Enlace `https://www.biburu.app/r/<código>`: cookie 60 días y a crear la cuenta; al entrar, el proxy registra quién la trajo.
- Antifraude: no cuenta registrarse a uno mismo (misma cuenta, mismo correo normalizado —sin `+etiqueta` y sin puntos en Gmail—, mismo cliente
  de Stripe o misma tarjeta, por la huella de `charge.succeeded`). Se mira al crear la comisión y otra vez al acabar la garantía.
- Comisión: `AFFILIATE_COMMISSION_BP` (o el % que fije el dueño) de cada factura pagada (`invoice.paid`), solo durante los
  `AFFILIATE_COMMISSION_MONTHS` primeros meses desde el primer pago de cada referido.
- Estados: **pendiente** `AFFILIATE_HOLD_DAYS` (30) días → **disponible** (el cron de avisos, cada minuto) → **aplicada** como saldo o **pagada**
  por transferencia. `charge.refunded` (total) o `charge.dispute.created` la **anulan** mientras no se haya abonado; reembolso parcial = se recalcula.
- Cómo se paga, sin nada a mano:
  - Por defecto, **saldo a favor en su propia suscripción de biburu** (`POST /v1/customers/{id}/balance_transactions`, importe negativo): Stripe lo
    descuenta solo de sus próximas facturas. Si aún no tiene plan de pago se acumula hasta que lo tenga.
  - Opcional, **Stripe Connect Express** (`STRIPE_CONNECT=1`): quien quiera dinero crea su cuenta de Stripe desde /afiliados y recibe una transferencia
    al mes a partir de `AFFILIATE_CONNECT_MIN_CENTS` (20 €). Requiere activar Connect en el panel (Connect › Empezar, plataforma, cuentas Express,
    país España) y suscribir el webhook a `account.updated`. **Ojo**: la cuenta de Connect de cada afiliado la abre una persona mayor de edad con su DNI e IBAN.
- Todo es idempotente: cada abono/transferencia lleva `Idempotency-Key` = id del pago (`affiliate_payouts`); un reintento nunca paga dos veces.
- Solo se abona en fase «Lanzado» (`canCharge()`); en prelanzamiento la gente ya se apunta y los registros cuentan.
- Correos al afiliado: nuevo registro con su enlace, comisión ganada, comisiones disponibles, saldo aplicado y transferencia enviada.

## Correo (Resend)
1. Crea una cuenta en https://resend.com (plan gratis: 100 correos/día y 3.000/mes).
2. Domains › «Add domain»: añade tu dominio y pon en tu DNS los registros que te da (SPF, DKIM y, recomendado, DMARC). Hasta que esté
   verificado solo puedes enviar desde `onboarding@resend.dev` **y solo a tu propio correo** (sirve para el botón de prueba, no para la lista).
3. API Keys › «Create API key» con permiso «Sending access». Cópiala en `RESEND_API_KEY` y pon `EMAIL_FROM` (p. ej. `biburu <hola@tudominio.es>`).
4. Vuelve a desplegar. En /lanzamiento › «Correo automático» debe decir «Resend, configurado»; pulsa «Enviar prueba a mi correo».

Qué se envía solo: bienvenida al apuntarse a la lista (con su puesto y enlace), «has subido de puesto» (máx. una vez al día), cuenta atrás y día del
lanzamiento (por tandas dentro del tope diario; se guardan 10 para avisos de cuenta), bienvenida al terminar el onboarding, fin de prueba (2 días antes),
cobro fallido, suscripción cancelada y los de afiliados. Los de marketing llevan «Darte de baja» (`/baja`) y las cabeceras `List-Unsubscribe` de un clic;
los de la cuenta no. Cada correo se apunta antes de enviarse (`email_log`, clave única): nunca sale dos veces; un fallo temporal se reintenta.

## Afiliados
- Enlace `https://bi-buru.vercel.app/r/<código>`: cookie 60 días y a crear la cuenta; al entrar, el proxy registra quién la trajo.
- Comisión: `AFFILIATE_COMMISSION_BP` (o el % que fije el dueño) de cada factura pagada, solo durante los
  `AFFILIATE_COMMISSION_MONTHS` primeros meses desde el primer pago de cada referido. Reembolso total = anulada.
- Los pagos a afiliados se hacen **a mano** (Bizum o transferencia) desde /afiliados › Gestión › «Marcar pagado», hasta que
  haya Stripe Connect.

## Recargas del Estudio IA (créditos)
- Pago único por Checkout (`mode = payment`, `price_data`): **no hace falta crear producto ni precio en Stripe**. Metadatos
  `kind = studio_topup`, `user_id`, `credits`, `pack_cents`. Los mismos eventos de arriba: `checkout.session.completed` (y
  `checkout.session.async_payment_succeeded` si el método tarda). No hay que añadir ningún evento nuevo.
- El webhook llama a `handleStudioTopup` (`src/lib/ai-studio/topup.ts`) → `studio_topup` (security definer): suma una vez por id de
  sesión (único en `studio_ledger.stripe_session_id`); solo con `payment_status = paid` e importe ≥ el del pack.
- Packs (por defecto 4,99 / 9,99 / 19,99 €, IVA incluido) y sus créditos los calcula `packQuote` (`src/lib/ai-studio/pricing.ts`) para dejar
  1–2 € netos tras IVA, la comisión de Stripe (1,5 % + 0,25 €, editable) y un colchón del 5 % sobre el precio del proveedor. Se editan en /estudio/admin.
- Solo con `canCharge()` (lanzado). En prelanzamiento el botón de recarga es la lista de espera; en «Todo incluido» no hay recargas.
- Variables: `FAL_KEY` (clave de fal.ai, solo servidor; sin ella el Estudio sale como «Muy pronto»), `AI_STUDIO_GLOBAL_MONTHLY_CENTS`
  (tope de gasto en fal.ai de todas las cuentas al mes, por defecto 5000 = 50 €). `AI_STUDIO_TEST_BASE` solo pruebas locales (ignorada en Vercel).
- Devoluciones de dinero: a mano desde Stripe (los créditos de una generación fallida vuelven solos; el dinero no).
