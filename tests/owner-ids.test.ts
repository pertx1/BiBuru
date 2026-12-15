import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/** `owner_user_ids`: ids de las cuentas del dueño por correo (crons y rutas con clave). Solo el servidor. */
d("owner_user_ids", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    ids.alice = (await q("insert into auth.users (email) values ('Ana@Example.com') returning id")).rows[0].id;
    ids.bob = (await q("insert into auth.users (email) values ('bob@example.com') returning id")).rows[0].id;
  });
  afterAll(async () => { await db.end(); });

  it("devuelve solo los ids de los correos pedidos (sin distinguir mayúsculas)", async () => {
    const r = await q("select owner_user_ids($1::text[]) as id", [["ana@example.com", " nadie@example.com"]]);
    expect(r.rows.map((x) => x.id)).toEqual([ids.alice]);
    expect((await q("select owner_user_ids('{}'::text[]) as id")).rows).toHaveLength(0);
  });

  it("una cuenta normal no puede usarla", async () => {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [ids.bob]);
      await expect(db.query("select owner_user_ids(array['ana@example.com'])")).rejects.toThrow(/permission denied/);
    } finally { await db.query("rollback"); }
  });
});
