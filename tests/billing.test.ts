import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Facturación, afiliados y anuncios: RLS por persona (solo lectura desde la app), prueba de Max (`billing_sync`),
 * plazas Fundador atómicas, registro de referidos y anuncios vigentes.
 */
d("facturación, afiliados y anuncios", () => {
  const db = new Client({ connectionString: url });
  const ids = { ana: "", bea: "", cris: "", dani: "", anaWs: "", beaWs: "", biz: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string, fn: (c: Client) => Promise<T>, commit = false) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      const r = await fn(db);
      await db.query(commit ? "commit" : "rollback");
      return r;
    } catch (e) { await db.query("rollback"); throw e; }
  }
  const user = async (email: string) => (await q("insert into auth.users (email) values ($1) returning id", [email])).rows[0].id as string;

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    await q("truncate house_ads, stripe_events");
    await q("update billing_counters set used = 0, cap = 100 where key = 'founder'");
    ids.ana = await user("ana@x.com");
    ids.bea = await user("bea@x.com");
    ids.cris = await user("cris@x.com");
    ids.dani = await user("dani@x.com");
    ids.anaWs = (await q("select id from workspaces where owner_id=$1", [ids.ana])).rows[0].id;
    ids.beaWs = (await q("select id from workspaces where owner_id=$1", [ids.bea])).rows[0].id;
    ids.biz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Tienda') returning id", [ids.anaWs, ids.ana])).rows[0].id;
    // Ana empieza de cero (bienvenida terminada hace 2 días); Bea no.
    await q(`update profiles set onboarding = '{"start":"zero"}', onboarded_at = now() - interval '2 days' where user_id = $1`, [ids.ana]);
    await q(`update profiles set onboarding = '{"start":"sell"}', onboarded_at = now() where user_id = $1`, [ids.bea]);
  });
  afterAll(async () => { await db.end(); });

  it("suscripciones y estado: cada persona solo lee lo suyo y no puede escribir", async () => {
    await q(`insert into subscriptions (user_id, plan, billing_interval, status, stripe_customer_id, stripe_subscription_id) values ($1,'basico','month','active','cus_b','sub_b')`, [ids.bea]);
    expect((await as(ids.bea, (c) => c.query("select plan from subscriptions"))).rows).toEqual([{ plan: "basico" }]);
    expect((await as(ids.ana, (c) => c.query("select plan from subscriptions"))).rows).toHaveLength(0);
    await expect(as(ids.bea, (c) => c.query(`insert into subscriptions (user_id, plan, billing_interval, status, stripe_customer_id, stripe_subscription_id) values ($1,'max','month','active','c','s2')`, [ids.bea]))).rejects.toThrow(/permission denied/);
    await expect(as(ids.bea, (c) => c.query("update subscriptions set plan='max'"))).rejects.toThrow(/permission denied/);
    await expect(as(ids.bea, (c) => c.query("insert into billing_state (user_id, trial_ends_at) values ($1, now() + interval '1 year')", [ids.bea]))).rejects.toThrow(/permission denied/);
    await expect(as(ids.bea, (c) => c.query("select * from stripe_events"))).rejects.toThrow(/permission denied/);
    await expect(as(ids.bea, (c) => c.query("select * from billing_counters"))).rejects.toThrow(/permission denied/);
  });

  it("prueba antigua de quien empieza de cero: ya no se concede a nadie, pero la que estaba en curso sigue y termina con el primer pedido cobrado", async () => {
    // Desde la migración 20261217001200 `billing_sync` no da pruebas nuevas (la prueba es con tarjeta, en Stripe).
    expect((await as(ids.ana, (c) => c.query("select trial_reason, trial_ends_at from billing_sync()"), true)).rows[0]).toEqual({ trial_reason: null, trial_ends_at: null });
    expect((await as(ids.bea, (c) => c.query("select trial_reason from billing_sync()"), true)).rows[0].trial_reason).toBeNull();
    // Una prueba de antes (en curso) se respeta: la escribía la versión anterior de billing_sync.
    await q("update billing_state set trial_reason = 'starter', trial_started_at = now() - interval '2 days', trial_ends_at = now() + interval '28 days' where user_id = $1", [ids.ana]);
    const st = (await as(ids.ana, (c) => c.query("select trial_reason, trial_ends_at > now() as live from billing_sync()"), true)).rows[0];
    expect(st).toMatchObject({ trial_reason: "starter", live: true });
    // La prueba con tarjeta usada (la apunta el webhook) no se puede escribir desde la app.
    await expect(as(ids.ana, (c) => c.query("update billing_state set paid_trial_used_at = null"))).rejects.toThrow(/permission denied/);
    // Un pedido sin cobrar no termina la prueba; cobrado, sí (y una sola vez).
    const order = (await q("insert into orders (workspace_id,user_id,business_id,customer) values ($1,$2,$3,'Eva') returning id", [ids.anaWs, ids.ana, ids.biz])).rows[0].id;
    await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'Taza',1,1200)", [ids.anaWs, ids.ana, order]);
    expect((await as(ids.ana, (c) => c.query("select trial_ends_at > now() as live, first_win_at from billing_sync()"), true)).rows[0]).toMatchObject({ live: true, first_win_at: null });
    await q("update orders set payment_reviewed = true where id = $1", [order]).catch(() => undefined);
    await q("insert into order_payments (workspace_id,user_id,order_id,paid_on,amount_cents) values ($1,$2,$3,current_date,1200)", [ids.anaWs, ids.ana, order]);
    const won = (await as(ids.ana, (c) => c.query("select trial_ends_at <= now() as ended, first_win_at is not null as won, celebrated_at from billing_sync()"), true)).rows[0];
    expect(won).toMatchObject({ ended: true, won: true, celebrated_at: null });
    // La celebración se marca una vez; nadie puede volver a darse la prueba.
    await as(ids.ana, (c) => c.query("select billing_celebrated()"), true);
    expect((await as(ids.ana, (c) => c.query("select celebrated_at is not null as seen, trial_ends_at <= now() as ended from billing_sync()"), true)).rows[0]).toEqual({ seen: true, ended: true });
    // Una colaboración cobrada (CREAR-1, `brand_deals`) también es un primer logro; una sin cobrar, no.
    expect((await q("select public.billing_has_win($1) as w", [ids.bea])).rows[0].w).toBe(false);
    const deal = (await q("insert into brand_deals (workspace_id,user_id,brand,amount_cents,status) values ($1,$2,'Marca',500,'aceptada') returning id", [ids.beaWs, ids.bea])).rows[0].id;
    expect((await q("select public.billing_has_win($1) as w", [ids.bea])).rows[0].w).toBe(false);
    await q("update brand_deals set paid_cents = 500 where id = $1", [deal]);
    expect((await q("select public.billing_has_win($1) as w", [ids.bea])).rows[0].w).toBe(true);
    await q("delete from brand_deals where id = $1", [deal]);
    // Bea no ve el estado de Ana.
    expect((await as(ids.bea, (c) => c.query("select user_id from billing_state"))).rows.map((r) => r.user_id)).toEqual([ids.bea]);
    // Sin sesión no hay nada.
    await expect(q("set role anon; select billing_sync()").finally(() => q("reset role"))).rejects.toThrow();
  });

  it("plazas Fundador: atómicas, una por persona, nunca más del tope, y se liberan si no paga", async () => {
    await q("update billing_counters set used = 0, cap = 2 where key = 'founder'");
    expect((await q("select claim_founder_seat($1) as ok", [ids.ana])).rows[0].ok).toBe(true);
    expect((await q("select claim_founder_seat($1) as ok", [ids.ana])).rows[0].ok).toBe(true); // misma persona: no gasta otra
    expect((await q("select claim_founder_seat($1) as ok", [ids.bea])).rows[0].ok).toBe(true);
    expect((await q("select claim_founder_seat($1) as ok", [ids.cris])).rows[0].ok).toBe(false); // lleno
    expect((await q("select founder_seats_left() as n")).rows[0].n).toBe(0);
    expect((await q("select confirm_founder_seat($1,'sub_a') as ok", [ids.ana])).rows[0].ok).toBe(true);
    expect((await q("select release_founder_seat($1) as ok", [ids.ana])).rows[0].ok).toBe(false); // confirmada: no se suelta
    expect((await q("select release_founder_seat($1) as ok", [ids.bea])).rows[0].ok).toBe(true);
    expect((await q("select founder_seats_left() as n")).rows[0].n).toBe(1);
    expect((await q("select claim_founder_seat($1) as ok", [ids.cris])).rows[0].ok).toBe(true);
    // Concurrencia: muchas reservas a la vez nunca pasan del tope.
    await q("update billing_counters set used = 0, cap = 3 where key = 'founder'");
    await q("delete from founder_claims");
    const many = await Promise.all(Array.from({ length: 8 }, async (_, i) => {
      const c = new Client({ connectionString: url });
      await c.connect();
      try {
        const u = (await c.query("insert into auth.users (email) values ($1) returning id", [`f${i}@x.com`])).rows[0].id;
        return (await c.query("select claim_founder_seat($1) as ok", [u])).rows[0].ok as boolean;
      } finally { await c.end(); }
    }));
    expect(many.filter(Boolean)).toHaveLength(3);
    expect((await q("select used from billing_counters where key='founder'")).rows[0].used).toBe(3);
    // La app no puede reservar ni ver plazas por su cuenta; sí cuántas quedan.
    await expect(as(ids.dani, (c) => c.query("select claim_founder_seat($1)", [ids.dani]))).rejects.toThrow(/permission denied/);
    expect((await as(ids.dani, (c) => c.query("select founder_seats_left() as n"))).rows[0].n).toBe(0);
    await q("update billing_counters set used = 0, cap = 100 where key = 'founder'");
  });

  it("afiliados: alta al instante, enlace solo para cuentas nuevas, mes gratis y RLS", async () => {
    // Bea se hace afiliada: activa al momento (17/12, sin aprobación); no puede tocar su fila.
    const a = (await as(ids.bea, (c) => c.query("select code, status, percent_bp from affiliate_apply('Bea-Shop','Bizum')"), true)).rows[0];
    expect(a).toEqual({ code: "bea-shop", status: "approved", percent_bp: 3000 });
    await expect(as(ids.bea, (c) => c.query("update affiliates set status='paused'"))).rejects.toThrow(/permission denied/);
    await expect(as(ids.cris, (c) => c.query("select affiliate_apply('bea-shop')"), true)).rejects.toThrow(/duplicate/);
    await expect(as(ids.cris, (c) => c.query("select affiliate_apply('no vale!')"), true)).rejects.toThrow(/check/);
    // En pausa (lo decide el dueño): el enlace no cuenta.
    await q("update affiliates set status='paused' where code='bea-shop'");
    expect((await as(ids.dani, (c) => c.query("select referral_claim('bea-shop') as ok"), true)).rows[0].ok).toBe(false);
    const affId = (await q("update affiliates set status='approved' where code='bea-shop' returning id")).rows[0].id;
    // Una misma no se puede referir; una cuenta vieja tampoco; Dani (nueva) sí, una vez.
    expect((await as(ids.bea, (c) => c.query("select referral_claim('bea-shop') as ok"), true)).rows[0].ok).toBe(false);
    await q("update profiles set created_at = now() - interval '10 days' where user_id = $1", [ids.cris]);
    expect((await as(ids.cris, (c) => c.query("select referral_claim('bea-shop') as ok"), true)).rows[0].ok).toBe(false);
    expect((await as(ids.dani, (c) => c.query("select referral_claim('BEA-SHOP') as ok"), true)).rows[0].ok).toBe(true);
    expect((await as(ids.dani, (c) => c.query("select referral_claim('bea-shop') as ok"), true)).rows[0].ok).toBe(false);
    // Dani ya no tiene un mes gratis sin tarjeta: su prueba de 30 días es la de Stripe, con tarjeta (la ofrece el servidor).
    const st = (await as(ids.dani, (c) => c.query("select trial_reason, trial_ends_at from billing_sync()"), true)).rows[0];
    expect(st).toEqual({ trial_reason: null, trial_ends_at: null });
    // Bea ve su registro (solo el id); Ana no ve nada; Dani ve de quién viene.
    expect((await as(ids.bea, (c) => c.query("select referred_user_id from referrals"))).rows).toEqual([{ referred_user_id: ids.dani }]);
    expect((await as(ids.ana, (c) => c.query("select id from referrals"))).rows).toHaveLength(0);
    expect((await as(ids.dani, (c) => c.query("select affiliate_id from referrals"))).rows).toEqual([{ affiliate_id: affId }]);
    expect((await as(ids.ana, (c) => c.query("select id from affiliates"))).rows).toHaveLength(0);
    // Comisiones: las escribe el servidor (una por factura) y solo las lee el afiliado.
    const ref = (await q("select id from referrals where referred_user_id=$1", [ids.dani])).rows[0].id;
    await q("insert into affiliate_commissions (affiliate_id, referral_id, stripe_invoice_id, amount_cents, commission_cents) values ($1,$2,'in_1',699,209)", [affId, ref]);
    await expect(q("insert into affiliate_commissions (affiliate_id, referral_id, stripe_invoice_id, amount_cents, commission_cents) values ($1,$2,'in_1',699,209)", [affId, ref])).rejects.toThrow(/duplicate/);
    expect((await as(ids.bea, (c) => c.query("select commission_cents, status from affiliate_commissions"))).rows).toEqual([{ commission_cents: 209, status: "pending" }]);
    expect((await as(ids.dani, (c) => c.query("select id from affiliate_commissions"))).rows).toHaveLength(0);
    await expect(as(ids.bea, (c) => c.query("update affiliate_commissions set status='paid'"))).rejects.toThrow(/permission denied/);
    // Con el código aprobado ya no se puede cambiar; «cómo cobrar», sí.
    expect((await as(ids.bea, (c) => c.query("select code, payout_note from affiliate_apply('otro','IBAN ES00')"), true)).rows[0]).toEqual({ code: "bea-shop", payout_note: "IBAN ES00" });
  });

  it("anuncios: cualquiera con sesión ve solo los activos y en fecha; nadie los escribe desde la app", async () => {
    await q(`insert into house_ads (title, link_url, placements) values ('Vivo','/planes','{home}'),('Apagado','/planes','{home}'),('Futuro','/planes','{orders}'),('Pasado','https://x.com','{redes}')`);
    await q("update house_ads set active=false where title='Apagado'");
    await q("update house_ads set starts_at = now() + interval '1 day' where title='Futuro'");
    await q("update house_ads set starts_at = now() - interval '3 days', ends_at = now() - interval '1 day' where title='Pasado'");
    expect((await as(ids.ana, (c) => c.query("select title from house_ads"))).rows).toEqual([{ title: "Vivo" }]);
    await expect(as(ids.ana, (c) => c.query("insert into house_ads (title, link_url) values ('x','/planes')"))).rejects.toThrow(/permission denied/);
    await expect(q("insert into house_ads (title, link_url) values ('x','http://inseguro.com')")).rejects.toThrow(/check/);
    await expect(q("insert into house_ads (title, link_url, placements) values ('x','/planes','{correo}')")).rejects.toThrow(/check/);
    await expect(q("set role anon; select * from house_ads").finally(() => q("reset role"))).rejects.toThrow(/permission denied/);
  });
});
