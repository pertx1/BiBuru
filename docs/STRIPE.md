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
- URL: `https://bi-buru.vercel.app/api/stripe/webhook`
- Versión de la API: **2024-06-20** (la que fija la app; el webhook entiende también la forma de 2025).
- Eventos: `checkout.session.completed`, `checkout.session.expired`, `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`,
  `customer.subscription.resumed`, `customer.subscription.trial_will_end`, `invoice.paid`, `charge.refunded`,
  `checkout.session.async_payment_succeeded` (comisión del tablón pagada con un método que tarda).
- Copia el «secreto de firma» (`whsec_…`) en `STRIPE_WEBHOOK_SECRET`.

La ruta comprueba la firma (HMAC, 5 min de margen), apunta cada evento en `stripe_events` (idempotente: un evento repetido no
hace nada) y, si algo falla, responde 500 para que Stripe lo reintente.

## 6. Variables en Vercel (Settings › Environment Variables)
| Variable | Qué es |
| --- | --- |
| `STRIPE_SECRET_KEY` | Clave secreta (`sk_live_…`; en pruebas `sk_test_…`). Solo servidor. **Es el interruptor de la facturación** (`billingLive()`): sin ella nadie tiene límites, muros ni anuncios; al ponerla se activan solos. |
| `STRIPE_WEBHOOK_SECRET` | Secreto del webhook (`whsec_…`). |
| `STRIPE_PRICE_{BASICO,PRO,MAX}_{MONTH,YEAR}` | Los 6 ids de precio. |
| `STRIPE_COUPON_FOUNDER` | Id del cupón Fundador (opcional). |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya existe (la usan el webhook y los paneles del dueño). |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Opcional, `ca-pub-…`. Sin ella no hay AdSense (y la CSP no abre Google). `NEXT_PUBLIC_ADSENSE_SLOT` opcional. |

Vuelve a desplegar tras ponerlas. `STRIPE_API_TEST_BASE` solo existe para pruebas locales y se ignora en Vercel.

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
  su link in bio ni su media kit y no se crea la colaboración. Sin `STRIPE_SECRET_KEY` se acepta como siempre, sin comisión.
- Si la marca rechaza después de pagar (no debería pasar: al pagar ya queda aceptada) o paga una sesión caducada, el webhook lo deja
  en el registro: la devolución se hace a mano desde el panel de Stripe. Total cobrado en /ofertas/moderar.

## Cómo decide la app el plan (`getEntitlements()`)
1. Dueño (`OWNER_EMAILS`) = Max gratis, sin anuncios ni muros.
2. Suscripción viva (`active`, `trialing` o `past_due` mientras Stripe reintenta) = su plan.
3. Prueba con tarjeta (suscripción `trialing` de Stripe) = su plan. Las pruebas antiguas sin tarjeta (quien empezaba de cero o
   el mes de afiliado) que sigan en marcha cuentan como Max hasta su fecha; ya no se crean nuevas.
4. Si no, Gratis (con los límites de `PLAN_LIMITS` y anuncios).

## Afiliados
- Enlace `https://bi-buru.vercel.app/r/<código>`: cookie 60 días y a crear la cuenta; al entrar, el proxy registra quién la trajo.
- Comisión: `AFFILIATE_COMMISSION_BP` (o el % que fije el dueño) de cada factura pagada, solo durante los
  `AFFILIATE_COMMISSION_MONTHS` primeros meses desde el primer pago de cada referido. Reembolso total = anulada.
- Los pagos a afiliados se hacen **a mano** (Bizum o transferencia) desde /afiliados › Gestión › «Marcar pagado», hasta que
  haya Stripe Connect.
