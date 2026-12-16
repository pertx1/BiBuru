import { beforeEach, describe, expect, it } from "vitest";
import { handleRpc, lockTools } from "./protocol";
import { connectorAllowed, lockedMessage } from "./access-rules";
import { fakeDb } from "./fake-db";
import { MCP_SALES_TOOLS } from "./sales-tools";
import { MCP_CONTENT_TOOLS } from "./content-tools";
import { MCP_CHATGPT_TOOLS } from "./chatgpt-tools";
import { MCP_MORE_TOOLS } from "./more-tools";
import { MCP_INSTRUCTIONS, type McpCtx } from "./tools";

const WS = "ws-1", OTHER = "ws-2", USER = "user-1";
const BIZ = "11111111-1111-4111-8111-111111111111", BIZ2 = "22222222-2222-4222-8222-222222222222";
const ORDER = "33333333-3333-4333-8333-333333333333", FOREIGN_ORDER = "44444444-4444-4444-8444-444444444444";
const POST = "55555555-5555-4555-8555-555555555555", POST_DONE = "66666666-6666-4666-8666-666666666666";
const ALL = [...MCP_SALES_TOOLS, ...MCP_CONTENT_TOOLS, ...MCP_CHATGPT_TOOLS, ...MCP_MORE_TOOLS];

function setup() {
  const f = fakeDb({
    businesses: [
      { id: BIZ, workspace_id: WS, name: "Tienda Luna", archived: false, production_enabled: false, payment_note: "Bizum al 600 000 000" },
      { id: BIZ2, workspace_id: OTHER, name: "Ajeno", archived: false, production_enabled: false },
    ],
    products: [{ id: "77777777-7777-4777-8777-777777777777", workspace_id: WS, business_id: BIZ, name: "Camiseta Luna", price_cents: 2000, cost_cents: 700 }],
    orders: [
      { id: ORDER, workspace_id: WS, business_id: BIZ, customer: "Ana López", status: "sin_hacer", total_cents: 4000, paid_cents: 1000, due_cents: 3000, order_date: "2026-12-01", order_number: "12", customer_phone: "612345678" },
      { id: FOREIGN_ORDER, workspace_id: OTHER, business_id: BIZ2, customer: "Otro", status: "sin_hacer", total_cents: 999, paid_cents: 0, due_cents: 999, order_date: "2026-12-01" },
    ],
    stock_items: [
      { id: "it1", workspace_id: WS, business_id: BIZ, name: "Bolsas", variant: null, quantity: 10 },
      { id: "it2", workspace_id: WS, business_id: BIZ, name: "Pegatinas", variant: "redondas", quantity: 3 },
      { id: "it3", workspace_id: WS, business_id: BIZ, name: "Pegatinas", variant: "cuadradas", quantity: 3 },
    ],
    social_accounts: [{ id: "acc-ig", workspace_id: WS, platform: "instagram", scopes: null, username: "luna", business_id: BIZ }],
    social_posts: [
      { id: POST, workspace_id: WS, title: "Reel tallas", caption: "", status: "programada", scheduled_at: "2026-12-20T11:00:00.000Z" },
      { id: POST_DONE, workspace_id: WS, title: "Ya salió", caption: "", status: "publicada", scheduled_at: "2026-12-10T11:00:00.000Z" },
    ],
  }, { search_all: () => [{ kind: "order", id: ORDER, title: "Ana López", happened_on: "2026-12-01", business_id: BIZ, rank: 1, snippet: "" }, { kind: "event", id: "x", title: "no", happened_on: null, business_id: "", rank: 0, snippet: "" }] });
  const ctx: McpCtx = { db: f.db, workspaceId: WS, userId: USER, timezone: "Europe/Madrid", origin: "https://app.test", allowed: true };
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ALL, ctx, "x") as { result: { content: { text: string }[]; isError: boolean } };
    return { text: r.result.content[0].text, isError: r.result.isError };
  };
  return { ...f, call };
}
let t: ReturnType<typeof setup>;
beforeEach(() => { t = setup(); });

