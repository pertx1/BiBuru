// Rama IA: «Pegar conversación» en Nuevo pedido, «Escribir con IA» en una publicación, «Conectar tu IA» en Ajustes
// y el conector (herramientas nuevas, search/fetch de ChatGPT y bloqueo sin plan).
// Uso: USER_ID=<uuid> MODE=owner|free node scripts/e2e/ia.mjs  (con scripts/e2e/up.sh levantado; MODE=free necesita
// OWNER_EMAILS=dueno@example.com en el servidor y pone el modo «prelanzamiento»: planes aplicados sin Stripe). SHOTS=<carpeta> guarda capturas de móvil.
import pg from "pg";
import http from "node:http";
import crypto from "node:crypto";
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";

const base = "http://localhost:3100";
const MODE = process.env.MODE ?? "owner";
const SHOTS = process.env.SHOTS;
const db = new pg.Client({ connectionString: "postgres://postgres:postgres@localhost:5432/biburu_test" });
await db.connect();
const q = (s, p) => db.query(s, p);
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
const U = process.env.USER_ID;
// Antes «sin Stripe = todo incluido»; ahora el modo manda: en prelanzamiento la cuenta normal está en Gratis.
if (MODE === "free") setLaunchMode("prelaunch");
const ws = (await q("select default_workspace_id id from profiles where user_id=$1", [U])).rows[0].id;

// Gemini falso: responde al extractor de pedidos y al redactor de publicaciones.
const fake = http.createServer((req, res) => {
  let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    const system = body.systemInstruction?.parts?.map((p) => p.text).join("") ?? "";
    const text = system.includes("conversación de WhatsApp")
      ? JSON.stringify({ customer: "Marta López", phone: "+34 600 111 222", channel: "WhatsApp", address: "C/ Mayor 3, Pamplona", paid: true, notes: "Es un regalo",
          items: [{ product: "Camiseta logo", color: "negra", size: "M", garment: "camiseta", quantity: 1, unit_price_eur: 22 }, { product: "Sudadera básica", color: "gris", size: "L", garment: "sudadera", quantity: 2, unit_price_eur: 0 }] })
      : system.includes("GUION") ? "Gancho (0–3 s): ¿Así empaqueto tus pedidos?\n1. Plano de la caja vacía.\n2. Doblo la camiseta.\nCierre: pide la tuya por mensaje."
      : "Así sale cada pedido de casa 📦\nLo doblo, lo envuelvo y va contigo en 24 h.\nEscríbeme y te guardo talla.\n#emprender #pedidos #hechoamano";
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 120, totalTokenCount: 920 } }));
  });
});
await new Promise((r) => fake.listen(9500, r));

// Negocio con catálogo.
await q("delete from businesses where workspace_id=$1 and name='Tienda IA'", [ws]);
const biz = (await q("insert into businesses (workspace_id, user_id, name) values ($1,$2,'Tienda IA') returning id", [ws, U])).rows[0].id;
await q("insert into products (workspace_id, user_id, business_id, name, price_cents) values ($1,$2,$3,'Camiseta logo',2200),($1,$2,$3,'Sudadera básica',3900)", [ws, U, biz]);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", hasTouch: true, isMobile: true, permissions: ["clipboard-read", "clipboard-write"] });
await ctx.addCookies([sessionCookie(U)]);
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const n = MODE === "owner" ? 0 : 10;
const nn = (i) => String(n + i).padStart(2, "0");

