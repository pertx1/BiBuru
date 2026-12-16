// Prueba con tarjeta, aviso antes del primer cobro, link in bio gratis y comisión del tablón de marcas, de punta a punta.
// Uso (app levantada con up.sh, OWNER_EMAILS=dueno@example.com y market-seed.sql cargado):
//   MODE=live SHOTS=<carpeta> node scripts/e2e/billing-trial.mjs   (con STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET=whsec_e2e,
//     STRIPE_PRICE_*=price_*, STRIPE_API_TEST_BASE=http://localhost:9800 y scripts/e2e/fake-stripe.mjs levantado)
//   MODE=off  SHOTS=<carpeta> node scripts/e2e/billing-trial.mjs   (modo «Todo incluido»: todo como antes de cobrar)
// El modo lo pone el panel del dueño (/lanzamiento), que además regenera las landings: live = «Lanzado», off = «Todo incluido».
import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import { execSync } from "node:child_process";
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";
import { setLaunchModeViaPanel } from "./launch-mode.mjs";

const MODE = process.env.MODE ?? "live";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/billing-shots";
const FAKE = "http://localhost:9800";
const WHSEC = "whsec_e2e";
fs.mkdirSync(shots, { recursive: true });
const sql = (q) => execSync(`psql -h localhost -U postgres -d biburu_test -Atc "${q.replace(/"/g, '\\"')}"`, { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const uid = (email) => sql(`select id from auth.users where email='${email}'`);
const fail = (m) => { console.error("FALLO:", m); process.exitCode = 1; };
const ok = (c, m) => (c ? console.log("ok:", m) : fail(m));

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
  const file = `${shots}/${MODE}-${String(++n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: file, fullPage: full });
  console.log("captura", file);
}
const text = (page) => page.evaluate(() => document.body.innerText);

async function webhook(event) {
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", WHSEC).update(`${t}.${body}`).digest("hex");
  const r = await fetch(base + "/api/stripe/webhook", { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

const YO = uid("yo@example.com");
// Modo de facturación desde el panel del dueño (lo de antes «con/sin STRIPE_SECRET_KEY» ya no basta: el modo manda).
{
  const owner = await as("dueno@example.com");
  const phase = await setLaunchModeViaPanel(owner, base, MODE === "live" ? "live" : "off", { stripe: MODE === "live" });
  ok(phase === (MODE === "live" ? "live" : "off"), `fase de la facturación: ${phase}`);
  await owner.context().close();
}
// Sin el tutorial de Buru (lleva a Inicio en la primera visita y tapa las pantallas).
sql(`update profiles set onboarding = coalesce(onboarding, '{}'::jsonb) || '{"tour_done": true}'::jsonb`);
const o1 = sql("select id from brand_offers where title like 'Vídeo probando%'");
const app1 = sql(`select id from brand_offer_applications where offer_id='${o1}'`);

// ------------------------------------------------------------------ link in bio en Gratis (con marca) / sin facturación (sin marca)
const pub = await as(null);
await shot(pub, "bio-publica", "/@ana");
const bioText = await text(pub);
ok(!bioText.includes("Esta página no está activa"), "el link in bio funciona sin plan de pago");
if (MODE === "live") ok(await pub.locator('a[href="/conoce"]', { hasText: "Hecho con" }).count() === 1, "plan Gratis: «Hecho con biburu» enlaza a /conoce");
else ok(await pub.getByText("Hecho con").count() === 0, "sin facturación: sin la marca");
const yo = await as("yo@example.com");
await shot(yo, "bio-editor", "/bio");
if (MODE === "live") ok((await text(yo)).includes("sin marca"), "editor en Gratis: invita a quitar la marca y ver clics");

// ------------------------------------------------------------------ planes y precios
await shot(yo, "planes", "/planes");
const planes = await text(yo);
if (MODE === "live") {
  ok(/Empezar 15 días gratis/.test(planes), "botón «Empezar 15 días gratis»");
  ok(/15 días gratis\. Después [\d,]+ €\/(mes|año)\. Cancela cuando quieras antes del \d\d\/\d\d\/\d{4} y no se te cobra nada\./.test(planes), "condiciones de la prueba con fecha y precio");
} else {
  ok(!/días gratis/.test(planes), "sin Stripe: ni prueba ni condiciones");
}
await shot(pub, "precios", "/precios");
const precios = await text(pub);
if (MODE === "live") ok(/Sin tarjeta y para siempre/.test(precios), "/precios: el plan Gratis no pide tarjeta");
ok(MODE === "live" ? /15 días gratis\. Después/.test(precios) : !/días gratis\. Después/.test(precios), "/precios: condiciones de la prueba solo con Stripe");
await pub.goto(base + "/conoce", { waitUntil: "load" });
const conoce = await text(pub);
ok(MODE === "live" ? /planes de pago con 15\s*días\s*gratis/.test(conoce) : /Gratis mientras está en pruebas/.test(conoce), "microlínea de las landings según la facturación");

if (MODE === "live") {
  // Checkout con prueba de 15 días y tarjeta obligatoria.
  await yo.goto(base + "/planes", { waitUntil: "load" });
  await yo.getByRole("button", { name: /Empezar 15 días gratis/ }).first().click();
  await yo.waitForURL(/localhost:9800\/pay\//, { timeout: 15000 }).catch(() => {});
  ok(yo.url().startsWith(FAKE + "/pay/"), "el botón lleva a Stripe Checkout");
  const calls = await (await fetch(FAKE + "/__log")).json();
  const co = calls.filter((c) => c.path === "/v1/checkout/sessions").at(-1)?.params ?? {};
  ok(co.mode === "subscription" && co["subscription_data[trial_period_days]"] === "15", "Checkout con trial_period_days=15");
  ok(co.payment_method_collection === "always" && co["subscription_data[trial_settings][end_behavior][missing_payment_method]"] === "cancel", "tarjeta obligatoria (sin tarjeta al acabar = cancelar)");

  // Stripe confirma la suscripción en prueba: acaba en 36 h (dentro de los 2 días del aviso).
  const trialEnd = Math.floor(Date.now() / 1000) + 36 * 3600;
  const sub = { id: "sub_e2e_1", object: "subscription", status: "trialing", customer: "cus_e2e_1", trial_end: trialEnd, current_period_end: trialEnd, cancel_at_period_end: false,
    metadata: { user_id: YO, plan: "pro", interval: "month", founder: "0" }, items: { data: [{ price: { id: "price_pro_m", recurring: { interval: "month" } } }] } };
  const w1 = await webhook({ id: "evt_sub_1", type: "customer.subscription.created", data: { object: sub } });
  ok(w1.status === 200, `webhook de la suscripción (${w1.status})`);
  ok(sql(`select status from subscriptions where stripe_subscription_id='sub_e2e_1'`) === "trialing", "suscripción en prueba guardada");
  ok(sql(`select paid_trial_used_at is not null from billing_state where user_id='${YO}'`) === "t", "la prueba queda gastada (una por persona)");
  const w1b = await webhook({ id: "evt_sub_2", type: "customer.subscription.trial_will_end", data: { object: sub } });
  ok(w1b.status === 200 && w1b.body.handled, "trial_will_end se entiende");

  await yo.goto(base + "/ajustes", { waitUntil: "load" });
  await yo.getByText(/se cobran/).last().waitFor({ timeout: 10000 }).catch(() => {});
  await yo.locator("#plan").scrollIntoViewIfNeeded();
  await shot(yo, "ajustes-plan-prueba", null, { full: false });
  const aj = await text(yo);
  ok(/Prueba de Pro\. El \d\d\/\d\d\/\d{4} se cobran [\d,]+ €/.test(aj), "Ajustes › Tu plan: fecha e importe del primer cobro");
  ok(/Cancelar o gestionar/.test(aj), "botón para cancelar en el portal");
  await shot(yo, "banner-fin-prueba", "/", { full: false });
  ok(/Tu prueba de Pro acaba pronto/.test(await text(yo)), "aviso en la app 2 días antes del cobro");
  await yo.goto(base + "/planes", { waitUntil: "load" });
  ok(!/Empezar \d+ días gratis/.test(await text(yo)), "con la prueba gastada no se ofrece otra");
  await pub.goto(base + "/@ana", { waitUntil: "load" });
  ok(await pub.getByText("Hecho con").count() === 0, "plan de pago: el link in bio sin la marca");

  // Push 2 días antes (cron de avisos): servicio push local.
  fs.mkdirSync("/tmp/pushcert", { recursive: true });
  if (!fs.existsSync("/tmp/pushcert/key.pem")) execSync("openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/pushcert/key.pem -out /tmp/pushcert/cert.pem -days 2 -subj /CN=localhost 2>/dev/null");
  const received = [];
  const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
  const authKey = crypto.randomBytes(16);
  const server = https.createServer({ key: fs.readFileSync("/tmp/pushcert/key.pem"), cert: fs.readFileSync("/tmp/pushcert/cert.pem") }, (req, res) => {
    const chunks = []; req.on("data", (c) => chunks.push(c));
    req.on("end", () => { received.push(Buffer.concat(chunks).length); res.writeHead(201); res.end(); });
  }).listen(9443);
  const ws = sql(`select default_workspace_id from profiles where user_id='${YO}'`);
  sql(`insert into push_subscriptions (workspace_id,user_id,endpoint,p256dh,auth) values ('${ws}','${YO}','https://localhost:9443/push/yo','${ecdh.getPublicKey().toString("base64url")}','${authKey.toString("base64url")}')`);
  const cron = async () => (await fetch(base + "/api/cron/reminders", { method: "POST", headers: { Authorization: "Bearer test-cron-secret-0123456789abcdef" } })).status;
  ok(await cron() === 200, "cron de avisos");
  ok(sql(`select count(*) from notification_log where user_id='${YO}' and dedupe_key like 'trial-end:sub_e2e_1:%'`) === "1", "aviso «tu prueba acaba» reclamado una vez");
  ok(received.length >= 1, "el push llega al dispositivo");
  const before = received.length;
  await cron();
  ok(sql(`select count(*) from notification_log where user_id='${YO}' and dedupe_key like 'trial-end:%'`) === "1" && received.length === before, "idempotente: no se repite");
  server.close();
}

// ------------------------------------------------------------------ comisión del tablón de marcas
const mk = await as("marca@example.com");
await mk.goto(base + `/ofertas/marca/${o1}`, { waitUntil: "load" });
await shot(mk, "marca-antes-de-aceptar", null);
const mkText = await text(mk);
if (MODE === "live") {
  ok(/Comisión biburu: 10 % = 8 €/.test(mkText), "la marca ve la comisión antes de aceptar");
  await mk.getByRole("button", { name: /Aceptar y pagar 8/ }).first().click();
  await mk.waitForURL(/localhost:9800\/pay\//, { timeout: 15000 }).catch(() => {});
  ok(mk.url().startsWith(FAKE + "/pay/"), "aceptar lleva al pago de la comisión");
  ok(sql(`select status || ',' || fee_cents || ',' || fee_status from brand_offer_applications where id='${app1}'`) === "awaiting_payment,800,due", "aceptada · falta el pago (800 céntimos)");
  ok(sql(`select count(*) from brand_offer_applications a join brand_deals d on a.deal_ref = 'brand_deals:' || d.id where a.id='${app1}'`) === "0", "sin pagar no se crea la colaboración");
  const calls = await (await fetch(FAKE + "/__log")).json();
  const fc = calls.filter((c) => c.path === "/v1/checkout/sessions").at(-1)?.params ?? {};
  ok(fc.mode === "payment" && fc["line_items[0][price_data][unit_amount]"] === "800" && fc["metadata[kind]"] === "market_fee", "Checkout de pago único con price_data de 8 €");
  const session = sql(`select fee_session_id from brand_offer_applications where id='${app1}'`);
  await shot(mk, "marca-falta-pago", `/ofertas/marca/${o1}?comision=cancelada`);
  ok(/Falta tu pago/.test(await text(mk)), "estado «Falta tu pago» con botón para pagar");
  const paid = { id: session, object: "checkout.session", payment_status: "paid", amount_total: 800, payment_intent: "pi_e2e_fee", metadata: { kind: "market_fee", app_id: app1, offer_id: o1, user_id: uid("marca@example.com") } };
  const short = await webhook({ id: "evt_fee_short", type: "checkout.session.completed", data: { object: { ...paid, amount_total: 300 } } });
  ok(short.status === 200 && sql(`select status from brand_offer_applications where id='${app1}'`) === "awaiting_payment", "un importe menor no acepta");
  const w2 = await webhook({ id: "evt_fee_1", type: "checkout.session.completed", data: { object: paid } });
  ok(w2.status === 200, `webhook de la comisión (${w2.status})`);
  ok(sql(`select status || ',' || fee_status || ',' || fee_paid_cents from brand_offer_applications where id='${app1}'`) === "accepted,paid,800", "pagada: aceptada de verdad");
  ok(sql(`select count(*) from brand_offer_applications a join brand_deals d on a.deal_ref = 'brand_deals:' || d.id where a.id='${app1}' and d.status='aceptada'`) === "1", "tras pagar se crea la colaboración de la creadora");
  const dup = await webhook({ id: "evt_fee_1", type: "checkout.session.completed", data: { object: paid } });
  ok(dup.body.duplicate === true, "el mismo evento dos veces no hace nada");
  const again = await webhook({ id: "evt_fee_2", type: "checkout.session.completed", data: { object: paid } });
  ok(again.status === 200 && sql(`select count(*) from brand_deals where brand='Lumen Cosmética'`) === "1", "otro evento del mismo pago no duplica la colaboración");
  await shot(mk, "marca-pagada", `/ofertas/marca/${o1}?comision=ok`);
  const du = await as("dueno@example.com");
  await shot(du, "moderar-comisiones", "/ofertas/moderar");
  ok(/Comisiones cobradas/.test(await text(du)) && /8 €/.test(await text(du)), "el dueño ve lo cobrado en comisiones");
} else {
  ok(!/Comisión biburu/.test(mkText), "sin Stripe no hay comisión");
  await mk.getByRole("button", { name: "Aceptar" }).first().click();
  await mk.waitForTimeout(2000);
  ok(sql(`select status || ',' || coalesce(fee_cents::text, '-') from brand_offer_applications where id='${app1}'`) === "accepted,-", "sin Stripe se acepta como siempre, sin comisión");
  ok(sql(`select count(*) from brand_offer_applications a join brand_deals d on a.deal_ref = 'brand_deals:' || d.id where a.id='${app1}'`) === "1", "y se crea la colaboración");
  await shot(mk, "marca-aceptada", null);
}

await browser.close();
