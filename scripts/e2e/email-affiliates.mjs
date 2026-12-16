// Correo automático y afiliados automáticos, de punta a punta, con un Resend falso y el Stripe falso.
// Uso (con flock /tmp/biburu-e2e.lock): node scripts/e2e/fake-email.mjs & node scripts/e2e/fake-stripe.mjs &
//   y la app levantada con up.sh y además: OWNER_EMAILS=dueno@example.com STRIPE_SECRET_KEY=sk_test_e2e STRIPE_WEBHOOK_SECRET=whsec_e2e
//   STRIPE_PRICE_*=price_* STRIPE_API_TEST_BASE=http://localhost:9800 RESEND_API_KEY=re_test EMAIL_FROM="biburu <hola@example.com>"
//   EMAIL_TEST_BASE=http://localhost:9900 APP_URL=http://localhost:3100 EMAIL_SEND_GAP_MS=0; market-seed.sql cargado.
//   SHOTS=<carpeta> node scripts/e2e/email-affiliates.mjs
// Cubre: apuntarse → bienvenida; baja (página y un clic); cuenta atrás y lanzamiento por el cron; afiliado al instante;
// referido paga → comisión pendiente → disponible → saldo aplicado en Stripe; reembolso → anulada.
import crypto from "node:crypto";
import fs from "node:fs";
import { execSync } from "node:child_process";
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";