describe("acceso al conector", () => {
  it("dueño siempre; el resto solo con Max", () => {
    expect(connectorAllowed({ owner: true, plan: "free" })).toBe(true);
    expect(connectorAllowed({ owner: false, plan: "max" })).toBe(true);
    expect(connectorAllowed({ owner: false, plan: "pro" })).toBe(false);
    expect(connectorAllowed({ owner: false, plan: "free" })).toBe(false);
  });
  it("sin plan las herramientas siguen listadas, pero cada llamada explica el plan con enlace", async () => {
    const locked = lockTools(ALL, lockedMessage("https://app.test"));
    const list = await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, locked, {} as McpCtx, "x") as { result: { tools: unknown[] } };
    expect(list.result.tools).toHaveLength(ALL.length);
    const r = await handleRpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "crear_pedido", arguments: {} } }, locked, {} as McpCtx, "x");
    expect(r).toMatchObject({ result: { isError: true, content: [{ text: expect.stringContaining("Tu plan no incluye el conector") }] } });
    expect(JSON.stringify(r)).toContain("https://app.test/planes");
  });
  it("las instrucciones piden confirmar antes de crear pedidos, gastos o publicaciones", () => {
    expect(MCP_INSTRUCTIONS).toMatch(/ANTES de crear un pedido[^]*gasto[^]*publicación/);
  });
  it("crear_pedido exige confirmación en su descripción", () => {
    expect(MCP_SALES_TOOLS.find((x) => x.name === "crear_pedido")!.description).toMatch(/OBLIGATORIO.*confirme/);
  });
});

describe("ventas", () => {
  it("crear_pedido usa el precio del catálogo, guarda contacto y el cobro si ya pagó", async () => {
    const r = await t.call("crear_pedido", { negocio: "luna", cliente: "Marta", canal: "Instagram", telefono: "611 222 333", lineas: [{ producto: "camiseta luna", talla: "M", cantidad: 2 }], ya_pagado: true, metodo_pago: "bizum" });
    expect(r).toMatchObject({ isError: false });
    expect(r.text).toContain("40,00 €");
    const order = t.tables.orders.find((o) => o.customer === "Marta")!;
    expect(order).toMatchObject({ workspace_id: WS, business_id: BIZ, channel: "Instagram", status: "sin_hacer", customer_phone: "611 222 333" });
    expect(t.tables.order_items).toEqual([expect.objectContaining({ order_id: order.id, product_name: "Camiseta Luna", product_id: "77777777-7777-4777-8777-777777777777", size: "M", quantity: 2, unit_price_cents: 2000, unit_cost_cents: 700 })]);
    expect(t.tables.order_payments).toEqual([expect.objectContaining({ order_id: order.id, amount_cents: 4000, method: "bizum" })]);
  });
  it("crear_pedido no ve negocios de otro espacio", async () => {
    const r = await t.call("crear_pedido", { negocio: "Ajeno", lineas: [{ producto: "x", precio: 5 }] });
    expect(r.isError).toBe(true);
    expect(t.tables.orders).toHaveLength(2);
  });
  it("marcar_cobrado registra lo que falta; un pedido de otro espacio no existe", async () => {
    expect((await t.call("marcar_cobrado", { id: ORDER, metodo: "efectivo" })).text).toContain("30,00 €");
    expect(t.tables.order_payments).toEqual([expect.objectContaining({ amount_cents: 3000, method: "efectivo", workspace_id: WS })]);
    const other = await t.call("marcar_cobrado", { id: FOREIGN_ORDER });
    expect(other).toMatchObject({ isError: true, text: expect.stringContaining("No existe") });
  });
  it("cambiar_estado_pedido entiende «enviado»", async () => {
    await t.call("cambiar_estado_pedido", { id: ORDER, estado: "enviado" });
    expect(t.tables.orders.find((o) => o.id === ORDER)!.status).toBe("enviado");
    expect((await t.call("cambiar_estado_pedido", { id: ORDER, estado: "volando" })).isError).toBe(true);
  });
  it("recordar_pago devuelve el enlace de WhatsApp con el mensaje y lo apunta como recordado", async () => {
    const r = await t.call("recordar_pago", { id: ORDER });
    expect(r.text).toContain("https://wa.me/34612345678?text=");
    expect(r.text).toContain("Bizum al 600 000 000");
    expect(t.tables.orders.find((o) => o.id === ORDER)!.last_reminder_at).toBeTruthy();
  });
  it("ajustar_stock suma, fija y pregunta si hay varias coincidencias", async () => {
    expect((await t.call("ajustar_stock", { negocio: "Tienda Luna", articulo: "bolsas", cambio: 5 })).text).toContain("10 → 15");
    expect(t.tables.stock_movements).toEqual([expect.objectContaining({ item_key: "item|it1", delta: 5, kind: "entrada", workspace_id: WS })]);
    expect((await t.call("ajustar_stock", { negocio: "Tienda Luna", articulo: "bolsas", poner_en: 2 })).text).toContain("15 → 2");
    const many = await t.call("ajustar_stock", { negocio: "Tienda Luna", articulo: "pegatinas", cambio: 1 });
    expect(many).toMatchObject({ isError: true, text: expect.stringContaining("¿Cuál") });
  });
});

