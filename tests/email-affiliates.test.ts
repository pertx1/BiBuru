import { readFileSync } from "node:fs";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Correo automático (migración 20261217001500), afiliados automáticos (20261217001501) y fecha de lanzamiento (20261217001502).
 */
d("correo, afiliados automáticos y fecha de lanzamiento", () => {
  const db = new Client({ connectionString: url });
  const id: Record<string, string> = {};
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string | null, fn: (c: Client) => Promise<T>, commit = false) {
    await db.query("begin");
    try {
      await db.query(uid ? "set local role authenticated" : "set local role anon");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
      const r = await fn(db);
      await db.query(commit ? "commit" : "rollback");
      return r;
    } catch (e) { await db.query("rollback"); throw e; }
  }
  const log = (key: string, to: string, category = "marketing", extra = "") =>
    q(`insert into email_log (dedupe_key, to_email, kind, category, template${extra ? ", " + extra.split("=")[0] : ""}) values ($1,$2,'t',$3,'test'${extra ? ", " + extra.split("=")[1] : ""}) on conflict (dedupe_key) do nothing returning id`, [key, to, category]);

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    await q("delete from email_log; delete from email_suppressions; delete from email_campaigns; delete from waitlist");
    for (const k of ["ana", "bea", "cris"]) id[k] = (await q("insert into auth.users (email) values ($1) returning id", [k === "cris" ? "A.na+otra@gmail.com" : `${k}@gmail.com`])).rows[0].id;
  });
  afterAll(async () => {
    await q("delete from email_log; delete from email_suppressions; delete from email_campaigns; delete from waitlist");
    await db.end();
  });

  it("email_log, bajas y campañas: nadie desde la app (ni con sesión ni sin ella)", async () => {
    for (const t of ["email_log", "email_suppressions", "email_campaigns", "billing_fingerprints"]) {
      await expect(as(id.ana, (c) => c.query(`select * from ${t}`))).rejects.toThrow(/permission denied/);
      await expect(as(null, (c) => c.query(`select * from ${t}`))).rejects.toThrow(/permission denied/);
    }
    for (const f of ["email_claim(null, 1, 1)", "email_stats()", `user_email('${id.ana}')`, "email_enqueue_waitlist('x','x','test','{}',0)"]) {
      await expect(as(id.ana, (c) => c.query(`select * from ${f}`))).rejects.toThrow(/permission denied/);
    }
    await expect(as(id.ana, (c) => c.query(`select affiliate_payout_claim('${id.ana}', 'credit', 1)`))).rejects.toThrow(/permission denied/);
  });

  it("idempotencia, reclamo con tope (transaccionales primero) y bajas solo para marketing", async () => {
    expect((await log("k:1", "uno@x.com")).rows).toHaveLength(1);
    expect((await log("k:1", "uno@x.com")).rows).toHaveLength(0); // misma clave: no se repite
    await log("k:2", "dos@x.com");
    await log("k:3", "tres@x.com", "transactional");
    await log("k:4", "baja@x.com");
    await log("k:5", "baja@x.com", "transactional");
    await log("k:6", "luego@x.com", "marketing", "send_after=now() + interval '1 hour'");
    await q("insert into email_suppressions (email) values ('baja@x.com')");
    await expect(q("insert into email_suppressions (email) values ('MAYUS@x.com')")).rejects.toThrow(/check/);
    // Tope: 2 en total y 1 de marketing → los dos transaccionales (también el de la baja) y nada de marketing.
    const first = (await q("select dedupe_key from email_claim(null, 2, 1) order by dedupe_key")).rows.map((r) => r.dedupe_key);
    expect(first).toEqual(["k:3", "k:5"]);
    expect((await q("select status, error from email_log where dedupe_key='k:4'")).rows[0]).toEqual({ status: "skipped", error: "baja" });
    // Reclamar otra vez no devuelve lo que ya está «enviándose»; sí lo de marketing que quepa (por prioridad y antigüedad).
    const second = (await q("select dedupe_key, attempts from email_claim(null, 10, 1)")).rows;
    expect(second).toEqual([{ dedupe_key: "k:1", attempts: 1 }]);
    // Con ids: solo esos. Lo programado para más tarde no sale todavía.
    const k2 = (await q("select id from email_log where dedupe_key='k:2'")).rows[0].id;
    expect((await q("select dedupe_key from email_claim(array[$1::uuid], 10, 10)", [k2])).rows).toEqual([{ dedupe_key: "k:2" }]);
    expect((await q("select * from email_claim(null, 10, 10)")).rows).toHaveLength(0);
    // Un envío que se quedó colgado (candado vencido) se puede reclamar otra vez.
    await q("update email_log set locked_until = now() - interval '1 minute' where dedupe_key = 'k:1'");
    expect((await q("select dedupe_key, attempts from email_claim(null, 10, 10)")).rows).toEqual([{ dedupe_key: "k:1", attempts: 2 }]);
    await q("update email_log set status='sent', sent_at=now() where dedupe_key in ('k:1','k:3')");
    const st = (await q("select * from email_stats()")).rows[0];
    expect(st).toMatchObject({ sent_today: 2, sent_month: 2, queued: 3, skipped_7d: 1 });
  });

  it("campaña a la lista: una por persona, sin bajas, con puesto y código; como mucho una pasada por hora", async () => {
    await q("delete from email_log; delete from email_suppressions");
    for (const e of ["w1@x.com", "w2@x.com", "w3@x.com"]) await q("select waitlist_join($1, null, null, null, null, null, null)", [e]);
    await q("insert into email_suppressions (email) values ('w2@x.com')");
    const n = (await q("select email_enqueue_waitlist('launch:2027-01-10T18:00', 'launch', 'launch-day', '{\"launchAt\":\"2027-01-10T18:00:00Z\"}', 0) as n")).rows[0].n;
    expect(n).toBe(2);
    const rows = (await q("select to_email, priority, params from email_log order by priority")).rows;
    expect(rows.map((r) => r.to_email)).toEqual(["w1@x.com", "w3@x.com"]);
    expect(rows[0].params).toMatchObject({ launchAt: "2027-01-10T18:00:00Z", rank: 1 });
    expect(rows[0].params.code).toMatch(/^[a-z0-9]{8}$/);
    await q("select waitlist_join('w4@x.com', null, null, null, null, null, null)");
    expect((await q("select email_enqueue_waitlist('launch:2027-01-10T18:00', 'launch', 'launch-day', '{}', 0) as n")).rows[0].n).toBe(0);
    await q("update email_campaigns set enqueued_at = now() - interval '2 hours'");
    expect((await q("select email_enqueue_waitlist('launch:2027-01-10T18:00', 'launch', 'launch-day', '{}', 0) as n")).rows[0].n).toBe(1); // solo la nueva
    expect((await q("select user_email($1) as e", [id.cris])).rows[0].e).toBe("a.na+otra@gmail.com");
  });

  it("afiliados: alta al instante y sin autorreferidos por correo normalizado", async () => {
    const a = (await as(id.ana, (c) => c.query("select id, status, payout_method from affiliate_apply('ana-shop', null)"), true)).rows[0];
    expect(a).toMatchObject({ status: "approved", payout_method: "credit" });
    id.aff = a.id;
    // Cris es «a.na+otra@gmail.com» = ana@gmail.com: no cuenta. Bea sí.
    expect((await as(id.cris, (c) => c.query("select referral_claim('ana-shop') as ok"), true)).rows[0].ok).toBe(false);
    expect((await as(id.bea, (c) => c.query("select referral_claim('ana-shop') as ok"), true)).rows[0].ok).toBe(true);
    expect((await q("select normalize_email(' A.N.A+x@googlemail.com ') as e")).rows[0].e).toBe("ana@gmail.com");
    // El código no se cambia después (los enlaces compartidos seguirían rotos).
    expect((await as(id.ana, (c) => c.query("select code from affiliate_apply('otro-codigo', null)"), true)).rows[0].code).toBe("ana-shop");
  });

  it("abonos: se reclaman una vez, se cierran y se pueden retomar con el mismo id", async () => {
    id.ref = (await q("select id from referrals where referred_user_id=$1", [id.bea])).rows[0].id;
    const ins = (inv: string, cents: number, status = "available") =>
      q("insert into affiliate_commissions (affiliate_id, referral_id, stripe_invoice_id, amount_cents, commission_cents, status, available_at) values ($1,$2,$3,$4,$5,$6, now()) returning id", [id.aff, id.ref, inv, cents * 3, cents, status]);
    await ins("in_a", 300);
    await ins("in_b", 200);
    await ins("in_c", 999, "pending");
    await expect(q("update affiliate_commissions set status='cobrada' where stripe_invoice_id='in_a'")).rejects.toThrow(/check/);
    // Mínimo no alcanzado: nada.
    expect((await q("select id from affiliate_payout_claim($1, 'connect', 2000)", [id.aff])).rows[0].id).toBeNull();
    const p = (await q("select * from affiliate_payout_claim($1, 'credit', 1)", [id.aff])).rows[0];
    expect(p).toMatchObject({ amount_cents: 500, method: "credit", status: "pending", attempts: 1 });
    // Un fallo temporal: el siguiente intento devuelve EL MISMO abono (misma clave de idempotencia en Stripe).
    await q("select affiliate_payout_finish($1, 'retry', '', 'Stripe 500')", [p.id]);
    const again = (await q("select * from affiliate_payout_claim($1, 'credit', 1)", [id.aff])).rows[0];
    expect(again).toMatchObject({ id: p.id, attempts: 2, error: "Stripe 500" });
    await expect(q("insert into affiliate_payouts (affiliate_id, method, amount_cents) values ($1,'credit',1)", [id.aff])).rejects.toThrow(/duplicate/);
    await q("select affiliate_payout_finish($1, 'done', 'cbtxn_1', '')", [p.id]);
    expect((await q("select stripe_invoice_id, status, applied_at is not null as a from affiliate_commissions order by stripe_invoice_id")).rows).toEqual([
      { stripe_invoice_id: "in_a", status: "applied", a: true }, { stripe_invoice_id: "in_b", status: "applied", a: true }, { stripe_invoice_id: "in_c", status: "pending", a: false },
    ]);
    // Cerrar dos veces no hace nada; fallo permanente suelta las comisiones.
    await q("select affiliate_payout_finish($1, 'failed', '', 'x')", [p.id]);
    expect((await q("select status from affiliate_payouts where id=$1", [p.id])).rows[0].status).toBe("done");
    await ins("in_d", 50);
    const p2 = (await q("select * from affiliate_payout_claim($1, 'credit', 1)", [id.aff])).rows[0];
    await q("select affiliate_payout_finish($1, 'failed', '', 'No such customer')", [p2.id]);
    expect((await q("select status, payout_id from affiliate_commissions where stripe_invoice_id='in_d'")).rows[0]).toEqual({ status: "available", payout_id: null });
    // La afiliada ve sus abonos; nadie más.
    expect((await as(id.ana, (c) => c.query("select amount_cents, status from affiliate_payouts order by created_at"))).rows).toEqual([{ amount_cents: 500, status: "done" }, { amount_cents: 50, status: "failed" }]);
    expect((await as(id.bea, (c) => c.query("select id from affiliate_payouts"))).rows).toHaveLength(0);
    await expect(as(id.ana, (c) => c.query("update affiliate_payouts set status='done'"))).rejects.toThrow(/permission denied/);
  });

  it("fecha de lanzamiento: 10/01/2027 19:00 de Madrid solo si no había fecha; no toca el modo", async () => {
    const sql = readFileSync("supabase/migrations/20261217001502_launch_date.sql", "utf8");
    const before = (await q("select mode, launch_at from billing_settings")).rows[0];
    try {
      await q("update billing_settings set launch_at = null, mode = 'live'");
      await q(sql);
      const r = (await q("select mode, launch_at, to_char(launch_at at time zone 'Europe/Madrid', 'YYYY-MM-DD HH24:MI ID') as madrid from billing_settings")).rows[0];
      expect(r.mode).toBe("live");
      expect(r.madrid).toBe("2027-01-10 19:00 7"); // domingo (ISO 7)
      expect(r.launch_at.toISOString()).toBe("2027-01-10T18:00:00.000Z");
      await q("update billing_settings set launch_at = '2027-02-01 10:00+00'");
      await q(sql);
      expect((await q("select launch_at from billing_settings")).rows[0].launch_at.toISOString()).toBe("2027-02-01T10:00:00.000Z");
    } finally {
      await q("update billing_settings set mode = $1, launch_at = $2", [before.mode, before.launch_at]);
    }
  });
});