// 1) Pegar conversación
await page.goto(`${base}/negocios/${biz}/pedidos`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Nuevo pedido" }).last().click();
const card = page.getByRole("button", { name: /Pegar conversación/ });
await card.waitFor();
await shot(`${nn(1)}-pedido-pegar-cerrado`);
await card.click();
if (MODE === "owner") {
  await page.getByRole("textbox", { name: "Conversación" }).fill("Marta: Hola! Quiero la camiseta logo negra en M y dos sudaderas grises en L. Es un regalo\nYo: 22 € la camiseta\nMarta: Hecho el bizum! Envíalo a C/ Mayor 3, Pamplona. Mi móvil +34 600 111 222");
  await shot(`${nn(2)}-pedido-pegar-abierto`);
  await page.getByRole("button", { name: "Rellenar pedido" }).click();
  await page.getByText("Rellenado desde la conversación").waitFor({ timeout: 15000 });
  const dialog = page.locator("dialog[open]");
  const values = await dialog.locator("input, textarea").evaluateAll((els) => els.map((e) => e.value));
  ok(values.includes("Marta López"), "cliente rellenado");
  ok(values.includes("Sudadera básica") && values.includes("Camiseta logo"), "productos del catálogo");
  await shot(`${nn(3)}-pedido-rellenado`);
  const orders = (await q("select count(*)::int c from orders where business_id=$1", [biz])).rows[0].c;
  ok(orders === 0, "no se guarda solo");
  const use = (await q("select count(*)::int c from ai_usage where workspace_id=$1 and feature='paste_order'", [ws])).rows[0].c;
  ok(use >= 1, "gasto de IA apuntado como paste_order");
} else {
  ok(await page.getByText(/Plan|plan|Lanzamos/).first().isVisible(), "muro de pago en Pegar conversación (prelanzamiento: fecha y lista)");
  await shot(`${nn(2)}-pedido-pegar-muro`);
}
await page.keyboard.press("Escape");

// 2) Escribir con IA en una publicación
await page.goto(`${base}/redes`, { waitUntil: "networkidle" });
const nueva = page.getByRole("button", { name: "Nueva publicación" });
if (await nueva.count()) {
  await nueva.first().click();
  const w = page.getByRole("button", { name: "Escribir con IA" });
  await w.waitFor({ timeout: 10000 });
  await w.scrollIntoViewIfNeeded();
  await w.click();
  if (MODE === "owner") {
    await page.locator("#ai-idea").fill("enseño cómo empaqueto un pedido");
    await shot(`${nn(4)}-publicacion-escribir`);
    await page.getByRole("button", { name: "Texto", exact: true }).click();
    await page.getByText("Así sale cada pedido de casa", { exact: false }).first().waitFor({ timeout: 15000 });
    ok(true, "texto generado en el campo");
    await page.getByText("Así sale cada pedido de casa", { exact: false }).first().scrollIntoViewIfNeeded();
    await shot(`${nn(5)}-publicacion-texto`);
  } else {
    await page.getByRole("region", { name: "Escribir con IA" }).scrollIntoViewIfNeeded().catch(() => {});
    await shot(`${nn(4)}-publicacion-muro`);
  }
} else console.log("(sin botón «Nueva publicación» en /redes: se salta)");

// 3) Ajustes
await page.goto(`${base}/ajustes${MODE === "owner" ? "#claude" : "#ia"}`, { waitUntil: "networkidle" });
if (MODE === "owner") {
  ok(await page.getByRole("heading", { name: "Conectar Claude" }).isVisible(), "el dueño conserva «Conectar Claude»");
  ok(await page.getByRole("heading", { name: "Conectar tu IA" }).count() === 0, "el dueño no ve «Conectar tu IA»");
} else {
  const h = page.getByRole("heading", { name: "Conectar tu IA" });
  ok(await h.isVisible(), "«Conectar tu IA» en Ajustes");
  await h.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -80));
  await shot(`${nn(6)}-ajustes-conectar-ia`);
  ok(await page.getByRole("heading", { name: "Conectar Claude" }).count() === 0, "sin «Conectar Claude» para otras cuentas");
  await page.goto(`${base}/mas`, { waitUntil: "networkidle" });
  ok(await page.getByRole("link", { name: /Conectar tu IA/ }).count() > 0, "acceso desde Más");
  await shot(`${nn(7)}-mas`);
}

