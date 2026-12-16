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

  it("vidas: la app no puede escribirlas; learn_hearts_step resta, recarga con la hora del servidor y suma con tope", async () => {
    // Directo desde el cliente: prohibido (ni al crear ni al cambiar).
    await expect(as(ids.alice, (c) => c.query("update learn_progress set hearts = 5"))).rejects.toThrow(/permission denied/);
    await expect(as(ids.alice, (c) => c.query("update learn_progress set hearts_at = now()"))).rejects.toThrow(/permission denied/);
    await expect(as(ids.bob, (c) => c.query("insert into learn_progress (workspace_id, hearts) values ($1, 5)", [ids.bWs]))).rejects.toThrow(/permission denied/);
    // Lo de siempre sigue funcionando.
    expect((await as(ids.alice, (c) => c.query("update learn_progress set xp = 20 returning hearts"))).rows).toEqual([{ hearts: 5 }]);

    const step = (uid: string, ws: string, d: number) => as(uid, (c) => c.query("select hearts, hearts_at from learn_hearts_step($1, $2)", [ws, d])).then((r) => r.rows[0]);
    // Un fallo con las vidas llenas: 4 y la recarga empieza ahora.
    const one = await step(ids.alice, ids.ws, -1);
    expect(one.hearts).toBe(4);
    expect(one.hearts_at).toBeInstanceOf(Date);
    await q("update learn_progress set hearts = 4, hearts_at = now() where user_id = $1", [ids.alice]);
    // Nunca baja de 0.
    await q("update learn_progress set hearts = 0, hearts_at = now() where user_id = $1", [ids.alice]);
    expect((await step(ids.alice, ids.ws, -1)).hearts).toBe(0);
    // Recarga: 12 h → +2 y conserva las 2 h sobrantes (hearts_at = antes + 10 h).
    const base: Date = (await q("update learn_progress set hearts = 0, hearts_at = now() - interval '12 hours' where user_id = $1 returning hearts_at", [ids.alice])).rows[0].hearts_at;
    const r = await step(ids.alice, ids.ws, 0);
    expect(r.hearts).toBe(2);
    expect(r.hearts_at.getTime() - base.getTime()).toBe(10 * 3600_000);
    // Muchas horas: tope 5 y se para la recarga.
    await q("update learn_progress set hearts = 1, hearts_at = now() - interval '100 hours' where user_id = $1", [ids.alice]);
    expect(await step(ids.alice, ids.ws, 0)).toEqual({ hearts: 5, hearts_at: null });
    // Ganar una (repaso sin fallos): tope 5.
    await q("update learn_progress set hearts = 4, hearts_at = now() where user_id = $1", [ids.alice]);
    expect(await step(ids.alice, ids.ws, 1)).toEqual({ hearts: 5, hearts_at: null });
    expect((await step(ids.alice, ids.ws, 1)).hearts).toBe(5);
    // Solo ±1 por llamada, y solo en un espacio propio. Crea la fila si aún no existe.
    await expect(step(ids.alice, ids.ws, 5)).rejects.toThrow(/p_delta/);
    await expect(step(ids.bob, ids.ws, -1)).rejects.toThrow(/sin acceso/);
    expect((await step(ids.bob, ids.bWs, -1)).hearts).toBe(4);
    // Sin sesión no hace nada; fuera de rango ni con permisos de servidor.
    await expect(q("select learn_hearts_step($1, -1)", [ids.ws])).rejects.toThrow(/sin sesión/);
    await expect(q("update learn_progress set hearts = 6 where user_id = $1", [ids.alice])).rejects.toThrow(/check/);
  });

  it("anon no puede leer ni escribir", async () => {
    await expect(q("set role anon; select learn_hearts_step(gen_random_uuid(), -1)").finally(() => q("reset role"))).rejects.toThrow();
    await expect(q("set role anon; select * from learn_progress").finally(() => q("reset role"))).rejects.toThrow();
  });
});