const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/email-affiliates-shots";
const STRIPE = "http://localhost:9800";
const MAIL = "http://localhost:9900";
const WHSEC = "whsec_e2e";
fs.mkdirSync(shots, { recursive: true });
const sql = (q) => execSync(`psql -h localhost -U postgres -d biburu_test -Atc "${q.replace(/"/g, '\\"')}"`, { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const uid = (email) => sql(`select id from auth.users where email='${email}'`);
const fail = (m) => { console.error("FALLO:", m); process.exitCode = 1; };
const ok = (c, m) => (c ? console.log("ok:", m) : fail(m));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mails = async () => (await fetch(MAIL + "/__log")).json();
const stripeLog = async () => (await fetch(STRIPE + "/__log")).json();
/** Espera a que llegue un correo que cumpla `pred` (los envíos van con after(): justo después de responder). */
async function waitMail(pred, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const m = (await mails()).find(pred);
    if (m) return m;
    await sleep(300);
  }
  return null;
}
const cron = async () => {
  const r = await fetch(base + "/api/cron/reminders", { method: "POST", headers: { Authorization: "Bearer test-cron-secret-0123456789abcdef" } });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
async function webhook(event) {
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", WHSEC).update(`${t}.${body}`).digest("hex");
  const r = await fetch(base + "/api/stripe/webhook", { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function as(email) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
  if (email) await ctx.addCookies([sessionCookie(uid(email), email)]);
  return ctx.newPage();
}
let n = 0;
async function shot(page, name, path, { full = true } = {}) {
  if (path) await page.goto(base + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) fail(`${name}: desplazamiento horizontal de ${overflow}px`);
  const file = `${shots}/${String(++n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: file, fullPage: full });
  console.log("captura", file);
}
const text = (page) => page.evaluate(() => document.body.innerText);

sql(`update profiles set onboarding = coalesce(onboarding, '{}'::jsonb) || '{"tour_done": true}'::jsonb`);
sql(`update billing_settings set owner_ids = array[(select id from auth.users where email='dueno@example.com')]`);
await fetch(MAIL + "/__log", { method: "DELETE" });

// ------------------------------------------------------------------ prelanzamiento, fecha dentro de 2 días: apuntarse → bienvenida
const launchAt = new Date(Date.now() + 2 * 86400_000).toISOString();
ok(setLaunchMode("prelaunch", { stripe: true, launchAt }) === "prelaunch", "prelanzamiento con fecha");
const pub = await as(null);
await pub.goto(base + "/lista", { waitUntil: "load" });
await pub.fill("#wl-email", "Nueva.Persona@Example.com");
await pub.waitForTimeout(2200);
await pub.getByRole("button", { name: "Apuntarme a la lista" }).click();
await pub.getByText("¡Estás dentro!").waitFor({ timeout: 10000 });
const welcome = await waitMail((m) => m.to?.[0] === "nueva.persona@example.com" && /lista/i.test(m.subject));
ok(!!welcome, `bienvenida a la lista enviada («${welcome?.subject}»)`);
ok(welcome && /nº \d+/.test(welcome.text) && welcome.html.includes("/lista?ref="), "la bienvenida trae el puesto y el enlace para invitar");
ok(welcome?.headers?.["List-Unsubscribe"]?.includes("/api/email/baja?t=") && welcome?.headers?.["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click", "marketing: cabeceras List-Unsubscribe (un clic)");
ok(welcome?.idempotencyKey, "envío con Idempotency-Key");
ok(sql("select status from email_log where to_email='nueva.persona@example.com' and template='waitlist-welcome'") === "sent", "email_log: enviado");

// ------------------------------------------------------------------ baja: página con confirmación y un clic (RFC 8058)
const bajaUrl = welcome?.html.match(/href="([^"]*\/baja\?t=[^"]+)"/)?.[1]?.replace(/&amp;/g, "&");
ok(!!bajaUrl, "enlace «Darte de baja» en el pie");
const bajaPath = bajaUrl ? new URL(bajaUrl).pathname + new URL(bajaUrl).search : "/baja";
await shot(pub, "baja", bajaPath);
ok((await text(pub)).includes("nu***@ex***.com"), "/baja enseña el correo enmascarado");
await pub.getByRole("button", { name: "Darme de baja" }).click();
await pub.getByText("Baja guardada.").waitFor({ timeout: 10000 });
ok(sql("select reason from email_suppressions where email='nueva.persona@example.com'") === "unsubscribe", "baja guardada");
await shot(pub, "baja-hecha", null);
await pub.getByRole("button", { name: "Volver a recibirlos" }).click();
await pub.getByText("Hecho: vuelves a recibirlos.").waitFor({ timeout: 10000 });
ok(sql("select count(*) from email_suppressions where email='nueva.persona@example.com'") === "0", "volver a recibirlos");
const oneClick = welcome?.headers?.["List-Unsubscribe"]?.match(/<(http[^>]*\/api\/email\/baja\?t=[^>]+)>/)?.[1];
const oc = await fetch(oneClick, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" });
ok(oc.status === 200 && sql("select count(*) from email_suppressions where email='nueva.persona@example.com'") === "1", "baja con un clic (POST)");
const bad = await fetch(base + "/api/email/baja?t=nope.nope", { method: "POST" });
ok(bad.status === 400, `token falso rechazado (${bad.status})`);
sql("delete from email_suppressions where email='nueva.persona@example.com'");

// ------------------------------------------------------------------ cuenta atrás (3 días antes) por el cron
const total = Number(sql("select count(*) from waitlist"));
const c1 = await cron();
ok(c1.status === 200, "cron de avisos");
const countdown = await waitMail((m) => m.to?.[0] === "nueva.persona@example.com" && /biburu abre el/.test(m.subject));
ok(!!countdown, `cuenta atrás enviada («${countdown?.subject}»)`);
ok(countdown && /precio fundador/i.test(countdown.text) && /72 h/.test(countdown.text), "cuenta atrás: precio fundador y 72 h");
ok(Number(sql("select count(*) from email_log where template='launch-countdown'")) === total, `cuenta atrás a toda la lista (${total})`);
await cron();
ok(Number(sql("select count(*) from email_log where template='launch-countdown'")) === total, "repetir el cron no duplica");

// ------------------------------------------------------------------ lanzamiento → correo
ok(setLaunchMode("live", { stripe: true, launchAt: new Date(Date.now() - 60_000).toISOString() }) === "live", "lanzado");
await cron();
const launch = await waitMail((m) => m.to?.[0] === "nueva.persona@example.com" && /ya está aquí/.test(m.subject));
ok(!!launch, `correo de lanzamiento («${launch?.subject}»)`);
ok(Number(sql("select count(*) from email_log where template='launch-day' and status='sent'")) === total, "lanzamiento a toda la lista");

// ------------------------------------------------------------------ afiliado al instante
const YO = uid("yo@example.com");
const yo = await as("yo@example.com");
await yo.goto(base + "/afiliados", { waitUntil: "load" });
await yo.getByRole("button", { name: "Activar mi enlace" }).click();
await yo.getByRole("button", { name: "Copiar enlace" }).waitFor({ timeout: 10000 });
ok(sql(`select status from affiliates where user_id='${YO}'`) === "approved", "afiliado activo al instante (sin aprobación)");
const code = sql(`select code from affiliates where user_id='${YO}'`);
// yo paga su propia suscripción (ahí va el saldo).
const now = Math.floor(Date.now() / 1000);
const subOf = (id, user, customer) => ({ id, object: "subscription", status: "active", customer, current_period_end: now + 30 * 86400, cancel_at_period_end: false,
  metadata: { user_id: user, plan: "pro", interval: "month", founder: "0" }, items: { data: [{ price: { id: "price_pro_m", recurring: { interval: "month" } } }] } });
ok((await webhook({ id: "evt_aff_sub_yo", type: "customer.subscription.created", data: { object: subOf("sub_yo", YO, "cus_yo") } })).status === 200, "suscripción del afiliado");

// Referida: cuenta nueva que llega por /r/<código>.
sql("insert into auth.users (email) values ('referida@example.com') on conflict do nothing");
sql("update profiles set onboarded_at = now(), onboarding = coalesce(onboarding, '{}'::jsonb) || '{\"tour_done\": true}'::jsonb where onboarded_at is null");
const REF = uid("referida@example.com");
const refPage = await as("referida@example.com");
await refPage.goto(`${base}/r/${code}`, { waitUntil: "load" });
await refPage.goto(base + "/tareas", { waitUntil: "load" });
ok(sql(`select count(*) from referrals where referred_user_id='${REF}'`) === "1", "referida registrada con el enlace");
const refMail = await (async () => { await cron(); return waitMail((m) => m.to?.[0] === "yo@example.com" && /alguien/i.test(m.subject + m.text) && /enlace/i.test(m.text)); })();
ok(!!refMail, `correo «nueva persona con tu enlace» («${refMail?.subject}»)`);

// La referida paga → comisión pendiente (30 días).
ok((await webhook({ id: "evt_aff_sub_ref", type: "customer.subscription.created", data: { object: subOf("sub_ref", REF, "cus_ref") } })).status === 200, "suscripción de la referida");
const invoice = (id, charge) => ({ id, object: "invoice", customer: "cus_ref", subscription: "sub_ref", amount_paid: 1000, currency: "eur", charge, payment_intent: `pi_${charge}`, status_transitions: { paid_at: Math.floor(Date.now() / 1000) } });
ok((await webhook({ id: "evt_inv_1", type: "invoice.paid", data: { object: invoice("in_aff_1", "ch_aff_1") } })).status === 200, "factura pagada");
const c = sql("select status || '|' || commission_cents || '|' || (available_at::date - paid_on::date) from affiliate_commissions where stripe_invoice_id='in_aff_1'").split("|");
ok(c[0] === "pending" && Number(c[1]) > 0 && c[2] === "30", `comisión pendiente ${c[1]} céntimos, disponible a los 30 días`);
const earned = await waitMail((m) => m.to?.[0] === "yo@example.com" && /comisión/i.test(m.subject));
ok(!!earned, `correo «comisión» («${earned?.subject}»)`);
ok(earned && !earned.headers?.["List-Unsubscribe"], "correo de cuenta: sin cabeceras de baja");

// Pasa la garantía → disponible → saldo a favor en Stripe.
sql("update affiliate_commissions set available_at = now() - interval '1 minute' where stripe_invoice_id='in_aff_1'");
const c2 = await cron();
ok(c2.status === 200 && c2.body.affiliates?.credited === 1, `cron: saldo aplicado (${JSON.stringify(c2.body.affiliates)})`);
ok(sql("select status from affiliate_commissions where stripe_invoice_id='in_aff_1'") === "applied", "comisión «aplicada como saldo»");
const credit = (await stripeLog()).find((l) => l.path === "/v1/customers/cus_yo/balance_transactions");
ok(credit && Number(credit.params.amount) === -Number(c[1]) && credit.params.currency === "eur", `Stripe: saldo de ${credit?.params.amount} en el cliente del afiliado`);
ok(sql(`select status || '|' || method from affiliate_payouts where affiliate_id=(select id from affiliates where user_id='${YO}')`) === "done|credit", "pago registrado (saldo)");
const creditMail = await waitMail((m) => m.to?.[0] === "yo@example.com" && /saldo/i.test(m.subject));
ok(!!creditMail, `correo «saldo aplicado» («${creditMail?.subject}»)`);
await cron();
ok((await stripeLog()).filter((l) => l.path === "/v1/customers/cus_yo/balance_transactions").length === 1, "repetir el cron no abona dos veces");

// Segunda factura y reembolso → anulada.
await webhook({ id: "evt_inv_2", type: "invoice.paid", data: { object: invoice("in_aff_2", "ch_aff_2") } });
ok(sql("select status from affiliate_commissions where stripe_invoice_id='in_aff_2'") === "pending", "segunda comisión pendiente");
const rf = await webhook({ id: "evt_refund_2", type: "charge.refunded", data: { object: { id: "ch_aff_2", object: "charge", invoice: "in_aff_2", payment_intent: "pi_ch_aff_2", amount_refunded: 1000 } } });
ok(rf.status === 200, "webhook de reembolso");
ok(sql("select status || '|' || void_reason from affiliate_commissions where stripe_invoice_id='in_aff_2'") === "void|refund", "reembolso: comisión anulada");

await shot(yo, "afiliados", "/afiliados");
const aff = await text(yo);
ok(/Aplicada como saldo/.test(aff) && /Anulada/.test(aff), "/afiliados: estados de las comisiones");

// ------------------------------------------------------------------ panel del dueño: estado del correo y prueba
const dueno = await as("dueno@example.com");
await dueno.goto(base + "/lanzamiento", { waitUntil: "load" });
const seen = await dueno.getByText(/Resend, configurado/).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const panel = await text(dueno);
ok(seen && /Correo automático/.test(panel), `panel: estado del correo${seen ? "" : ` (texto: ${panel.slice(panel.indexOf("Correo automático"), panel.indexOf("Correo automático") + 120).replace(/\n/g, " | ")})`}`);
await dueno.getByRole("button", { name: /Enviar prueba/ }).click();
const test = await waitMail((m) => m.to?.[0] === "dueno@example.com" && /prueba/i.test(m.subject));
ok(!!test, "correo de prueba al dueño");
await dueno.locator("#correo").scrollIntoViewIfNeeded().catch(() => {});
await dueno.waitForTimeout(500);
await dueno.screenshot({ path: `${shots}/${String(++n).padStart(2, "0")}-panel-correo.png`, fullPage: false });
await shot(dueno, "panel-completo", null);

// Ningún correo completo de terceros en los registros del servidor.
const logs = fs.existsSync("/tmp/next.log") ? fs.readFileSync("/tmp/next.log", "utf8") : "";
ok(!logs.includes("nueva.persona@example.com") && !logs.includes("referida@example.com"), "registros sin correos completos");

await browser.close();
console.log(process.exitCode ? "HAY FALLOS" : "TODO OK");
