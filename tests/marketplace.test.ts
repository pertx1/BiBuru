import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Marketplace (excepción deliberada a «por espacio») y Link in bio (por persona + lectura pública por función).
 * Marcas: M1 (aprobada), M2 (aprobada), M3 (pendiente). Creadores: C1, C2. Socia: S (miembro del espacio de C1).
 */
d("marketplace y link in bio", () => {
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
  /** Igual que `as` pero confirmando (para preparar datos con la sesión de cada uno). */
  async function commitAs<T>(uid: string, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      const r = await fn(db);
      await db.query("commit");
      return r;
    } catch (e) { await db.query("rollback"); throw e; }
  }
  const ws = async (uid: string) => (await q("select id from workspaces where owner_id=$1", [uid])).rows[0].id as string;

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    for (const k of ["m1", "m2", "m3", "c1", "c2", "s"]) id[k] = (await q("insert into auth.users (email) values ($1) returning id", [`${k}@x.com`])).rows[0].id;
    for (const k of ["m1", "m2", "m3", "c1", "c2", "s"]) id[`ws_${k}`] = await ws(id[k]);
    await q("insert into workspace_members (workspace_id, user_id, role) values ($1,$2,'member')", [id.ws_c1, id.s]);
    for (const k of ["m1", "m2", "m3"]) {
      id[`b_${k}`] = await commitAs(id[k], async (c) => (await c.query("insert into brand_profiles (workspace_id, name) values ($1,$2) returning id", [id[`ws_${k}`], `Marca ${k}`])).rows[0].id);
    }
    await q("update brand_profiles set status='approved' where id in ($1,$2)", [id.b_m1, id.b_m2]);
    const offer = (k: string, extra = "") => commitAs(id[k], async (c) => (await c.query(
      `insert into brand_offers (brand_id, title, description, kind, networks, pay_type, pay_cents, slots${extra ? ", " + extra.split("=")[0] : ""})
       values ($1,'Reseña de verano','Un reel con el producto','post','{instagram}','fixed',15000,1${extra ? ", " + extra.split("=")[1] : ""}) returning id`, [id[`b_${k}`]])).rows[0].id as string);
    id.o1 = await offer("m1");
    id.o2 = await offer("m2");
    id.o3 = await offer("m3");                     // marca pendiente: no se ve
    id.o1draft = await offer("m1", "status='draft'");
    id.o1old = await offer("m1", "deadline='2020-01-01'");
  });
  afterAll(async () => { await db.end(); });

  it("perfiles de marca: la propia y las aprobadas; el estado no lo toca la marca", async () => {
    const seen = (await as(id.c1, (c) => c.query("select name from brand_profiles order by name"))).rows.map((r) => r.name);
    expect(seen).toEqual(["Marca m1", "Marca m2"]);
    expect((await as(id.m3, (c) => c.query("select name, status from brand_profiles where user_id=$1", [id.m3]))).rows).toEqual([{ name: "Marca m3", status: "pending" }]);
    await expect(as(id.m3, (c) => c.query("update brand_profiles set status='approved' where id=$1", [id.b_m3]))).rejects.toThrow(/permission denied/);
    await expect(as(id.m3, (c) => c.query("insert into brand_profiles (workspace_id, name, status) values ($1,'Otra','approved')", [id.ws_m3]))).rejects.toThrow(/permission denied/);
    // Una sola por persona y nunca en un espacio ajeno.
    await expect(as(id.m1, (c) => c.query("insert into brand_profiles (workspace_id, name) values ($1,'Dos')", [id.ws_m1]))).rejects.toThrow(/duplicate/);
    await expect(as(id.c2, (c) => c.query("insert into brand_profiles (workspace_id, name) values ($1,'Ajena')", [id.ws_c1]))).rejects.toThrow(/row-level security/);
    // Otra marca no cambia ni borra la mía.
    expect((await as(id.m2, (c) => c.query("update brand_profiles set name='x' where id=$1", [id.b_m1]))).rowCount).toBe(0);
    expect((await as(id.m2, (c) => c.query("delete from brand_profiles where id=$1", [id.b_m1]))).rowCount).toBe(0);
    // Sin sesión: nada.
    await expect(as(null, (c) => c.query("select * from brand_profiles"))).rejects.toThrow(/permission denied/);
  });

  it("moderación solo con la clave de servicio; una rechazada que corrige vuelve a la cola", async () => {
    await expect(as(id.m3, (c) => c.query("select marketplace_moderate_brand($1, true)", [id.b_m3]))).rejects.toThrow(/permission denied/);
    await q("select marketplace_moderate_brand($1, false, 'Falta web')", [id.b_m3]);
    expect((await q("select status, review_note from brand_profiles where id=$1", [id.b_m3])).rows[0]).toEqual({ status: "rejected", review_note: "Falta web" });
    await commitAs(id.m3, (c) => c.query("update brand_profiles set website='https://m3.es' where id=$1", [id.b_m3]));
    expect((await q("select status from brand_profiles where id=$1", [id.b_m3])).rows[0].status).toBe("pending");
  });

  it("ofertas: abiertas de marcas aprobadas y sin caducar; cada marca escribe las suyas", async () => {
    const seen = (await as(id.c1, (c) => c.query("select id from brand_offers"))).rows.map((r) => r.id).sort();
    expect(seen).toEqual([id.o1, id.o2].sort());
    const mine = (await as(id.m1, (c) => c.query("select id from brand_offers"))).rows.map((r) => r.id);
    expect(mine).toEqual(expect.arrayContaining([id.o1, id.o1draft, id.o1old, id.o2]));
    expect(mine).not.toContain(id.o3);
    // Otra marca no la cambia; tampoco publica con la marca de otro.
    expect((await as(id.m2, (c) => c.query("update brand_offers set title='Hackeada' where id=$1", [id.o1]))).rowCount).toBe(0);
    expect((await as(id.m2, (c) => c.query("delete from brand_offers where id=$1", [id.o1]))).rowCount).toBe(0);
    await expect(as(id.m2, (c) => c.query("insert into brand_offers (brand_id,title,description,kind,networks,pay_type,pay_cents) values ($1,'Falsa','x','ugc','{tiktok}','fixed',100)", [id.b_m1]))).rejects.toThrow(/row-level security/);
    await expect(as(id.c1, (c) => c.query("insert into brand_offers (brand_id,title,description,kind,networks,pay_type,pay_cents) values ($1,'Falsa','x','ugc','{tiktok}','fixed',100)", [id.b_m1]))).rejects.toThrow(/row-level security/);
    // La cuota de publicación solo la pone el servidor; menores de 16 nunca; pago coherente.
    await expect(as(id.m1, (c) => c.query("update brand_offers set listing_fee_cents=0 where id=$1", [id.o1]))).rejects.toThrow(/permission denied/);
    await expect(as(id.m1, (c) => c.query("update brand_offers set min_age=14 where id=$1", [id.o1]))).rejects.toThrow(/check/);
    await expect(as(id.m1, (c) => c.query("update brand_offers set pay_type='both' where id=$1", [id.o1]))).rejects.toThrow(/check/);
    await expect(as(id.m1, (c) => c.query("update brand_offers set networks='{facebook}' where id=$1", [id.o1]))).rejects.toThrow(/check/);
    await expect(as(null, (c) => c.query("select * from brand_offers"))).rejects.toThrow(/permission denied/);
  });

  it("solicitudes: solo el creador y la marca de la oferta las ven", async () => {
    id.a1 = await commitAs(id.c1, async (c) => (await c.query("insert into brand_offer_applications (offer_id, workspace_id, message, profile) values ($1,$2,'Me encaja','{\"name\":\"C1\"}') returning id", [id.o1, id.ws_c1])).rows[0].id);
    id.a2 = await commitAs(id.c2, async (c) => (await c.query("insert into brand_offer_applications (offer_id, workspace_id, message) values ($1,$2,'Yo también') returning id", [id.o1, id.ws_c2])).rows[0].id);
    id.a3 = await commitAs(id.c1, async (c) => (await c.query("insert into brand_offer_applications (offer_id, workspace_id, message) values ($1,$2,'Para M2') returning id", [id.o2, id.ws_c1])).rows[0].id);
    const ids = async (uid: string) => (await as(uid, (c) => c.query("select id from brand_offer_applications"))).rows.map((r) => r.id).sort();
    expect(await ids(id.c1)).toEqual([id.a1, id.a3].sort());     // las suyas
    expect(await ids(id.c2)).toEqual([id.a2]);                   // un creador no ve las de otro
    expect(await ids(id.m1)).toEqual([id.a1, id.a2].sort());     // la marca, las de sus ofertas
    expect(await ids(id.m2)).toEqual([id.a3]);                   // una marca no ve las de otra
    expect(await ids(id.m3)).toEqual([]);
    expect(await ids(id.s)).toEqual([]);                         // ni la socia del espacio del creador
    await expect(as(null, (c) => c.query("select * from brand_offer_applications"))).rejects.toThrow(/permission denied/);
  });

  it("apuntarse: solo a ofertas abiertas, visibles y ajenas, una vez y a tu nombre", async () => {
    const ins = (uid: string, offer: string, wsId: string) => as(uid, (c) => c.query("insert into brand_offer_applications (offer_id, workspace_id, message) values ($1,$2,'Hola')", [offer, wsId]));
    await expect(ins(id.c1, id.o1, id.ws_c1)).rejects.toThrow(/duplicate/);
    for (const o of [id.o3, id.o1draft, id.o1old]) await expect(ins(id.c2, o, id.ws_c2)).rejects.toThrow(/row-level security/);
    await expect(ins(id.m1, id.o1, id.ws_m1)).rejects.toThrow(/row-level security/);   // su propia oferta
    await expect(ins(id.c2, id.o2, id.ws_c1)).rejects.toThrow(/row-level security/);   // espacio ajeno
    await expect(as(id.c2, (c) => c.query("insert into brand_offer_applications (offer_id, workspace_id, message, status) values ($1,$2,'x','accepted')", [id.o2, id.ws_c2]))).rejects.toThrow(/permission denied/);
    await expect(as(id.c2, (c) => c.query("insert into brand_offer_applications (offer_id, user_id, workspace_id, message) values ($1,$2,$3,'x')", [id.o2, id.c1, id.ws_c2]))).rejects.toThrow(/permission denied/);
  });

  it("con la facturación encendida, apuntarse exige plan Pro o superior también en la base de datos", async () => {
    const o4 = await commitAs(id.m2, async (c) => (await c.query(
      "insert into brand_offers (brand_id, title, description, kind, networks, pay_type, pay_cents, slots) values ($1,'Otra oferta','Un reel','post','{instagram}','fixed',10000,5) returning id", [id.b_m2])).rows[0].id as string);
    const ins = (uid: string, wsId: string) => as(uid, (c) => c.query("insert into brand_offer_applications (offer_id, workspace_id, message) values ($1,$2,'Hola')", [o4, wsId]));
    // Apagada (por defecto, sin Stripe): sin límites.
    await expect(ins(id.c2, id.ws_c2)).resolves.toBeTruthy();
    try {
      // Prelanzamiento (modo por defecto con lista de dueño): los planes ya se aplican aunque no haya clave de Stripe.
      await q("update billing_settings set owner_list = true, owner_ids = array[$1::uuid]", [id.m3]);
      await expect(ins(id.c2, id.ws_c2)).rejects.toThrow(/row-level security/);          // gratis
      // «Todo incluido» (off): sin límites.
      await q("update billing_settings set mode = 'off'");
      await expect(ins(id.c2, id.ws_c2)).resolves.toBeTruthy();
      await q("update billing_settings set mode = 'prelaunch', live = true");
      await q("insert into subscriptions (user_id, plan, billing_interval, status, stripe_subscription_id, stripe_customer_id) values ($1,'basico','month','active','sub_mk1','cus_mk1')", [id.c2]);
      await expect(ins(id.c2, id.ws_c2)).rejects.toThrow(/row-level security/);          // Básico no llega
      await q("update subscriptions set plan = 'pro' where user_id = $1", [id.c2]);
      await expect(ins(id.c2, id.ws_c2)).resolves.toBeTruthy();                          // Pro, sí
      await q("update subscriptions set status = 'canceled' where user_id = $1", [id.c2]);
      await expect(ins(id.c2, id.ws_c2)).rejects.toThrow(/row-level security/);          // cancelada: ya no
      await q("insert into billing_state (user_id, trial_reason, trial_started_at, trial_ends_at) values ($1,'starter',now(),now() + interval '5 days')", [id.c2]);
      await expect(ins(id.c2, id.ws_c2)).resolves.toBeTruthy();                          // prueba de Max
      // Nadie puede leer ni tocar los ajustes, ni preguntar por el plan de otra cuenta.
      await expect(as(id.c2, (c) => c.query("select * from billing_settings"))).rejects.toThrow(/permission denied/);
      await expect(as(id.c2, (c) => c.query("update billing_settings set live = false"))).rejects.toThrow(/permission denied/);
      await expect(as(id.c2, (c) => c.query("select billing_plan_of($1)", [id.c1]))).rejects.toThrow(/permission denied/);
    } finally {
      await q("update billing_settings set live = false, owner_list = false, mode = 'prelaunch', owner_ids = '{}'");
      await q("delete from subscriptions where user_id = $1", [id.c2]);
      await q("delete from billing_state where user_id = $1", [id.c2]);
      await q("delete from brand_offers where id = $1", [o4]);
    }
  });

  it("cada uno escribe lo suyo: el creador su mensaje; la marca decide con la función", async () => {
    expect((await as(id.c1, (c) => c.query("update brand_offer_applications set message='Editado' where id=$1", [id.a1]))).rowCount).toBe(1);
    expect((await as(id.c2, (c) => c.query("update brand_offer_applications set message='Ajeno' where id=$1", [id.a1]))).rowCount).toBe(0);
    expect((await as(id.m1, (c) => c.query("update brand_offer_applications set message='Marca' where id=$1", [id.a1]))).rowCount).toBe(0);
    await expect(as(id.c1, (c) => c.query("update brand_offer_applications set status='accepted' where id=$1", [id.a1]))).rejects.toThrow(/permission denied/);
    await expect(as(id.c1, (c) => c.query("delete from brand_offer_applications where id=$1", [id.a1]))).rejects.toThrow(/permission denied/);
    // Decidir: ni el creador ni otra marca.
    await expect(as(id.c1, (c) => c.query("select marketplace_decide($1, true)", [id.a1]))).rejects.toThrow(/forbidden/);
    await expect(as(id.m2, (c) => c.query("select marketplace_decide($1, true)", [id.a1]))).rejects.toThrow(/forbidden/);
    await expect(as(null, (c) => c.query("select marketplace_decide($1, true)", [id.a1]))).rejects.toThrow(/permission denied/);
    // La marca acepta a C1; la oferta tiene 1 plaza: C2 ya no cabe, pero se puede rechazar.
    expect((await commitAs(id.m1, (c) => c.query("select marketplace_decide($1, true) as s", [id.a1]))).rows[0].s).toBe("accepted");
    await expect(as(id.m1, (c) => c.query("select marketplace_decide($1, true)", [id.a2]))).rejects.toThrow(/no_slots/);
    expect((await commitAs(id.m1, (c) => c.query("select marketplace_decide($1, false) as s", [id.a2]))).rows[0].s).toBe("rejected");
    await expect(as(id.m1, (c) => c.query("select marketplace_decide($1, false)", [id.a1]))).rejects.toThrow(/already_decided/);
    // Decidida ya no se edita el mensaje.
    expect((await as(id.c1, (c) => c.query("update brand_offer_applications set message='Tarde' where id=$1", [id.a1]))).rowCount).toBe(0);
    // Retirarse: solo el creador y solo pendiente.
    expect((await as(id.m2, (c) => c.query("select marketplace_withdraw($1) as ok", [id.a3]))).rows[0].ok).toBe(false);
    expect((await as(id.c1, (c) => c.query("select marketplace_withdraw($1) as ok", [id.a1]))).rows[0].ok).toBe(false);
    expect((await as(id.c1, (c) => c.query("select marketplace_withdraw($1) as ok", [id.a3]))).rows[0].ok).toBe(true);
  });

  it("plazas: recuentos sin ver quién se apuntó, solo de ofertas visibles", async () => {
    const rows = (await as(id.c2, (c) => c.query("select offer_id, accepted, applied from marketplace_offer_counts($1)", [[id.o1, id.o3]]))).rows;
    expect(rows).toEqual([{ offer_id: id.o1, accepted: 1, applied: 1 }]);
  });

  it("comisión del 10 % a la marca: con la facturación encendida, aceptar queda pendiente de pago y no enseña el contacto", async () => {
    // Misma regla que marketFeeCents (TypeScript): 10 %, redondeo al céntimo, mínimo 5 €.
    expect((await q("select marketplace_fee_cents(10000) a, marketplace_fee_cents(15005) b, marketplace_fee_cents(3000) c, marketplace_fee_cents(null) d")).rows[0]).toEqual({ a: 1000, b: 1501, c: 500, d: 500 });
    const o5 = await commitAs(id.m2, async (c) => (await c.query(
      "insert into brand_offers (brand_id, title, description, kind, networks, pay_type, pay_cents, slots) values ($1,'Con comisión','Un reel','post','{instagram}','fixed',15000,2) returning id", [id.b_m2])).rows[0].id as string);
    const apply = (uid: string, wsId: string) => commitAs(uid, async (c) => (await c.query("insert into brand_offer_applications (offer_id, workspace_id, message) values ($1,$2,'Hola') returning id", [o5, wsId])).rows[0].id as string);
    const x1 = await apply(id.c1, id.ws_c1);
    const x2 = await apply(id.c2, id.ws_c2);
    // Enlaces del creador: solo los escribe él, para su solicitud.
    await commitAs(id.c1, (c) => c.query("insert into brand_offer_application_links (application_id, bio, kit) values ($1,'/@uno','/@uno/kit')", [x1]));
    await expect(as(id.c2, (c) => c.query("insert into brand_offer_application_links (application_id, bio) values ($1,'/@dos')", [x1]))).rejects.toThrow(/row-level security/);
    await expect(as(id.c1, (c) => c.query("insert into brand_offer_application_links (application_id, bio) values ($1,'https://x.com')", [x2]))).rejects.toThrow(/row-level security|check/);
    const links = (uid: string) => as(uid, async (c) => (await c.query("select bio from brand_offer_application_links where application_id = $1", [x1])).rows);
    expect(await links(id.m2)).toEqual([{ bio: "/@uno" }]);        // apagada: como antes
    try {
      // Prelanzamiento (con clave pero sin fecha): no se cobra comisión y la marca ve el contacto, como apagada.
      await q("update billing_settings set live = true, owner_list = true, owner_ids = array[$1::uuid]", [id.m3]);
      expect((await q("select billing_phase() as p")).rows[0].p).toBe("prelaunch");
      expect(await links(id.m2)).toEqual([{ bio: "/@uno" }]);
      // Lanzado («Lanzar ahora»): comisión al aceptar.
      await q("update billing_settings set mode = 'live'");
      expect((await q("select billing_phase() as p")).rows[0].p).toBe("live");
      expect(await links(id.m2)).toEqual([]);                      // encendida y pendiente: la marca no ve el contacto
      expect(await links(id.c1)).toEqual([{ bio: "/@uno" }]);      // el creador, siempre
      expect(await links(id.c2)).toEqual([]);
      // Aceptar = pendiente de pago, con la comisión que pone la base de datos (no la marca).
      expect((await commitAs(id.m2, (c) => c.query("select marketplace_decide($1, true) as s", [x1]))).rows[0].s).toBe("awaiting_payment");
      expect((await q("select status, fee_cents, fee_status from brand_offer_applications where id = $1", [x1])).rows[0]).toEqual({ status: "awaiting_payment", fee_cents: 1500, fee_status: "due" });
      expect((await commitAs(id.m2, (c) => c.query("select marketplace_decide($1, true) as s", [x1]))).rows[0].s).toBe("awaiting_payment"); // idempotente
      expect(await links(id.m2)).toEqual([]);
      await expect(as(id.m2, (c) => c.query("update brand_offer_applications set fee_status = 'paid' where id = $1", [x1]))).rejects.toThrow(/permission denied/);
      await expect(as(id.m2, (c) => c.query("select marketplace_fee_paid($1,'cs','pi',1500)", [x1]))).rejects.toThrow(/permission denied/);
      await expect(as(id.c1, (c) => c.query("select marketplace_withdraw($1) as ok", [x1])).then((r) => r.rows[0].ok)).resolves.toBe(false);
      // Ocupa plaza mientras se paga.
      expect((await as(id.c2, (c) => c.query("select accepted, applied from marketplace_offer_counts($1)", [[o5]]))).rows[0]).toEqual({ accepted: 1, applied: 2 });
      // El webhook (clave de servicio) confirma: un importe menor no vale; el bueno acepta, y repetirlo no cambia nada.
      await expect(q("select marketplace_fee_paid($1,'cs_1','pi_1',100)", [x1])).rejects.toThrow(/amount_mismatch/);
      expect((await q("select marketplace_fee_paid($1,'cs_1','pi_1',1500) as s", [x1])).rows[0].s).toBe("accepted");
      const paid = (await q("select fee_status, fee_paid_cents, fee_paid_at from brand_offer_applications where id = $1", [x1])).rows[0];
      expect(paid).toMatchObject({ fee_status: "paid", fee_paid_cents: 1500 });
      expect((await q("select marketplace_fee_paid($1,'cs_2','pi_2',1500) as s", [x1])).rows[0].s).toBe("accepted");
      expect((await q("select fee_paid_at, fee_session_id from brand_offer_applications where id = $1", [x1])).rows[0]).toEqual({ fee_paid_at: paid.fee_paid_at, fee_session_id: "cs_1" });
      expect(await links(id.m2)).toEqual([{ bio: "/@uno" }]);      // pagada: ya ve el contacto
      // Rechazar una pendiente de pago la cancela.
      expect((await commitAs(id.m2, (c) => c.query("select marketplace_decide($1, true) as s", [x2]))).rows[0].s).toBe("awaiting_payment");
      expect((await commitAs(id.m2, (c) => c.query("select marketplace_decide($1, false) as s", [x2]))).rows[0].s).toBe("rejected");
      expect((await q("select fee_status from brand_offer_applications where id = $1", [x2])).rows[0].fee_status).toBe("canceled");
      // El dueño de la app no paga comisión.
      await q("update billing_settings set owner_ids = array[$1::uuid]", [id.m2]);
      expect((await commitAs(id.m2, (c) => c.query("select marketplace_decide($1, true) as s", [x2]))).rows[0].s).toBe("accepted");
    } finally {
      await q("update billing_settings set live = false, owner_list = false, mode = 'prelaunch', owner_ids = '{}'");
      await q("delete from brand_offers where id = $1", [o5]);
    }
    // Apagada: aceptar como siempre, sin comisión.
    expect((await q("select fee_cents from brand_offer_applications where id = $1", [id.a1])).rows[0].fee_cents).toBeNull();
  });

  it("ficha del creador: solo la ve su dueño", async () => {
    await commitAs(id.c1, (c) => c.query(`insert into creator_profiles (workspace_id, country, niches, declared) values ($1,'España','{Moda}','{"tiktok":1200}')`, [id.ws_c1]));
    expect((await as(id.c1, (c) => c.query("select country from creator_profiles"))).rows).toEqual([{ country: "España" }]);
    for (const uid of [id.c2, id.m1, id.s]) expect((await as(uid, (c) => c.query("select * from creator_profiles"))).rows).toHaveLength(0);
    await expect(as(id.c2, (c) => c.query("insert into creator_profiles (workspace_id) values ($1)", [id.ws_c1]))).rejects.toThrow(/row-level security/);
  });

  it("link in bio: por persona; lectura pública solo publicada y por la función", async () => {
    await expect(as(id.c1, (c) => c.query("insert into bio_pages (workspace_id, slug, display_name) values ($1,'ajustes','C1')", [id.ws_c1]))).rejects.toThrow(/check/);
    await expect(as(id.c1, (c) => c.query("insert into bio_pages (workspace_id, slug, display_name) values ($1,'Mayus','C1')", [id.ws_c1]))).rejects.toThrow(/check/);
    id.page = await commitAs(id.c1, async (c) => (await c.query("insert into bio_pages (workspace_id, slug, display_name, whatsapp, show_media_kit) values ($1,'creadora.uno','C1','34600112233',true) returning id", [id.ws_c1])).rows[0].id);
    await expect(as(id.c2, (c) => c.query("insert into bio_pages (workspace_id, slug, display_name) values ($1,'creadora.uno','C2')", [id.ws_c2]))).rejects.toThrow(/duplicate/);
    id.link = await commitAs(id.c1, async (c) => (await c.query("insert into bio_links (page_id, workspace_id, kind, label, url, position) values ($1,$2,'link','Mi web','https://c1.es',1) returning id", [id.page, id.ws_c1])).rows[0].id);
    await commitAs(id.c1, (c) => c.query("insert into bio_links (page_id, workspace_id, kind, label, price_cents, position) values ($1,$2,'product','Taza',1200,0)", [id.page, id.ws_c1]));
    await commitAs(id.c1, (c) => c.query("insert into bio_links (page_id, workspace_id, kind, label, url, enabled) values ($1,$2,'link','Oculto','https://x.es',false)", [id.page, id.ws_c1]));
    await expect(as(id.c1, (c) => c.query("insert into bio_links (page_id, workspace_id, kind, label) values ($1,$2,'link','Sin url')", [id.page, id.ws_c1]))).rejects.toThrow(/check/);
    await expect(as(id.c1, (c) => c.query("insert into bio_links (page_id, workspace_id, kind, label, url) values ($1,$2,'link','js','javascript:alert(1)')", [id.page, id.ws_c1]))).rejects.toThrow(/check/);
    // Ni la socia del espacio ni otra persona la ven o la tocan; nadie añade botones a una página ajena.
    for (const uid of [id.s, id.c2]) {
      expect((await as(uid, (c) => c.query("select * from bio_pages"))).rows).toHaveLength(0);
      expect((await as(uid, (c) => c.query("select * from bio_links"))).rows).toHaveLength(0);
      expect((await as(uid, (c) => c.query("update bio_pages set published=true"))).rowCount).toBe(0);
    }
    await expect(as(id.s, (c) => c.query("insert into bio_links (page_id, workspace_id, kind, label, url) values ($1,$2,'link','Spam','https://spam.es')", [id.page, id.ws_c1]))).rejects.toThrow(/row-level security/);
    await expect(as(null, (c) => c.query("select * from bio_pages"))).rejects.toThrow(/permission denied/);
    // Sin publicar: la función no devuelve nada (y el clic no cuenta).
    expect((await as(null, (c) => c.query("select bio_public('creadora.uno') as j"))).rows[0].j).toBeNull();
    expect((await as(null, (c) => c.query("select bio_click($1) as ok", [id.link]))).rows[0].ok).toBe(false);
    await q("update bio_pages set published=true where id=$1", [id.page]);
    const pub = (await as(null, (c) => c.query("select bio_public('CREADORA.UNO') as j"))).rows[0].j;
    expect(pub.links.map((l: { label: string }) => l.label)).toEqual(["Taza", "Mi web"]);
    expect(JSON.stringify(pub)).not.toContain(id.c1);
    expect(JSON.stringify(pub)).not.toContain(id.ws_c1);
    expect(pub.kit.declared).toEqual({ tiktok: 1200 });
    // Clics: agregados por día; solo los ve la dueña.
    await as(null, async (c) => { await c.query("select bio_click($1)", [id.link]); await c.query("select bio_click($1)", [id.link]); await c.query("commit"); await c.query("begin"); });
    expect((await as(id.c1, (c) => c.query("select clicks from bio_clicks"))).rows).toEqual([{ clicks: 2 }]);
    expect((await as(id.c2, (c) => c.query("select * from bio_clicks"))).rows).toHaveLength(0);
    await expect(as(null, (c) => c.query("insert into bio_clicks (link_id, user_id, day) values ($1,$2,current_date)", [id.link, id.c1]))).rejects.toThrow(/permission denied/);
  });

  it("«Trabaja conmigo»: solo el servidor, con límite, y lo lee solo la dueña", async () => {
    await expect(as(null, (c) => c.query("select bio_inquiry_submit('creadora.uno','Ana','ana@marca.es',null,'Hola',null)"))).rejects.toThrow(/permission denied/);
    await expect(as(id.c2, (c) => c.query("select bio_inquiry_submit('creadora.uno','Ana','ana@marca.es',null,'Hola',null)"))).rejects.toThrow(/permission denied/);
    for (let i = 0; i < 5; i++) await q("select bio_inquiry_submit('creadora.uno','Ana','ana@marca.es','Marca','Hola',null)");
    await expect(q("select bio_inquiry_submit('creadora.uno','Ana','ana@marca.es','Marca','Hola',null)")).rejects.toThrow(/rate_limited/);
    await expect(q("select bio_inquiry_submit('nadie','Ana','ana@marca.es',null,'Hola',null)")).rejects.toThrow(/not_found/);
    await expect(q("select bio_inquiry_submit('creadora.uno','Ana','no-es-correo',null,'Hola',null)")).rejects.toThrow();
    expect((await as(id.c1, (c) => c.query("select count(*)::int as n from bio_inquiries"))).rows[0].n).toBe(5);
    for (const uid of [id.c2, id.s]) expect((await as(uid, (c) => c.query("select * from bio_inquiries"))).rows).toHaveLength(0);
    expect((await as(id.c1, (c) => c.query("update bio_inquiries set status='seen'"))).rowCount).toBe(5);
    await expect(as(id.c1, (c) => c.query("update bio_inquiries set message='otra'"))).rejects.toThrow(/permission denied/);
    // Sin «Trabaja conmigo» activado no entra nada.
    await q("update bio_pages set show_contact=false where id=$1", [id.page]);
    await expect(q("select bio_inquiry_submit('creadora.uno','Ana','ana@marca.es',null,'Hola',null)")).rejects.toThrow(/not_found/);
  });
});
