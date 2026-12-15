import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { feeForOrder } from "@/lib/orders/fees";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Comisiones por canal: orders.fee_cents lo mantiene la base de datos y resta en todas las stats_*.
 * Regla dura: sin reglas, las cifras son IDÉNTICAS a las de antes (se comparan con las funciones de la migración anterior).
 */
d("channel_fees", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", ws: "", bWs: "", a: "", b: "", gen: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      return await fn(db);
    } finally { await db.query("rollback"); }
  }
  async function order(biz: string, date: string, channel: string | null, lines: [number, number][], status = "enviado") {
    const id = (await q("insert into orders (workspace_id,user_id,business_id,order_date,channel,status) values ($1,$2,$3,$4,$5,$6) returning id", [ids.ws, ids.alice, biz, date, channel, status])).rows[0].id;
    for (const [qty, price] of lines) {
      await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'Camiseta',$4,$5)", [ids.ws, ids.alice, id, qty, price]);
    }
    return id as string;
  }
  const fee = async (id: string) => Number((await q("select fee_cents from orders where id=$1", [id])).rows[0].fee_cents);

  /** Las cuatro funciones de cifras tal como estaban antes de esta migración (20261130000001), como legacy_stats_*. */
  async function installLegacyStats() {
    const sql = readFileSync(path.resolve(import.meta.dirname, "../supabase/migrations/20261130000001_expense_splits.sql"), "utf8");
    const fns = sql.match(/create or replace function public\.stats_\w+\([\s\S]*?\$\$[\s\S]*?\$\$;/g) ?? [];
    expect(fns.length).toBe(4);
    for (const f of fns) await q(f.replace(/public\.stats_(\w+)\(/, "public.legacy_stats_$1("));
  }

  const PERIODS: [string, string][] = [["2026-01-01", "2026-12-31"], ["2026-11-01", "2026-11-30"], ["2026-11-03", "2026-11-03"], ["2025-01-01", "2025-12-31"]];
  async function snapshot(prefix: string) {
    const out: unknown[] = [];
    for (const [from, to] of PERIODS) {
      for (const biz of [null, ids.a, ids.b, ids.gen]) {
        out.push((await q(`select * from ${prefix}stats_totals($1,$2,$3,$4) order by business_id`, [ids.ws, from, to, biz])).rows);
        out.push((await q(`select * from ${prefix}stats_monthly($1,$2,$3,$4)`, [ids.ws, from, to, biz])).rows);
        out.push((await q(`select * from ${prefix}stats_daily($1,$2,$3,$4)`, [ids.ws, from, to, biz])).rows);
        out.push((await q(`select * from ${prefix}stats_expenses_by_category($1,$2,$3,$4,50) order by label, color`, [ids.ws, from, to, biz])).rows);
      }
    }
    return out;
  }

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    ids.alice = (await q("insert into auth.users (email) values ('a@x.com') returning id")).rows[0].id;
    ids.bob = (await q("insert into auth.users (email) values ('b@x.com') returning id")).rows[0].id;
    ids.ws = (await q("select id from workspaces where owner_id=$1", [ids.alice])).rows[0].id;
    ids.bWs = (await q("select id from workspaces where owner_id=$1", [ids.bob])).rows[0].id;
    const biz = async (name: string, general = false) => (await q("insert into businesses (workspace_id,user_id,name,is_general) values ($1,$2,$3,$4) returning id", [ids.ws, ids.alice, name, general])).rows[0].id;
    ids.a = await biz("Akerra"); ids.b = await biz("Oholtza"); ids.gen = await biz("Gastos generales", true);
    // Pedidos de todos los canales (y uno cancelado), ingresos, gastos con categoría y un gasto repartido.
    await order(ids.a, "2026-11-03", "Wallapop", [[1, 2000]]);
    await order(ids.a, "2026-11-03", "Tienda web", [[2, 1990]]);
    await order(ids.a, "2026-11-10", "Shopify", [[1, 1250], [1, 999]]);
    await order(ids.a, "2026-11-12", "Vinted", [[1, 1500]], "cancelado");
    await order(ids.a, "2026-10-01", null, [[3, 1000]]);
    await order(ids.b, "2026-11-03", "Etsy", [[1, 4500]]);
    await order(ids.b, "2026-11-20", "Bizum", [[1, 800]], "sin_hacer");
    const cat = (await q("insert into expense_categories (workspace_id,user_id,name,color) values ($1,$2,'Material','#ff0000') returning id", [ids.ws, ids.alice])).rows[0].id;
    await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents,category_id) values ($1,$2,$3,'2026-11-05',1234,$4)", [ids.ws, ids.alice, ids.a, cat]);
    await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents) values ($1,$2,$3,'2026-11-03',500)", [ids.ws, ids.alice, ids.b]);
    const e = (await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents) values ($1,$2,$3,'2026-11-01',9000) returning id", [ids.ws, ids.alice, ids.gen])).rows[0].id;
    await q("insert into expense_splits (workspace_id,user_id,expense_id,business_id,percent_bp) values ($1,$2,$3,$4,5000),($1,$2,$3,$5,5000)", [ids.ws, ids.alice, e, ids.a, ids.b]);
    await q("insert into incomes (workspace_id,user_id,business_id,income_date,source,amount_cents) values ($1,$2,$3,'2026-11-03','Mercadillo',3000)", [ids.ws, ids.alice, ids.a]);
    await installLegacyStats();
  });
  afterAll(async () => {
    await q("drop function if exists public.legacy_stats_totals, public.legacy_stats_monthly, public.legacy_stats_daily, public.legacy_stats_expenses_by_category");
    await db.end();
  });

  it("sin reglas: comisión 0 en todos los pedidos y TODAS las cifras idénticas a las de antes", async () => {
    expect((await q("select count(*)::int n from orders where fee_cents <> 0")).rows[0].n).toBe(0);
    expect(await snapshot("")).toEqual(await snapshot("legacy_"));
  });

  it("con reglas: cada pedido guarda su comisión (igual que fees.ts) y resta en stats_* como «Comisiones»", async () => {
    const before = await snapshot("");
    await q(`insert into channel_fees (workspace_id,user_id,business_id,channel,percent_bp,fixed_cents) values
      ($1,$2,$3,'wallapop',1000,0), ($1,$2,$3,'Shopify',210,25), ($1,$2,$3,'Web',150,0), ($1,$2,$3,'Vinted',500,0),
      ($1,$2,$4,'Etsy',1050,30), ($1,$2,$4,'Bizum',0,0)`, [ids.ws, ids.alice, ids.a, ids.b]);
    const rules = (await q("select business_id, channel, percent_bp, fixed_cents from channel_fees")).rows;
    const orders = (await q("select id, business_id, channel, total_cents, fee_cents, status from orders")).rows;
    for (const o of orders) {
      expect(Number(o.fee_cents)).toBe(feeForOrder(Number(o.total_cents), o.channel, rules.filter((r) => r.business_id === o.business_id)));
    }
    // Wallapop 20 € → 2 €; Tienda web 39,80 € al 1,5 % → 0,60 €; Shopify 22,49 € → 0,47 + 0,25 €; Etsy 45 € → 4,73 + 0,30 €.
    const by = Object.fromEntries(orders.map((o) => [o.channel ?? "-", Number(o.fee_cents)]));
    expect(by).toMatchObject({ Wallapop: 200, "Tienda web": 60, Shopify: 72, Etsy: 503, Bizum: 0, Vinted: 75, "-": 0 });

    const tot = async (biz: string | null, from = "2026-11-01", to = "2026-11-30") =>
      (await as(ids.alice, (c) => c.query("select sum(income_cents)::int inc, sum(expense_cents)::int exp from stats_totals($1,$2,$3,$4)", [ids.ws, from, to, biz]))).rows[0];
    const legacy = async (biz: string | null) => (await q("select sum(income_cents)::int inc, sum(expense_cents)::int exp from legacy_stats_totals($1,'2026-11-01','2026-11-30',$2)", [ids.ws, biz])).rows[0];
    // Akerra: Wallapop + web + Shopify (el de Vinted está cancelado y no cuenta).
    expect(await tot(ids.a)).toEqual({ inc: (await legacy(ids.a)).inc, exp: (await legacy(ids.a)).exp + 200 + 60 + 72 });
    expect(await tot(null)).toEqual({ inc: (await legacy(null)).inc, exp: (await legacy(null)).exp + 200 + 60 + 72 + 503 });
    const day = (await q("select expense_cents from stats_daily($1,'2026-11-03','2026-11-03',$2)", [ids.ws, ids.a])).rows[0];
    const legacyDay = (await q("select expense_cents from legacy_stats_daily($1,'2026-11-03','2026-11-03',$2)", [ids.ws, ids.a])).rows[0];
    expect(Number(day.expense_cents)).toBe(Number(legacyDay.expense_cents) + 260);
    const month = (await q("select expense_cents from stats_monthly($1,'2026-11-01','2026-11-30',null)", [ids.ws])).rows[0];
    expect(Number(month.expense_cents)).toBe((await legacy(null)).exp + 835);
    const cats = (await q("select label, amount_cents from stats_expenses_by_category($1,'2026-11-01','2026-11-30',$2,8)", [ids.ws, ids.a])).rows;
    expect(cats.find((r) => r.label === "Comisiones")?.amount_cents).toBe("332");
    expect(await snapshot("")).not.toEqual(before);
  });

  it("cambiar o borrar una regla recalcula los pedidos del negocio; cambiar el total o el canal también", async () => {
    const w = (await q("select id from orders where channel='Wallapop'")).rows[0].id;
    await q("update channel_fees set percent_bp=500, fixed_cents=10 where channel='wallapop'");
    expect(await fee(w)).toBe(110);
    await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'Gorra',1,1000)", [ids.ws, ids.alice, w]);
    expect(await fee(w)).toBe(160);
    await q("update orders set channel='Instagram' where id=$1", [w]);
    expect(await fee(w)).toBe(0);
    await q("update orders set channel='WALLAPÓP (envío)' where id=$1", [w]);
    expect(await fee(w)).toBe(160);
    await q("update orders set fee_cents=999999 where id=$1", [w]); // no se puede forzar a mano
    expect(await fee(w)).toBe(160);
    await q("delete from channel_fees where channel='wallapop'");
    expect(await fee(w)).toBe(0);
    // Un pedido de 0 € o con comisión fija mayor que el total: nunca más que el total.
    await q("insert into channel_fees (workspace_id,user_id,business_id,channel,percent_bp,fixed_cents) values ($1,$2,$3,'Mercadillo',0,500)", [ids.ws, ids.alice, ids.a]);
    const small = await order(ids.a, "2026-11-04", "Mercadillo", [[1, 300]]);
    expect(await fee(small)).toBe(300);
    const empty = (await q("insert into orders (workspace_id,user_id,business_id,channel) values ($1,$2,$3,'Mercadillo') returning id", [ids.ws, ids.alice, ids.a])).rows[0].id;
    expect(await fee(empty)).toBe(0);
  });

  it("reglas válidas: canal con letras, 0–50 %, fijo 0–100 €, una por canal (sin mayúsculas ni acentos) y negocio", async () => {
    const ins = (channel: string, bp: number, fixed = 0, biz = ids.a) =>
      q("insert into channel_fees (workspace_id,user_id,business_id,channel,percent_bp,fixed_cents) values ($1,$2,$3,$4,$5,$6)", [ids.ws, ids.alice, biz, channel, bp, fixed]);
    await expect(ins("---", 100)).rejects.toThrow();
    await expect(ins("Amazon", 5001)).rejects.toThrow();
    await expect(ins("Amazon", -1)).rejects.toThrow();
    await expect(ins("Amazon", 100, 10001)).rejects.toThrow();
    await expect(ins("SHOPIFY", 100)).rejects.toThrow(); // ya hay «Shopify» en Akerra
    await ins("SHOPIFY", 100, 0, ids.b); // en otro negocio sí
  });

  it("RLS: solo el espacio ve y toca sus reglas; no se enlazan a un negocio de otro espacio; se borran con el negocio", async () => {
    expect((await as(ids.bob, (c) => c.query("select * from channel_fees"))).rowCount).toBe(0);
    expect((await as(ids.alice, (c) => c.query("select * from channel_fees"))).rowCount).toBeGreaterThan(0);
    await expect(as(ids.bob, (c) => c.query("insert into channel_fees (workspace_id,user_id,business_id,channel) values ($1,$2,$3,'Hack')", [ids.ws, ids.bob, ids.a]))).rejects.toThrow();
    expect((await as(ids.bob, (c) => c.query("update channel_fees set percent_bp=0 returning id"))).rowCount).toBe(0);
    expect((await as(ids.bob, (c) => c.query("delete from channel_fees returning id"))).rowCount).toBe(0);
    const bobBiz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Ajeno') returning id", [ids.bWs, ids.bob])).rows[0].id;
    await expect(q("insert into channel_fees (workspace_id,user_id,business_id,channel) values ($1,$2,$3,'X')", [ids.ws, ids.alice, bobBiz])).rejects.toThrow();
    // Como alice (miembro) sí puede crear, cambiar y borrar; y el pedido se recalcula aunque lo haga desde la app.
    const o = await order(ids.b, "2026-11-21", "Amazon", [[1, 1000]]);
    await as(ids.alice, async (c) => {
      await c.query("insert into channel_fees (workspace_id,user_id,business_id,channel,percent_bp) values ($1,$2,$3,'Amazon',1500)", [ids.ws, ids.alice, ids.b]);
      expect(Number((await c.query("select fee_cents from orders where id=$1", [o])).rows[0].fee_cents)).toBe(150);
    });
    // Nadie llama directamente a las funciones internas.
    await expect(as(ids.alice, (c) => c.query("select public.order_fee_for($1,$2,'Amazon',1000)", [ids.ws, ids.b]))).rejects.toThrow();
    await q("delete from businesses where id=$1", [ids.b]);
    expect((await q("select count(*)::int n from channel_fees where business_id=$1", [ids.b])).rows[0].n).toBe(0);
  });

  it("contacto del cliente y último recordatorio: columnas opcionales con tope de longitud; payment_note ≤ 200", async () => {
    const o = await order(ids.a, "2026-11-22", null, [[1, 100]]);
    await q("update orders set customer_phone='600111222', customer_instagram='@ana', customer_email='ana@x.com', last_reminder_at=now() where id=$1", [o]);
    await expect(q("update orders set customer_phone=repeat('1',21) where id=$1", [o])).rejects.toThrow();
    await expect(q("update businesses set payment_note=repeat('x',201) where id=$1", [ids.a])).rejects.toThrow();
    await q("update businesses set payment_note='Bizum al 600 111 222' where id=$1", [ids.a]);
    expect((await as(ids.bob, (c) => c.query("select customer_phone from orders where id=$1", [o]))).rowCount).toBe(0);
  });
});
