import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/** Gastos repartidos por porcentajes: cada negocio cuenta su parte; el céntimo que sobra va al de más porcentaje. */
d("expense_splits", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", ws: "", bWs: "", gen: "", a: "", b: "", c: "", e: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      return await fn(db);
    } finally { await db.query("rollback"); }
  }
  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    ids.alice = (await q("insert into auth.users (email) values ('a@x.com') returning id")).rows[0].id;
    ids.bob = (await q("insert into auth.users (email) values ('b@x.com') returning id")).rows[0].id;
    ids.ws = (await q("select id from workspaces where owner_id=$1", [ids.alice])).rows[0].id;
    ids.bWs = (await q("select id from workspaces where owner_id=$1", [ids.bob])).rows[0].id;
    const biz = async (name: string, general = false) => (await q("insert into businesses (workspace_id,user_id,name,is_general) values ($1,$2,$3,$4) returning id", [ids.ws, ids.alice, name, general])).rows[0].id;
    ids.gen = await biz("Gastos generales", true); ids.a = await biz("Akerra"); ids.b = await biz("Oholtza"); ids.c = await biz("Bikas");
    // Alquiler de 100 € en Gastos generales repartido a tercios entre Akerra, Oholtza y Bikas.
    ids.e = (await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents,concept,recurrence) values ($1,$2,$3,'2026-11-05',10000,'Alquiler','monthly') returning id", [ids.ws, ids.alice, ids.gen])).rows[0].id;
    await q("insert into expense_splits (workspace_id,user_id,expense_id,business_id,percent_bp) values ($1,$2,$3,$4,3333),($1,$2,$3,$5,3333),($1,$2,$3,$6,3334)", [ids.ws, ids.alice, ids.e, ids.a, ids.b, ids.c]);
    // Un gasto normal de Akerra (sin reparto).
    await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents,concept) values ($1,$2,$3,'2026-11-06',500,'Bolsas')", [ids.ws, ids.alice, ids.a]);
  });
  afterAll(async () => { await db.end(); });

  it("cada negocio cuenta su parte y la suma es exacta", async () => {
    const rows = (await as(ids.alice, (c) => c.query("select business_id, amount_cents from expense_shares($1,'2026-11-01','2026-11-30') where expense_id=$2", [ids.ws, ids.e]))).rows;
    const by = Object.fromEntries(rows.map((r) => [r.business_id, Number(r.amount_cents)]));
    expect(by).toEqual({ [ids.a]: 3333, [ids.b]: 3333, [ids.c]: 3334 });
  });

  it("stats_totals: el gasto general ya no cuenta en Gastos generales sino repartido; el total no cambia", async () => {
    const rows = (await as(ids.alice, (c) => c.query("select business_id, expense_cents from stats_totals($1,'2026-11-01','2026-11-30')", [ids.ws]))).rows;
    const by = Object.fromEntries(rows.map((r) => [r.business_id, Number(r.expense_cents)]));
    expect(by[ids.a]).toBe(3333 + 500);
    expect(by[ids.gen]).toBe(0);
    expect((Object.values(by) as number[]).reduce((s, x) => s + x, 0)).toBe(10500);
    const akerra = (await as(ids.alice, (c) => c.query("select expense_cents from stats_totals($1,'2026-11-01','2026-11-30',$2)", [ids.ws, ids.c]))).rows[0];
    expect(Number(akerra.expense_cents)).toBe(3334);
    const cat = (await as(ids.alice, (c) => c.query("select sum(amount_cents)::int s from stats_expenses_by_category($1,'2026-11-01','2026-11-30',$2)", [ids.ws, ids.b]))).rows[0];
    expect(cat.s).toBe(3333);
    const month = (await as(ids.alice, (c) => c.query("select expense_cents from stats_monthly($1,'2026-11-01','2026-11-30',$2)", [ids.ws, ids.a]))).rows[0];
    expect(Number(month.expense_cents)).toBe(3833);
  });

  it("a partes iguales sin céntimos raros (resto mayor): 90 € entre 3 = 30 + 30 + 30", async () => {
    const e = (await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents) values ($1,$2,$3,'2026-09-01',9000) returning id", [ids.ws, ids.alice, ids.gen])).rows[0].id;
    await q("insert into expense_splits (workspace_id,user_id,expense_id,business_id,percent_bp) values ($1,$2,$3,$4,3334),($1,$2,$3,$5,3333),($1,$2,$3,$6,3333)", [ids.ws, ids.alice, e, ids.a, ids.b, ids.c]);
    const rows = (await q("select amount_cents from expense_shares($1,'2026-09-01','2026-09-01') where expense_id=$2", [ids.ws, e])).rows.map((r) => Number(r.amount_cents));
    expect(rows).toEqual([3000, 3000, 3000]);
  });

  it("porcentajes que no suman 100 se normalizan (nunca se pierde ni se inventa dinero)", async () => {
    const e = (await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents) values ($1,$2,$3,'2026-10-01',999) returning id", [ids.ws, ids.alice, ids.gen])).rows[0].id;
    await q("insert into expense_splits (workspace_id,user_id,expense_id,business_id,percent_bp) values ($1,$2,$3,$4,5000),($1,$2,$3,$5,2500)", [ids.ws, ids.alice, e, ids.a, ids.b]);
    const rows = (await q("select amount_cents from expense_shares($1,'2026-10-01','2026-10-01') where expense_id=$2", [ids.ws, e])).rows.map((r) => Number(r.amount_cents));
    expect(rows.reduce((s, x) => s + x, 0)).toBe(999);
    expect(rows.sort((x, y) => y - x)).toEqual([666, 333]);
  });

  it("los recurrentes generados copian el reparto", async () => {
    const child = (await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents,recurring_parent_id) values ($1,$2,$3,'2026-12-05',10000,$4) returning id", [ids.ws, ids.alice, ids.gen, ids.e])).rows[0].id;
    expect((await q("select count(*)::int n from expense_splits where expense_id=$1", [child])).rows[0].n).toBe(3);
  });

  it("solo los del espacio ven y tocan el reparto; no se reparte a un negocio de otro espacio; se borra con el gasto", async () => {
    expect((await as(ids.bob, (c) => c.query("select * from expense_splits"))).rowCount).toBe(0);
    expect((await as(ids.bob, (c) => c.query("select * from expense_shares($1,'2026-01-01','2026-12-31')", [ids.ws]))).rowCount).toBe(0);
    const bobBiz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Ajeno') returning id", [ids.bWs, ids.bob])).rows[0].id;
    await expect(q("insert into expense_splits (workspace_id,user_id,expense_id,business_id,percent_bp) values ($1,$2,$3,$4,100)", [ids.ws, ids.alice, ids.e, bobBiz])).rejects.toThrow();
    await expect(q("insert into expense_splits (workspace_id,user_id,expense_id,business_id,percent_bp) values ($1,$2,$3,$4,0)", [ids.ws, ids.alice, ids.e, ids.gen])).rejects.toThrow();
    await q("delete from expenses where id=$1", [ids.e]);
    expect((await q("select count(*)::int n from expense_splits where expense_id=$1", [ids.e])).rows[0].n).toBe(0);
  });
});