// 4) Conector: clave directa en la BD (como si la hubiera creado) y peticiones como Claude/ChatGPT.
await q("delete from mcp_tokens where user_id=$1", [U]);
const token = `bm_${crypto.randomBytes(30).toString("base64url")}`;
await q("insert into mcp_tokens (workspace_id, user_id, token_hash) values ($1,$2,$3)", [ws, U, crypto.createHash("sha256").update(token).digest("hex")]);
const url = `${base}/api/mcp/${token}`;
let id = 0;
const rpc = async (method, params) => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }) });
  return r.json();
};
const call = async (name, args) => (await rpc("tools/call", { name, arguments: args })).result;
const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "openai-mcp", version: "1" } });
ok(/ANTES de crear un pedido/.test(init.result.instructions), "instructions: confirmar antes de crear");
const names = (await rpc("tools/list")).result.tools.map((t) => t.name);
ok(["search", "fetch", "crear_pedido", "programar_publicacion", "ajustar_stock", "posponer_tarea", "ver_ruta"].every((x) => names.includes(x)), `${names.length} herramientas con search/fetch`);
if (MODE === "owner") {
  const o = await call("crear_pedido", { negocio: "Tienda IA", cliente: "Marta López", telefono: "+34600111222", lineas: [{ producto: "Camiseta logo", talla: "M", cantidad: 1 }], ya_pagado: true });
  ok(!o.isError && /Pedido creado/i.test(o.content[0].text), o.content[0].text.split("\n")[0]);
  const row = (await q("select total_cents, paid_cents from orders where business_id=$1", [biz])).rows[0];
  ok(row && Number(row.total_cents) === 2200 && Number(row.paid_cents) === 2200, "pedido con precio del catálogo y cobrado");
  const p = await call("programar_publicacion", { texto: "Nuevo drop el viernes", redes: ["instagram"], fecha: "mañana", hora: "18:00" });
  ok(!p.isError && /vídeo/i.test(p.content[0].text), "publicación como borrador con aviso del vídeo");
  const i = await call("apuntar_idea", { titulo: "Cómo empaqueto un pedido", gancho: "¿Así llega tu pedido?", red: "tiktok", formato: "reel" });
  ok(!i.isError && (await q("select status from content_ideas where workspace_id=$1 and title='Cómo empaqueto un pedido'", [ws])).rows[0]?.status === "guion", "idea en content_ideas (Guion)");
  const d = await call("apuntar_colaboracion", { marca: "Marca Sol", importe: 300, estado: "entregada", negocio: "Tienda IA", entregables: [{ tipo: "reel", fecha: "mañana" }] });
  ok(!d.isError && (await q("select count(*)::int c from brand_deal_deliverables x join brand_deals b on b.id=x.deal_id where b.workspace_id=$1 and b.brand='Marca Sol' and x.post_id is not null", [ws])).rows[0].c === 1, "colaboración con entregable y borrador");
  const pay = await call("marcar_colaboracion_cobrada", { marca: "Marca Sol" });
  const deal = (await q("select status, paid_cents from brand_deals where workspace_id=$1 and brand='Marca Sol'", [ws])).rows[0];
  const inc = (await q("select count(*)::int c from incomes where workspace_id=$1 and external_id like 'collab:%'", [ws])).rows[0].c;
  ok(!pay.isError && deal.status === "cobrada" && Number(deal.paid_cents) === 30000 && inc === 1, "colaboración cobrada: estado, importe e ingreso");
  const s = JSON.parse((await call("search", { query: "Marta" })).content[0].text);
  ok(Array.isArray(s.results), `search → ${s.results.length} resultados`);
} else {
  const r = await call("listar_tareas", {});
  ok(r.isError && /Tu plan no incluye el conector/.test(r.content[0].text) && /\/planes/.test(r.content[0].text), "sin plan: herramientas bloqueadas con enlace a /planes");
}
await q("delete from mcp_tokens where user_id=$1", [U]);

ok(errors.length === 0, `sin errores de página ${errors.join(" | ")}`);
await browser.close(); fake.close(); await db.end();
