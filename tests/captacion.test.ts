import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Captación: `leads` (solicitudes de /centros) y `funnel_events` (embudo anónimo). Solo el servidor (service_role) los toca,
 * siempre por `submit_lead` / `funnel_track` (con límite) y `funnel_daily` (panel del dueño).
 */
d("leads y embudo", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function asRole<T>(role: string, fn: () => Promise<T>, uid?: string) {
    await q("begin");
    try {
      await q(`set local role ${role}`);
      if (uid) await q("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      return await fn();
    } finally { await q("rollback"); }
  }
  const lead = (email: string) => q("select submit_lead('IES Ejemplo','Ana',$1,null,'Profesora','Valencia',60,'Hola','tiktok') as r", [email]).then((r) => r.rows[0].r);
  const track = (event: string, anon: string, source: string | null = null, path = "/conoce") =>
    q("select funnel_track($1,$2,$3,$4,null,null) as r", [event, anon, path, source]).then((r) => r.rows[0].r);
  const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    await q("truncate leads, funnel_events");
    ids.alice = (await q("insert into auth.users (email) values ('a@x.com') returning id")).rows[0].id;
  });
  afterAll(async () => { await db.end(); });

  it("nadie de la app ni anónimo puede leer, escribir ni llamar a las funciones", async () => {
    for (const role of ["anon", "authenticated"]) {
      await asRole(role, async () => { await expect(q("select * from leads")).rejects.toThrow(/permission denied/); }, ids.alice);
      await asRole(role, async () => { await expect(q("insert into funnel_events (event, anon_id) values ('signup', $1)", [A])).rejects.toThrow(/permission denied/); }, ids.alice);
      await asRole(role, async () => { await expect(track("signup", A)).rejects.toThrow(/permission denied/); }, ids.alice);
      await asRole(role, async () => { await expect(lead("x@x.com")).rejects.toThrow(/permission denied/); }, ids.alice);
      await asRole(role, async () => { await expect(q("select * from funnel_daily('2026-01-01','2026-12-31')")).rejects.toThrow(/permission denied/); }, ids.alice);
    }
  });

  it("solicitudes: 3 por correo al día y 30 por hora en total", async () => {
    expect(await lead("Profe@Centro.es")).toBe("ok");
    expect(await lead("profe@centro.es")).toBe("ok");
    expect(await lead("profe@centro.es")).toBe("ok");
    expect(await lead("PROFE@centro.es")).toBe("limit");
    expect((await q("select email from leads limit 1")).rows[0].email).toBe("profe@centro.es");
    for (let i = 0; i < 27; i++) expect(await lead(`p${i}@c.es`)).toBe("ok");
    expect(await lead("otra@c.es")).toBe("limit");
    await q("update leads set created_at = now() - interval '2 days'");
    expect(await lead("profe@centro.es")).toBe("ok");
  });

  it("embudo: pasos de una vez, atribución al primer contacto y límite por navegador", async () => {
    expect(await track("landing_view", A, "tiktok")).toBe("ok");
    expect(await track("landing_view", A, "instagram", "/vende")).toBe("ok");
    expect(await track("signup", A, null, "/login")).toBe("ok");
    expect(await track("signup", A)).toBe("dup");
    const rows = (await q("select event, source from funnel_events where anon_id=$1 order by id", [A])).rows;
    expect(rows.map((r) => r.source)).toEqual(["tiktok", "tiktok", "tiktok"]);
    expect(await track("test_start", B)).toBe("ok");
    expect((await q("select source from funnel_events where anon_id=$1", [B])).rows[0].source).toBe("directo");
    for (let i = 0; i < 59; i++) await track("landing_view", B);
    expect(await track("landing_view", B)).toBe("limit");
    await expect(track("comprar", A)).rejects.toThrow(/check/);
  });

  it("panel: personas distintas por día, fuente y paso", async () => {
    const r = (await q("select day::text, source, event, people::int from funnel_daily(current_date - 1, current_date + 1) order by source, event")).rows;
    expect(r).toContainEqual(expect.objectContaining({ source: "tiktok", event: "landing_view", people: 1 }));
    expect(r).toContainEqual(expect.objectContaining({ source: "directo", event: "landing_view", people: 1 }));
    expect(r).toContainEqual(expect.objectContaining({ source: "tiktok", event: "signup", people: 1 }));
  });
});
