import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Estudio IA (migración 20261217002000): saldo de créditos por persona, generaciones y movimientos. La app solo LEE lo suyo;
 * reservar, devolver, recargar y regalar van por funciones `security definer` que solo ejecuta el servidor, y el saldo nunca
 * queda negativo (bloqueo `for update`).
 */
d("Estudio IA", () => {
  const db = new Client({ connectionString: url });
  const other = new Client({ connectionString: url });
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
  const balance = async (uid: string) => (await q("select balance from studio_wallets where user_id=$1", [uid])).rows[0]?.balance ?? 0;
  const reserve = (uid: string, ws: string, credits: number, o: { model?: string; ref?: string | null; consent?: boolean; c?: Client } = {}) =>
    (o.c ?? db).query("select studio_reserve($1,$2,$3,'Una taza azul','9:16',null,$4,$5,$6,1000,950) as id", [uid, ws, o.model ?? "nano-banana", o.ref ?? null, o.consent ?? false, credits]);
  const gift = (uid: string, key: string, credits: number) => q("select studio_gift($1,$2,$3,'prueba') as ok", [uid, key, credits]);

  beforeAll(async () => {
    await db.connect();
    await other.connect();
    await q("truncate auth.users cascade");
    for (const k of ["alice", "bob", "carol"] as const) ids[k] = (await q("insert into auth.users (email) values ($1) returning id", [`${k}@x.com`])).rows[0].id;
    ids.ws = (await q("select id from workspaces where owner_id=$1", [ids.alice])).rows[0].id;
    ids.bWs = (await q("select id from workspaces where owner_id=$1", [ids.bob])).rows[0].id;
    // Carol comparte el espacio de Alice: aun así no ve sus créditos ni sus generaciones (son de la persona).
    await q("insert into workspace_members (workspace_id, user_id, role) values ($1,$2,'member')", [ids.ws, ids.carol]);
  });
  afterAll(async () => { await other.end(); await db.end(); });

  it("catálogo sembrado: los modelos sin precio confirmado están desactivados", async () => {
    const rows = (await q("select id, active, usd_micro_per_unit from studio_models order by sort")).rows;
    expect(rows.length).toBeGreaterThanOrEqual(8);
    for (const r of rows) if (r.usd_micro_per_unit == null) expect(r.active).toBe(false);
    expect(rows.find((r) => r.id === "ideogram")?.active).toBe(false);
    await expect(q("update studio_models set active = true where id = 'ideogram'")).rejects.toThrow(/check/);
  });

  it("regalo idempotente por clave y reserva sin saldo negativo", async () => {
    expect((await gift(ids.alice, "plan:2026-12", 60)).rows[0].ok).toBe(true);
    expect((await gift(ids.alice, "plan:2026-12", 60)).rows[0].ok).toBe(false);
    expect(await balance(ids.alice)).toBe(60);
    const { rows } = await reserve(ids.alice, ids.ws, 35);
    expect(rows[0].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await balance(ids.alice)).toBe(25);
    await expect(reserve(ids.alice, ids.ws, 26)).rejects.toThrow(/insufficient_credits/);
    expect(await balance(ids.alice)).toBe(25);
    expect((await q("select count(*)::int as n from studio_generations where user_id=$1", [ids.alice])).rows[0].n).toBe(1);
    const led = (await q("select kind, credits, balance_after from studio_ledger where user_id=$1 order by created_at", [ids.alice])).rows;
    expect(led).toEqual([{ kind: "gift", credits: 60, balance_after: 60 }, { kind: "spend", credits: -35, balance_after: 25 }]);
  });

  it("dos reservas a la vez no gastan más de lo que hay (bloqueo)", async () => {
    await gift(ids.bob, "x1", 50);
    await db.query("begin");
    await other.query("begin");
    await reserve(ids.bob, ids.bWs, 30);
    const second = reserve(ids.bob, ids.bWs, 30, { c: other }).then(() => "ok", (e: Error) => e.message);
    await new Promise((r) => setTimeout(r, 150));
    await db.query("commit");
    expect(await second).toMatch(/insufficient_credits/);
    await other.query("rollback");
    expect(await balance(ids.bob)).toBe(20);
  });

  it("solo en un espacio del que es miembro, con un modelo activo y con permiso si hay foto", async () => {
    await expect(reserve(ids.alice, ids.bWs, 1)).rejects.toThrow(/not_member/);
    await expect(reserve(ids.alice, ids.ws, 1, { model: "ideogram" })).rejects.toThrow(/model_inactive/);
    await expect(reserve(ids.alice, ids.ws, 1, { ref: `${ids.ws}/${ids.alice}/ref/a.jpg`, consent: false })).rejects.toThrow(/check/);
    const { rows } = await reserve(ids.alice, ids.ws, 1, { model: "kling-2-6", ref: `${ids.ws}/${ids.alice}/ref/a.jpg`, consent: true });
    const g = (await q("select ref_consent, ref_consent_at, kind from studio_generations where id=$1", [rows[0].id])).rows[0];
    expect(g.ref_consent).toBe(true);
    expect(g.ref_consent_at).not.toBeNull();
    expect(g.kind).toBe("video");
  });

  it("devolución una sola vez; una hecha no se devuelve", async () => {
    const before = await balance(ids.alice);
    const id = (await reserve(ids.alice, ids.ws, 4)).rows[0].id;
    expect(await balance(ids.alice)).toBe(before - 4);
    expect((await q("select studio_refund($1,'blocked','Rechazada') as ok", [id])).rows[0].ok).toBe(true);
    expect((await q("select studio_refund($1,'failed','otra vez') as ok", [id])).rows[0].ok).toBe(false);
    expect(await balance(ids.alice)).toBe(before);
    expect((await q("select status, refunded_at is not null as r from studio_generations where id=$1", [id])).rows[0]).toEqual({ status: "blocked", r: true });
    const done = (await reserve(ids.alice, ids.ws, 2)).rows[0].id;
    await q("update studio_generations set status='done' where id=$1", [done]);
    expect((await q("select studio_refund($1,'failed','x') as ok", [done])).rows[0].ok).toBe(false);
    await expect(q("select studio_refund($1,'done','x')", [done])).rejects.toThrow(/bad_status/);
  });

  it("recarga idempotente por sesión de Stripe", async () => {
    const b = await balance(ids.carol);
    expect((await q("select studio_topup($1,'cs_test_1',265,499) as r", [ids.carol])).rows[0].r).toBe("credited");
    expect((await q("select studio_topup($1,'cs_test_1',265,499) as r", [ids.carol])).rows[0].r).toBe("duplicate");
    expect(await balance(ids.carol)).toBe(b + 265);
    await expect(q("select studio_topup($1,'cs_test_2',0,499)", [ids.carol])).rejects.toThrow(/bad_topup/);
  });

  it("gasto del mes: lo devuelto no cuenta", async () => {
    const spent = Number((await q("select studio_month_cost() as c")).rows[0].c);
    const notRefunded = Number((await q("select coalesce(sum(cost_eur_micro),0) as c from studio_generations where refunded_at is null")).rows[0].c);
    expect(spent).toBe(notRefunded);
    expect(spent).toBeGreaterThan(0);
  });

  it("cada persona solo LEE lo suyo, aunque comparta espacio; nadie escribe ni ejecuta las funciones", async () => {
    await as(ids.alice, async (c) => {
      expect((await c.query("select count(*)::int as n from studio_generations")).rows[0].n).toBeGreaterThan(0);
      expect((await c.query("select user_id from studio_wallets")).rows.map((r) => r.user_id)).toEqual([ids.alice]);
      expect((await c.query("select count(*)::int as n from studio_ledger where user_id <> $1", [ids.alice])).rows[0].n).toBe(0);
      expect((await c.query("select count(*)::int as n from studio_models")).rows[0].n).toBeGreaterThan(0);
      expect((await c.query("select count(*)::int as n from studio_settings")).rows[0].n).toBe(1);
    });
    await as(ids.carol, async (c) => {
      expect((await c.query("select count(*)::int as n from studio_generations")).rows[0].n).toBe(0);
    });
    for (const sql of [
      "update studio_wallets set balance = 99999",
      "insert into studio_ledger (user_id, kind, credits, balance_after) values (auth.uid(), 'gift', 1000, 1000)",
      "update studio_models set usd_micro_per_unit = 1",
      "update studio_settings set min_profit_cents = 0",
      `select studio_gift(auth.uid(), 'yo', 1000, 'gratis')`,
      `select studio_topup(auth.uid(), 'cs_falso', 1000, 0)`,
      `select studio_apply(auth.uid(), 1000)`,
      `select studio_month_cost()`,
    ]) {
      await expect(as(ids.alice, (c) => c.query(sql)), sql).rejects.toThrow(/permission denied/);
    }
    await expect(as(ids.alice, (c) => c.query("select studio_reserve(auth.uid(), $1, 'nano-banana', 'hola', '9:16', null, null, false, 1, 0, 0)", [ids.ws]))).rejects.toThrow(/permission denied/);
    const anonDenied = await db.query("begin").then(async () => {
      try { await db.query("set local role anon"); await db.query("select * from studio_models"); return false; } catch { return true; } finally { await db.query("rollback"); }
    });
    expect(anonDenied).toBe(true);
  });

  it("/estudio no puede ser un nombre de link in bio", async () => {
    expect((await q("select bio_slug_reserved('estudio') as r")).rows[0].r).toBe(true);
  });
});
