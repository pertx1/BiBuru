import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/** Aprender: `learn_progress` (RLS por persona, como ruta_progress). */
d("aprender", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", carol: "", ws: "", bWs: "" };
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
  });
  afterAll(async () => { await db.end(); });

  it("progreso: solo lo ve y cambia su dueña (ni una socia del mismo espacio)", async () => {
    await db.query("begin");
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [ids.alice]);
    await db.query(`insert into learn_progress (workspace_id, xp, lessons, days, review) values ($1, 15, '{"precio-1":{"d":"2026-12-16","n":1,"b":90}}', '{"2026-12-16":15}', '{"precio-1-3":{"b":1,"d":"2026-12-17"}}')`, [ids.ws]);
    await db.query("commit");
    const mine = (await as(ids.alice, (c) => c.query("select xp, course_id, days from learn_progress"))).rows;
    expect(mine).toEqual([{ xp: 15, course_id: null, days: { "2026-12-16": 15 } }]);
    for (const uid of [ids.bob, ids.carol]) {
      expect((await as(uid, (c) => c.query("select id from learn_progress"))).rows).toHaveLength(0);
      expect((await as(uid, (c) => c.query("update learn_progress set xp=999"))).rowCount).toBe(0);
      expect((await as(uid, (c) => c.query("delete from learn_progress"))).rowCount).toBe(0);
    }
    // Una fila por persona y espacio; no se puede crear en un espacio ajeno ni a nombre de otra.
    await expect(as(ids.alice, (c) => c.query("insert into learn_progress (workspace_id) values ($1)", [ids.ws]))).rejects.toThrow(/duplicate/);
    await expect(as(ids.bob, (c) => c.query("insert into learn_progress (workspace_id) values ($1)", [ids.ws]))).rejects.toThrow(/row-level security/);
    await expect(as(ids.bob, (c) => c.query("insert into learn_progress (workspace_id, user_id) values ($1,$2)", [ids.bWs, ids.alice]))).rejects.toThrow(/row-level security/);
    // La socia sí puede tener su propio progreso en el espacio compartido.
    expect((await as(ids.carol, (c) => c.query("insert into learn_progress (workspace_id) values ($1) returning xp", [ids.ws]))).rows).toEqual([{ xp: 0 }]);
  });

  it("solo objetos jsonb y XP dentro de rango", async () => {
    await expect(as(ids.carol, (c) => c.query("insert into learn_progress (workspace_id, lessons) values ($1,'[]')", [ids.ws]))).rejects.toThrow(/check/);
    await expect(as(ids.carol, (c) => c.query("insert into learn_progress (workspace_id, review) values ($1,'1')", [ids.ws]))).rejects.toThrow(/check/);
    await expect(as(ids.carol, (c) => c.query("insert into learn_progress (workspace_id, xp) values ($1,-1)", [ids.ws]))).rejects.toThrow(/check/);
    await expect(as(ids.carol, (c) => c.query("insert into learn_progress (workspace_id, course_id) values ($1,'')", [ids.ws]))).rejects.toThrow(/check/);
  });

  it("anon no puede leer ni escribir", async () => {
    await expect(q("set role anon; select * from learn_progress").finally(() => q("reset role"))).rejects.toThrow();
  });
});
