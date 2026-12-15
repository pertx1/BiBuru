import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/** Stock parado (`stock_idle`, coste por unidad) y colchón de contenido + modo descanso (`rest_periods`, objetivo en `user_ui_prefs`). */
d("stock parado y modo descanso", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", carol: "", ws: "", bWs: "", biz: "", item: "", mug: "", rest: "" };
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
    ids.carol = (await q("insert into auth.users (email) values ('c@x.com') returning id")).rows[0].id;
    ids.ws = (await q("select id from workspaces where owner_id=$1", [ids.alice])).rows[0].id;
    ids.bWs = (await q("select id from workspaces where owner_id=$1", [ids.bob])).rows[0].id;
    await q("insert into workspace_members (workspace_id, user_id, role) values ($1,$2,'member')", [ids.ws, ids.carol]);
    ids.biz = (await q("insert into businesses (workspace_id,user_id,name,production_enabled) values ($1,$2,'Akerra',true) returning id", [ids.ws, ids.alice])).rows[0].id;
    const prod = (await q("insert into products (workspace_id,user_id,business_id,name,cost_cents) values ($1,$2,$3,'Taza',350) returning id", [ids.ws, ids.alice, ids.biz])).rows[0].id;
    ids.item = (await q("insert into stock_items (workspace_id,user_id,business_id,name,quantity,created_at) values ($1,$2,$3,'Llavero',5,'2026-08-01') returning id", [ids.ws, ids.alice, ids.biz])).rows[0].id;
    ids.mug = (await q("insert into stock_items (workspace_id,user_id,business_id,name,quantity,product_id) values ($1,$2,$3,'Taza blanca',2,$4) returning id", [ids.ws, ids.alice, ids.biz, prod])).rows[0].id;
    await q("insert into stock_items (workspace_id,user_id,business_id,name,quantity) values ($1,$2,$3,'Agotado',0)", [ids.ws, ids.alice, ids.biz]);
    await q("insert into tshirt_stocks (workspace_id,user_id,business_id,model,size,quantity,unit_cost_cents) values ($1,$2,$3,'Negra','M',3,420)", [ids.ws, ids.alice, ids.biz]);
    await q("insert into dtf_designs (workspace_id,user_id,business_id,name,kind) values ($1,$2,$3,'Gatazka','paired')", [ids.ws, ids.alice, ids.biz]);
    await q("insert into dtf_stocks (workspace_id,user_id,business_id,name,variant,quantity) values ($1,$2,$3,'Gatazka','BLANCO',4),($1,$2,$3,'Gatazka','UNICO',9)", [ids.ws, ids.alice, ids.biz]);
    const mv = "insert into stock_movements (workspace_id,user_id,business_id,item_key,label,kind,delta,moved_on) values ($1,$2,$3,$4,'x',$5,$6,$7)";
    await q(mv, [ids.ws, ids.alice, ids.biz, `item|${ids.mug}`, "entrada", 5, "2026-07-01"]);
    await q(mv, [ids.ws, ids.alice, ids.biz, `item|${ids.mug}`, "salida", -2, "2026-09-10"]);
    await q(mv, [ids.ws, ids.alice, ids.biz, `item|${ids.mug}`, "salida", -1, "2026-10-05"]);
    await q(mv, [ids.ws, ids.alice, ids.biz, "tshirt|Negra|M", "entrada", 3, "2026-11-01"]);
  });
  afterAll(async () => { await db.end(); });

  it("stock_idle: última salida, desde cuándo está y costes", async () => {
    const rows = (await as(ids.alice, (c) => c.query("select *, last_out_on::text as lo, entered_on::text as eo from stock_idle($1)", [ids.ws]))).rows;
    const by = new Map(rows.map((r) => [r.item_key, r]));
    expect(rows).toHaveLength(4); // sin el agotado ni el DTF fuera del catálogo (UNICO de un diseño «paired»)
    const mug = by.get(`item|${ids.mug}`);
    expect(mug.lo).toBe("2026-10-05");
    expect(mug.eo).toBe("2026-07-01"); // primer movimiento antes del alta
    expect(mug.product_cost_cents).toBe(350);
    expect(mug.unit_cost_cents).toBeNull();
    const key = by.get(`item|${ids.item}`);
    expect(key.last_out_on).toBeNull();
    expect(key.eo).toBe("2026-08-01");
    expect(by.get("tshirt|Negra|M")).toMatchObject({ kind: "tshirt", quantity: 3, unit_cost_cents: 420 });
    expect(by.get("dtf|Gatazka|BLANCO")).toMatchObject({ kind: "dtf", quantity: 4 });
    expect((await as(ids.alice, (c) => c.query("select * from stock_idle($1,$2)", [ids.ws, ids.biz]))).rows).toHaveLength(4);
  });

  it("stock_idle respeta RLS y la Producción apagada", async () => {
    expect((await as(ids.bob, (c) => c.query("select * from stock_idle($1)", [ids.ws]))).rows).toHaveLength(0);
    await q("update businesses set production_enabled=false where id=$1", [ids.biz]);
    try {
      const rows = (await as(ids.alice, (c) => c.query("select item_key from stock_idle($1)", [ids.ws]))).rows;
      expect(rows.every((r) => r.item_key.startsWith("item|"))).toBe(true);
    } finally { await q("update businesses set production_enabled=true where id=$1", [ids.biz]); }
  });

  it("coste por unidad: nulo o entre 0 y 100.000 €", async () => {
    await expect(q("update stock_items set unit_cost_cents=-1 where id=$1", [ids.item])).rejects.toThrow(/check/);
    expect((await q("update stock_items set unit_cost_cents=null where id=$1", [ids.item])).rowCount).toBe(1);
    expect((await as(ids.bob, (c) => c.query("update tshirt_stocks set unit_cost_cents=1"))).rowCount).toBe(0);
  });

  it("descansos: solo los ve y cambia su dueña (ni un socio del mismo espacio)", async () => {
    await db.query("begin");
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [ids.alice]);
    ids.rest = (await db.query("insert into rest_periods (workspace_id, starts_on, ends_on, note) values ($1,'2026-12-24','2026-12-26','Navidad') returning id", [ids.ws])).rows[0].id;
    await db.query("commit");
    expect((await as(ids.alice, (c) => c.query("select id from rest_periods"))).rows).toHaveLength(1);
    for (const uid of [ids.bob, ids.carol]) {
      expect((await as(uid, (c) => c.query("select id from rest_periods"))).rows).toHaveLength(0);
      expect((await as(uid, (c) => c.query("delete from rest_periods"))).rowCount).toBe(0);
    }
    await expect(as(ids.bob, (c) => c.query("insert into rest_periods (workspace_id, starts_on, ends_on) values ($1,'2026-12-24','2026-12-24')", [ids.ws]))).rejects.toThrow(/row-level security/);
    await expect(as(ids.bob, (c) => c.query("insert into rest_periods (workspace_id, user_id, starts_on, ends_on) values ($1,$2,'2026-12-24','2026-12-24')", [ids.bWs, ids.alice]))).rejects.toThrow(/row-level security/);
  });

  it("descansos: fin después del inicio, máximo un año y horas coherentes", async () => {
    const ins = "insert into rest_periods (workspace_id, starts_on, ends_on, start_time, end_time) values ($1,$2,$3,$4,$5)";
    await expect(as(ids.alice, (c) => c.query(ins, [ids.ws, "2026-12-26", "2026-12-24", null, null]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query(ins, [ids.ws, "2026-01-01", "2027-06-01", null, null]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query(ins, [ids.ws, "2026-12-24", "2026-12-24", "18:00", "10:00"]))).rejects.toThrow(/check/);
    expect((await as(ids.alice, (c) => c.query(ins, [ids.ws, "2026-12-24", "2026-12-24", "15:00", "21:00"]))).rowCount).toBe(1);
  });

  it("objetivo del colchón: 7 por defecto, entre 1 y 60", async () => {
    const r = await as(ids.alice, (c) => c.query("insert into user_ui_prefs (workspace_id) values ($1) returning content_buffer_days", [ids.ws]));
    expect(r.rows[0].content_buffer_days).toBe(7);
    await expect(as(ids.alice, (c) => c.query("insert into user_ui_prefs (workspace_id, content_buffer_days) values ($1, 0)", [ids.ws]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query("insert into user_ui_prefs (workspace_id, content_buffer_days) values ($1, 61)", [ids.ws]))).rejects.toThrow(/check/);
  });
});
