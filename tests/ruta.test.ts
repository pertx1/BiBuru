import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/** Ruta y racha: `ruta_progress` (RLS por persona), `ruta_activity_days` (días de pared) y `ruta_facts`. */
d("ruta y racha", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", carol: "", ws: "", bWs: "", biz: "" };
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
    ids.biz = (await q("insert into businesses (workspace_id,user_id,name,payment_note) values ($1,$2,'Akerra','Bizum') returning id", [ids.ws, ids.alice])).rows[0].id;
    await q("insert into products (workspace_id,user_id,business_id,name,cost_cents,price_cents) values ($1,$2,$3,'Camiseta',800,2200),($1,$2,$3,'Taza',0,0)", [ids.ws, ids.alice, ids.biz]);
    // Actividad de Alice alrededor del cambio de hora de otoño (25/10/2026, Madrid pasa de UTC+2 a UTC+1).
    await q("insert into notes (workspace_id,user_id,title,created_at) values ($1,$2,'a','2026-10-24T21:30:00Z')", [ids.ws, ids.alice]); // 23:30 del 24 (UTC+2)
    await q("insert into notes (workspace_id,user_id,title,created_at) values ($1,$2,'b','2026-10-25T22:30:00Z')", [ids.ws, ids.alice]); // 23:30 del 25 (UTC+1)
    await q("insert into expenses (workspace_id,user_id,business_id,amount_cents,created_at) values ($1,$2,$3,500,'2026-10-25T23:30:00Z')", [ids.ws, ids.alice, ids.biz]); // 00:30 del 26
    await q("insert into orders (workspace_id,user_id,business_id,customer,created_at) values ($1,$2,$3,'Ane','2026-10-27T10:00:00Z'),($1,$2,$3,'ane ','2026-10-27T11:00:00Z')", [ids.ws, ids.alice, ids.biz]);
    await q("insert into tasks (workspace_id,user_id,title,status,completed_at) values ($1,$2,'t','done','2026-10-28T09:00:00Z')", [ids.ws, ids.alice]);
    await q("insert into tasks (workspace_id,user_id,title) values ($1,$2,'abierta')", [ids.ws, ids.alice]);
    await q("insert into inbox_items (workspace_id,user_id,client_id,raw_text,captured_at) values ($1,$2,gen_random_uuid(),'idea','2026-10-29T08:00:00Z')", [ids.ws, ids.alice]);
    // Carol (socia del mismo espacio) apunta algo: no cuenta para la racha de Alice.
    await q("insert into notes (workspace_id,user_id,title,created_at) values ($1,$2,'c','2026-10-30T10:00:00Z')", [ids.ws, ids.carol]);
  });
  afterAll(async () => { await db.end(); });

  it("días con actividad: de pared en la zona, por persona y sin repetidos", async () => {
    const days = (await as(ids.alice, (c) => c.query("select day::text from ruta_activity_days($1,$2,'2026-10-01','Europe/Madrid')", [ids.ws, ids.alice])))
      .rows.map((r) => r.day);
    expect(days).toEqual(["2026-10-24", "2026-10-25", "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29"]);
    const since = (await as(ids.alice, (c) => c.query("select day::text from ruta_activity_days($1,$2,'2026-10-27','Europe/Madrid')", [ids.ws, ids.alice]))).rows;
    expect(since.map((r) => r.day)).toEqual(["2026-10-27", "2026-10-28", "2026-10-29"]);
    // En UTC los días cambian (prueba de que se usa la zona).
    const utc = (await as(ids.alice, (c) => c.query("select day::text from ruta_activity_days($1,$2,'2026-10-01','UTC')", [ids.ws, ids.alice]))).rows.map((r) => r.day);
    expect(utc).toContain("2026-10-25");
    expect(utc).not.toContain("2026-10-26");
    // Bob, de otro espacio, no ve nada (RLS).
    expect((await as(ids.bob, (c) => c.query("select * from ruta_activity_days($1,$2,'2026-10-01')", [ids.ws, ids.alice]))).rows).toHaveLength(0);
  });

  it("hechos para las misiones automáticas", async () => {
    const f = (await as(ids.alice, (c) => c.query("select ruta_facts($1) as f", [ids.ws]))).rows[0].f;
    expect(f).toMatchObject({ notes: 3, products: 2, products_priced: 1, products_margin: 1, expenses: 1, orders: 2, customers: 1, payment_note: 1, tasks_done: 1, inbox: 1, push: 0, savings_jars: 0 });
    const other = (await as(ids.bob, (c) => c.query("select ruta_facts($1) as f", [ids.ws]))).rows[0].f;
    expect(other).toMatchObject({ notes: 0, orders: 0, products: 0 });
    await expect(q("set role anon; select ruta_facts($1)", [ids.ws]).finally(() => q("reset role"))).rejects.toThrow();
  });

  it("progreso: solo lo ve y cambia su dueña (ni una socia del mismo espacio)", async () => {
    await db.query("begin");
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [ids.alice]);
    await db.query(`insert into ruta_progress (workspace_id, route_id, missions) values ($1,'primera-venta','{"start":"2026-10-24"}')`, [ids.ws]);
    await db.query("commit");
    expect((await as(ids.alice, (c) => c.query("select route_id, best_streak from ruta_progress"))).rows).toEqual([{ route_id: "primera-venta", best_streak: 0 }]);
    for (const uid of [ids.bob, ids.carol]) {
      expect((await as(uid, (c) => c.query("select id from ruta_progress"))).rows).toHaveLength(0);
      expect((await as(uid, (c) => c.query("update ruta_progress set route_id='x'"))).rowCount).toBe(0);
    }
    // Una fila por persona y espacio; no se puede crear en un espacio ajeno ni a nombre de otra.
    await expect(as(ids.alice, (c) => c.query("insert into ruta_progress (workspace_id, route_id) values ($1,'organizate')", [ids.ws]))).rejects.toThrow(/duplicate/);
    await expect(as(ids.bob, (c) => c.query("insert into ruta_progress (workspace_id, route_id) values ($1,'organizate')", [ids.ws]))).rejects.toThrow(/row-level security/);
    await expect(as(ids.bob, (c) => c.query("insert into ruta_progress (workspace_id, user_id, route_id) values ($1,$2,'organizate')", [ids.bWs, ids.alice]))).rejects.toThrow(/row-level security/);
    // Solo objetos jsonb.
    await expect(as(ids.carol, (c) => c.query("insert into ruta_progress (workspace_id, route_id, missions) values ($1,'organizate','[]')", [ids.ws]))).rejects.toThrow(/check/);
  });

  it("aviso de racha: encendido en cuentas nuevas, a las 20:30", async () => {
    const r = (await q("select streak_alert_enabled, streak_alert_time::text as t from profiles where user_id=$1", [ids.alice])).rows[0];
    expect(r).toEqual({ streak_alert_enabled: true, t: "20:30:00" });
  });
});
