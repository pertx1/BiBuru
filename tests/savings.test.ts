import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/** Ahorro personal: cada persona ve solo lo suyo (aunque comparta espacio) y no toca las cifras de los negocios. */
d("ahorro personal", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", carol: "", ws: "", bWs: "", biz: "", jar: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      return await fn(db);
    } finally { await db.query("rollback"); }
  }
  async function asCommit(uid: string, sql: string, p: unknown[] = []) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      const r = await db.query(sql, p);
      await db.query("commit");
      return r;
    } catch (e) { await db.query("rollback"); throw e; }
  }
  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    ids.alice = (await q("insert into auth.users (email) values ('a@x.com') returning id")).rows[0].id;
    ids.bob = (await q("insert into auth.users (email) values ('b@x.com') returning id")).rows[0].id;
    ids.carol = (await q("insert into auth.users (email) values ('c@x.com') returning id")).rows[0].id;
    ids.ws = (await q("select id from workspaces where owner_id=$1", [ids.alice])).rows[0].id;
    ids.bWs = (await q("select id from workspaces where owner_id=$1", [ids.bob])).rows[0].id;
    // Carol comparte el espacio de Alice (p. ej. un socio): ve los negocios, pero no el ahorro de Alice.
    await q("insert into workspace_members (workspace_id, user_id, role) values ($1,$2,'member')", [ids.ws, ids.carol]);
    ids.biz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Akerra') returning id", [ids.ws, ids.alice])).rows[0].id;
    await asCommit(ids.alice, "insert into personal_finance (workspace_id, opening_cents, opening_on) values ($1, 100000, '2026-12-01')", [ids.ws]);
    await asCommit(ids.alice, "insert into personal_movements (workspace_id, kind, amount_cents, moved_on, business_id) values ($1,'owner_pay',20000,'2026-12-02',$2),($1,'expense',5000,'2026-12-02',null),($1,'income',1000,'2026-12-02',null)", [ids.ws, ids.biz]);
    ids.jar = (await asCommit(ids.alice, "insert into savings_jars (workspace_id, name, emoji, target_cents, target_date) values ($1,'AirPods Max','🎧',30600,'2027-02-28') returning id", [ids.ws])).rows[0].id;
    await asCommit(ids.alice, "insert into savings_moves (workspace_id, jar_id, amount_cents, moved_on) values ($1,$2,12000,'2026-12-02')", [ids.ws, ids.jar]);
  });
  afterAll(async () => { await db.end(); });

  it("resumen: caja = inicial + me pago + ingresos − gastos; ahorro = huchas", async () => {
    const r = (await as(ids.alice, (c) => c.query("select * from personal_savings_summary($1)", [ids.ws]))).rows[0];
    expect(Number(r.opening_cents) + Number(r.owner_pay_cents) + Number(r.income_cents) - Number(r.expense_cents)).toBe(116000);
    expect(Number(r.saved_cents)).toBe(12000);
    expect(r.has_opening).toBe(true);
  });

  it("nadie más lo ve: ni otra cuenta ni alguien del mismo espacio", async () => {
    for (const uid of [ids.bob, ids.carol]) {
      for (const t of ["personal_finance", "personal_movements", "savings_jars", "savings_moves"]) {
        const n = (await as(uid, (c) => c.query(`select count(*)::int n from ${t}`))).rows[0].n;
        expect(n, `${t} visible`).toBe(0);
      }
      const upd = await as(uid, (c) => c.query("update savings_jars set name='x' where id=$1", [ids.jar]));
      expect(upd.rowCount).toBe(0);
      const del = await as(uid, (c) => c.query("delete from savings_moves"));
      expect(del.rowCount).toBe(0);
    }
    const r = (await as(ids.carol, (c) => c.query("select * from personal_savings_summary($1)", [ids.ws]))).rows[0];
    expect(Number(r.saved_cents)).toBe(0);
  });

  it("no se puede escribir en nombre de otro ni en un espacio ajeno", async () => {
    await expect(as(ids.bob, (c) => c.query("insert into savings_jars (workspace_id, name, target_cents) values ($1,'x',100)", [ids.ws]))).rejects.toThrow(/row-level security/);
    await expect(as(ids.bob, (c) => c.query("insert into savings_jars (workspace_id, user_id, name, target_cents) values ($1,$2,'x',100)", [ids.bWs, ids.alice]))).rejects.toThrow(/row-level security/);
    // Un movimiento de Bob no puede apuntar a una hucha de otro espacio (FK compuesta).
    await expect(as(ids.bob, (c) => c.query("insert into savings_moves (workspace_id, jar_id, amount_cents, moved_on) values ($1,$2,100,'2026-12-02')", [ids.bWs, ids.jar]))).rejects.toThrow(/foreign key/);
  });

  it("restricciones: importes positivos, tipos y estados válidos, un ajuste por persona y espacio", async () => {
    await expect(as(ids.alice, (c) => c.query("insert into personal_movements (workspace_id, kind, amount_cents, moved_on) values ($1,'income',0,'2026-12-02')", [ids.ws]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query("insert into personal_movements (workspace_id, kind, amount_cents, moved_on) values ($1,'regalo',100,'2026-12-02')", [ids.ws]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query("insert into savings_moves (workspace_id, jar_id, amount_cents, moved_on) values ($1,$2,0,'2026-12-02')", [ids.ws, ids.jar]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query("update savings_jars set status='perdida' where id=$1", [ids.jar]))).rejects.toThrow(/check/);
    await expect(as(ids.alice, (c) => c.query("insert into personal_finance (workspace_id, opening_cents) values ($1, 1)", [ids.ws]))).rejects.toThrow(/duplicate/);
  });

  it("huchas sin meta (Ahorro general) sí; meta 0 o negativa no", async () => {
    const r = await as(ids.alice, (c) => c.query("insert into savings_jars (workspace_id, name) values ($1,'Ahorro general') returning target_cents", [ids.ws]));
    expect(r.rows[0].target_cents).toBeNull();
    await expect(as(ids.alice, (c) => c.query("insert into savings_jars (workspace_id, name, target_cents) values ($1,'x',0)", [ids.ws]))).rejects.toThrow(/check/);
  });

  it("no cambia ninguna cifra de los negocios", async () => {
    const r = (await as(ids.alice, (c) => c.query("select coalesce(sum(income_cents),0)::int i, coalesce(sum(expense_cents),0)::int e from stats_totals($1,'2026-12-01','2026-12-31')", [ids.ws]))).rows[0];
    expect(r).toEqual({ i: 0, e: 0 });
  });

  it("borrar el negocio deja el «me pago» sin negocio (no se pierde el movimiento)", async () => {
    await q("delete from businesses where id=$1", [ids.biz]);
    const r = (await as(ids.alice, (c) => c.query("select business_id from personal_movements where kind='owner_pay'"))).rows;
    expect(r).toEqual([{ business_id: null }]);
  });
});