describe("contenido", () => {
  it("programar_publicacion deja un borrador con fecha, red y aviso de subir el vídeo", async () => {
    const r = await t.call("programar_publicacion", { texto: "Nueva colección", redes: ["instagram", "tiktok"], fecha: "2026-12-24", hora: "18:30", guion: "Gancho: …" });
    expect(r.text).toMatch(/BORRADOR para el 24\/12\/2026 a las 18:30/);
    expect(r.text).toContain("No hay cuenta conectada de tiktok");
    expect(r.text).toContain("/redes?abrir=");
    const post = t.tables.social_posts.at(-1)!;
    expect(post).toMatchObject({ status: "borrador", caption: "Nueva colección", notes: "Gancho: …", scheduled_at: "2026-12-24T17:30:00.000Z", workspace_id: WS });
    expect(t.tables.social_post_targets).toEqual([expect.objectContaining({ post_id: post.id, account_id: "acc-ig", mode: "direct" })]);
  });
  it("cancelar_publicacion vuelve a borrador sin borrar; lo publicado no se toca", async () => {
    await t.call("cancelar_publicacion", { id: POST });
    expect(t.tables.social_posts.find((p) => p.id === POST)!.status).toBe("borrador");
    expect((await t.call("cancelar_publicacion", { id: POST_DONE })).isError).toBe(true);
    expect(t.tables.social_posts).toHaveLength(2);
  });
  it("mover_publicacion conserva la hora si solo cambia el día", async () => {
    const r = await t.call("mover_publicacion", { id: POST, fecha: "2026-12-28" });
    expect(r.text).toContain("28/12/2026 a las 12:00");
    expect(t.tables.social_posts.find((p) => p.id === POST)!.scheduled_at).toBe("2026-12-28T11:00:00.000Z");
  });
});

describe("ChatGPT: search y fetch", () => {
  it("search devuelve JSON {results:[{id,title,url}]} solo con tipos que fetch entiende", async () => {
    const r = await t.call("search", { query: "ana" });
    expect(JSON.parse(r.text)).toEqual({ results: [{ id: `order:${ORDER}`, title: "Pedido: Ana López (01/12/2026)", url: `https://app.test/negocios/${BIZ}/pedidos?abrir=${ORDER}` }] });
  });
  it("fetch lee del espacio de la clave y nada de otro", async () => {
    t.tables.orders[0].order_items = [];
    const doc = JSON.parse((await t.call("fetch", { id: `order:${ORDER}` })).text);
    expect(doc).toMatchObject({ id: `order:${ORDER}`, title: expect.stringContaining("Ana López"), text: expect.stringContaining("30,00 €"), url: expect.stringContaining(ORDER) });
    expect((await t.call("fetch", { id: `order:${FOREIGN_ORDER}` })).isError).toBe(true);
    expect((await t.call("fetch", { id: "nada" })).isError).toBe(true);
  });
});

describe("tareas", () => {
  it("posponer_tarea no toca tareas de otro espacio", async () => {
    t.tables.tasks = [{ id: ORDER, workspace_id: OTHER, title: "Ajena", status: "open", due_date: null }];
    expect((await t.call("posponer_tarea", { id: ORDER })).isError).toBe(true);
  });
});

