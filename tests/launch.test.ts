import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Prelanzamiento (migración 20261217001400): fase de facturación (off / prelaunch / live), planes aplicados sin cobrar
 * y lista de espera con invitaciones (solo service_role).
 */
d("lanzamiento y lista de espera", () => {
  const db = new Client({ connectionString: url });
  const id: Record<string, string> = {};
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string | null, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query(uid ? "set local role authenticated" : "set local role anon");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
      return await fn(db);
    } finally { await db.query("rollback"); }
  }
  const phase = async () => (await q("select billing_phase() as p")).rows[0].p as string;
  const plan = async (uid: string) => (await q("select billing_plan_of($1) as p", [uid])).rows[0].p as string;
  const settings = (set: string, p: unknown[] = []) => q(`update billing_settings set ${set}`, p);
  const reset = () => settings("live = false, owner_list = false, mode = 'prelaunch', launch_at = null, owner_ids = '{}'");
  const join = async (email: string, o: { user?: string; ref?: string; ip?: string; source?: string } = {}) =>
    (await q("select * from waitlist_join($1,$2,$3,$4,null,null,$5)", [email, o.user ?? null, o.ref ?? null, o.source ?? null, o.ip ?? null])).rows[0] as { status: string; code: string | null };
  const status = async (o: { code?: string; user?: string; email?: string }) =>
    (await q("select * from waitlist_status($1,$2,$3)", [o.code ?? null, o.user ?? null, o.email ?? null])).rows[0];

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    await q("delete from waitlist");
    await reset();
    for (const k of ["owner", "u1", "u2"]) id[k] = (await q("insert into auth.users (email) values ($1) returning id", [`${k}@x.com`])).rows[0].id;
  });
  afterAll(async () => {
    await reset();
    await q("delete from waitlist");
    await db.end();
  });

  it("fase: off sin lista de dueño o con modo off; prelanzamiento por defecto; live con clave y (Lanzar ahora o fecha pasada)", async () => {
    try {
      expect((await q("select mode, launch_at from billing_settings")).rows[0]).toEqual({ mode: "prelaunch", launch_at: null });
      expect(await phase()).toBe("off");                                  // sin lista de dueño: todas las cuentas lo son
      expect(await plan(id.u1)).toBe("max");
      await settings("owner_list = true, owner_ids = array[$1::uuid]", [id.owner]);
      expect(await phase()).toBe("prelaunch");                            // sin clave de Stripe: los planes ya se aplican
      expect(await plan(id.u1)).toBe("free");
      expect(await plan(id.owner)).toBe("max");
      expect((await q("select billing_is_live() as l")).rows[0].l).toBe(false);
      await settings("mode = 'live'");
      expect(await phase()).toBe("prelaunch");                            // «Lanzar ahora» sin clave: sigue sin cobrar
      await settings("live = true");
      expect(await phase()).toBe("live");
      expect((await q("select billing_is_live() as l")).rows[0].l).toBe(true);
      await settings("mode = 'prelaunch', launch_at = now() + interval '1 day'");
      expect(await phase()).toBe("prelaunch");                            // con clave, antes de la fecha
      await settings("launch_at = now() - interval '1 minute'");
      expect(await phase()).toBe("live");                                 // llegó la fecha: se lanza solo
      await settings("mode = 'off'");
      expect(await phase()).toBe("off");                                  // «Todo incluido» manda siempre
      expect(await plan(id.u1)).toBe("max");
      await expect(q("update billing_settings set mode = 'otro'")).rejects.toThrow(/check/);
      // Una suscripción cuenta en prelanzamiento (p. ej. creada a mano o antes de pausar).
      await settings("mode = 'prelaunch', launch_at = null, live = false");
      await q("insert into subscriptions (user_id, stripe_subscription_id, stripe_customer_id, plan, billing_interval, status) values ($1,'sub_l1','cus_l1','pro','month','active')", [id.u2]);
      expect(await plan(id.u2)).toBe("pro");
    } finally {
      await q("delete from subscriptions where user_id = $1", [id.u2]);
      await reset();
    }
  });

  it("launch_info: público, con el nº de apuntadas solo si es ≥ 50", async () => {
    try {
      await settings("owner_list = true, launch_at = '2027-01-15 11:00+00'");
      const info = (await as(null, (c) => c.query("select * from launch_info()"))).rows[0];
      expect(info).toMatchObject({ mode: "prelaunch", phase: "prelaunch", signups: null });
      expect(new Date(info.launch_at).toISOString()).toBe("2027-01-15T11:00:00.000Z");
      await q("insert into waitlist (email, code) select 'p' || g || '@x.com', 'pp' || lpad(g::text, 6, '0') from generate_series(1, 49) g");
      expect((await as(id.u1, (c) => c.query("select signups from launch_info()"))).rows[0].signups).toBeNull();
      await q("insert into waitlist (email, code) values ('p50@x.com', 'pp000050')");
      expect((await as(null, (c) => c.query("select signups from launch_info()"))).rows[0].signups).toBe(50);
      // La fase la puede leer una sesión (la usa la app), nunca anon.
      expect((await as(id.u1, (c) => c.query("select billing_phase() as p"))).rows[0].p).toBe("prelaunch");
      await expect(as(null, (c) => c.query("select billing_phase()"))).rejects.toThrow(/permission denied/);
    } finally {
      await q("delete from waitlist");
      await reset();
    }
  });

  it("lista de espera: ni anon ni sesiones la tocan; solo las funciones de servidor", async () => {
    for (const uid of [null, id.u1]) {
      await expect(as(uid, (c) => c.query("select * from waitlist"))).rejects.toThrow(/permission denied/);
      await expect(as(uid, (c) => c.query("insert into waitlist (email, code) values ('x@x.com','abcdef12')"))).rejects.toThrow(/permission denied/);
      for (const fn of [
        "waitlist_join('a@x.com', null, null, null, null, null, null)",
        "waitlist_status('abc', null, null)",
        "waitlist_founder_priority(null, 'a@x.com')",
        "waitlist_daily('2026-01-01', '2026-12-31')",
        "waitlist_ranking()",
      ]) await expect(as(uid, (c) => c.query(`select * from ${fn}`))).rejects.toThrow(/permission denied/);
    }
  });

  it("apuntarse: una fila por correo, código propio, invitaciones que adelantan 5 puestos y límite por IP", async () => {
    try {
      const a = await join(" Ana@X.com ", { source: "tiktok" });
      expect(a.status).toBe("ok");
      expect(a.code).toMatch(/^[a-z0-9]{8}$/);
      expect(await join("ana@x.com")).toEqual({ status: "exists", code: a.code });   // mismo correo: mismo código
      // Vincular la cuenta al apuntarse con sesión con el mismo correo.
      expect(await join("ana@x.com", { user: id.u1 })).toEqual({ status: "exists", code: a.code });
      expect((await q("select user_id from waitlist where code = $1", [a.code])).rows[0].user_id).toBe(id.u1);
      expect((await status({ user: id.u1 })).code).toBe(a.code);
      // Siete personas más por orden; la 8.ª entra con el enlace de la 7.ª.
      const codes = [a.code!];
      for (let i = 2; i <= 7; i++) codes.push((await join(`p${i}@x.com`))!.code!);
      expect((await status({ code: codes[6] }))).toMatchObject({ rank: 7, invites: 0, total: 7, founder: true });
      const inv = await join("amiga@x.com", { ref: codes[6].toUpperCase() });
      expect(inv.status).toBe("ok");
      expect((await q("select r.code from waitlist w join waitlist r on r.id = w.referrer_id where w.code = $1", [inv.code])).rows[0].code).toBe(codes[6]);
      // 7 − 5 = 2: empata con la 2.ª y va delante (ha invitado) → sube exactamente 5 puestos, a la 2.ª.
      expect(await status({ code: codes[6] })).toMatchObject({ rank: 2, invites: 1, total: 8 });
      expect((await status({ code: codes[1] })).rank).toBe(3);
      expect((await status({ code: codes[2] })).rank).toBe(4);
      expect((await status({ email: "AMIGA@x.com" })).rank).toBe(8);
      // Un código de invitación que no existe no rompe nada.
      expect((await join("nadie@x.com", { ref: "zzzzzzzz" })).status).toBe("ok");
      expect((await q("select referrer_id from waitlist where email = 'nadie@x.com'")).rows[0].referrer_id).toBeNull();
      // Origen.
      expect((await q("select source from waitlist where code = $1", [a.code])).rows[0].source).toBe("tiktok");
      const daily = (await q("select * from waitlist_daily((now() at time zone 'Europe/Madrid')::date - 1, (now() at time zone 'Europe/Madrid')::date)")).rows;
      expect(daily.map((r) => [r.source, Number(r.people)]).sort()).toEqual([["directo", 8], ["tiktok", 1]]);
      // Límite: 10 por IP y hora.
      for (let i = 0; i < 10; i++) expect((await join(`ip${i}@x.com`, { ip: "h1" })).status).toBe("ok");
      expect(await join("ip10@x.com", { ip: "h1" })).toEqual({ status: "limit", code: null });
      expect((await join("ip10@x.com", { ip: "h2" })).status).toBe("ok");
      // Datos sin sentido los frena la tabla.
      await expect(q("insert into waitlist (email, code) values ('Mayus@x.com', 'abcdefgh')")).rejects.toThrow(/check/);
      await expect(q("insert into waitlist (email, code) values ('b@x.com', 'AB')")).rejects.toThrow(/check/);
    } finally {
      await q("delete from waitlist");
    }
  });

  it("prioridad fundador: los 100 primeros puestos (por cuenta o correo)", async () => {
    try {
      await q("insert into waitlist (email, code, created_at) select 'f' || g || '@x.com', 'ff' || lpad(g::text, 6, '0'), now() - (200 - g) * interval '1 second' from generate_series(1, 101) g");
      await q("update waitlist set user_id = $1 where email = 'f101@x.com'", [id.u2]);
      const prio = async (user: string | null, email: string | null) => (await q("select waitlist_founder_priority($1,$2) as p", [user, email])).rows[0].p;
      expect(await prio(null, "f100@x.com")).toBe(true);
      expect(await prio(id.u2, null)).toBe(false);                         // puesto 101
      expect(await prio(null, "noesta@x.com")).toBe(false);
      // Una invitación lo mete entre los 100.
      await q("insert into waitlist (email, code, referrer_id) select 'inv@x.com', 'ffinv001', id from waitlist where user_id = $1", [id.u2]);
      expect(await prio(id.u2, null)).toBe(true);
    } finally {
      await q("delete from waitlist");
    }
  });

  it("prelanzamiento en el tablón: planes aplicados pero aceptar no cobra comisión", async () => {
    try {
      await settings("owner_list = true, live = true, owner_ids = array[$1::uuid]", [id.owner]);
      expect((await q("select billing_is_live() as l")).rows[0].l).toBe(false);
      expect(await plan(id.u1)).toBe("free");                              // solicitar sigue pidiendo Pro
    } finally {
      await reset();
    }
  });

  it("los nombres de link in bio reservan /lista y /lanzamiento", async () => {
    const r = (await q("select bio_slug_reserved('lista') as a, bio_slug_reserved('Lanzamiento') as b, bio_slug_reserved('ana') as c")).rows[0];
    expect(r).toEqual({ a: true, b: true, c: false });
  });
});