describe("lista completa", () => {
  it("sin nombres repetidos y con search/fetch para ChatGPT", async () => {
    const { ALL_TOOLS } = await import("./http");
    const names = ALL_TOOLS.map((x) => x.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(["search", "fetch", "crear_pedido", "programar_publicacion", "posponer_tarea", "ver_ruta", "apuntar_colaboracion", "marcar_colaboracion_cobrada", "apuntar_idea"]));
  });
});

describe("ideas y colaboraciones (tablas reales)", () => {
  it("apuntar_idea guarda en content_ideas del espacio; con guion queda en «Guion»", async () => {
    const r = await t.call("apuntar_idea", { titulo: "Cómo empaqueto", gancho: "¿Así llega tu pedido?", cierre: "Pide el tuyo", red: "TikTok", formato: "reel" });
    expect(r.isError).toBe(false);
    expect(r.text).toMatch(/Guion/);
    const row = t.tables.content_ideas[0];
    expect(row).toMatchObject({ workspace_id: WS, user_id: USER, status: "guion", network: "tiktok", format: "reel", hook: "¿Así llega tu pedido?" });
    t.tables.content_ideas.push({ id: "otra", workspace_id: OTHER, title: "Ajena", status: "idea", updated_at: "2026-12-01T00:00:00Z" });
    const list = await t.call("ver_ideas", {});
    expect(list.text).toMatch(/Cómo empaqueto/);
    expect(list.text).not.toMatch(/Ajena/);
    expect((await t.call("apuntar_idea", { titulo: "x", red: "myspace" })).isError).toBe(true);
  });

  it("apuntar_colaboracion crea el acuerdo y un borrador por entregable", async () => {
    const r = await t.call("apuntar_colaboracion", { marca: "Marca Sol", importe: "250,50", fecha_cobro: "2026-12-30", estado: "aceptada", negocio: "Tienda Luna", redes: ["ig"], entregables: [{ tipo: "reel", fecha: "2026-12-20" }, { tipo: "story" }] });
    expect(r.isError).toBe(false);
    expect(r.text).toMatch(/250,50/);
    const deal = t.tables.brand_deals[0];
    expect(deal).toMatchObject({ workspace_id: WS, brand: "Marca Sol", amount_cents: 25050, status: "aceptada", business_id: BIZ, networks: ["instagram"], expected_pay_date: "2026-12-30" });
    expect(t.tables.brand_deal_deliverables).toHaveLength(2);
    const drafts = t.tables.social_posts.filter((p) => p.notes === "Colaboración con Marca Sol.");
    expect(drafts).toHaveLength(2);
    expect(drafts[0].scheduled_at).toBe("2026-12-20T11:00:00.000Z");
    const list = await t.call("ver_colaboraciones", { pendientes_de_cobro: true });
    expect(list.text).toMatch(/Marca Sol · Aceptada/);
  });

  it("marcar_colaboracion_cobrada apunta el cobro de lo que falta (por marca) y no toca otros espacios", async () => {
    t.tables.brand_deals = [
      { id: "d1", workspace_id: WS, brand: "Marca Sol", status: "entregada", amount_cents: 30000, paid_cents: 10000, expected_pay_date: null, business_id: BIZ, updated_at: "2026-12-02" },
      { id: "88888888-8888-4888-8888-888888888888", workspace_id: OTHER, brand: "Marca Sol Ajena", status: "entregada", amount_cents: 999, paid_cents: 0, expected_pay_date: null, business_id: null, updated_at: "2026-12-03" },
    ];
    const r = await t.call("marcar_colaboracion_cobrada", { marca: "sol", metodo: "bizum" });
    expect(r.isError).toBe(false);
    expect(t.tables.brand_deal_payments).toHaveLength(1);
    expect(t.tables.brand_deal_payments[0]).toMatchObject({ deal_id: "d1", workspace_id: WS, amount_cents: 20000, method: "bizum" });
    expect(r.text).toMatch(/ingreso de su negocio/);
    expect((await t.call("marcar_colaboracion_cobrada", { id: "88888888-8888-4888-8888-888888888888" })).text).toMatch(/No hay ninguna colaboración/);
  });
});
