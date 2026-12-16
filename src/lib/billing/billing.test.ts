import { describe, expect, it } from "vitest";
import { daysLeft, liveSubscription, resolvePlan, UNBILLED } from "./effective";
import { afterRefund, commissionFor, commissionTotals, commissionWindowOpen, formatBp } from "./commission";
import { euros, founderCents, planBullets, upgradeForLimit, withinLimit, yearSavingCents } from "./pricing";
import { pickAd, type HouseAd } from "./ads";
import { normalizeCode, referralLink, suggestCode } from "./affiliate-code";
import { stripeKeySet, chargeRefundFacts, formEncode, invoiceFacts, planForPrice, signStripePayload, subscriptionRowFrom, verifyStripeSignature } from "./stripe-core";
import { AFFILIATE_COMMISSION_MONTHS, AFFILIATE_FREE_DAYS, PLANS, STARTER_TRIAL_MAX_DAYS } from "./plans";

const NOW = new Date("2026-12-16T10:00:00Z");
const future = "2026-12-30T10:00:00Z";
const past = "2026-12-01T10:00:00Z";

describe("plan efectivo", () => {
  it("dueño = Max gratis, sin prueba", () => {
    expect(resolvePlan({ owner: true, subs: [], state: null, now: NOW })).toMatchObject({ plan: "max", source: "owner", trialing: false });
  });
  it("sin nada = Gratis", () => {
    expect(resolvePlan({ owner: false, subs: [], state: null, now: NOW })).toMatchObject({ plan: "free", source: "free" });
  });
  it("suscripción viva = su plan; cancelada no cuenta; past_due sí (Stripe reintenta)", () => {
    const sub = (plan: "basico" | "pro" | "max", status: string) => ({ plan, status, current_period_end: future });
    expect(resolvePlan({ owner: false, subs: [sub("basico", "active")], state: null, now: NOW }).plan).toBe("basico");
    expect(resolvePlan({ owner: false, subs: [sub("max", "canceled")], state: null, now: NOW }).plan).toBe("free");
    expect(resolvePlan({ owner: false, subs: [sub("pro", "past_due")], state: null, now: NOW }).plan).toBe("pro");
    expect(liveSubscription([sub("basico", "active"), sub("max", "active")])?.plan).toBe("max");
    const t = resolvePlan({ owner: false, subs: [sub("pro", "trialing")], state: null, now: NOW });
    expect(t).toMatchObject({ plan: "pro", trialing: true, trialReason: "stripe" });
  });
  it("prueba de BiBuru = Max mientras dura (también si paga un plan menor)", () => {
    const st = { trial_reason: "starter", trial_ends_at: future };
    expect(resolvePlan({ owner: false, subs: [], state: st, now: NOW })).toMatchObject({ plan: "max", source: "trial", trialing: true, trialReason: "starter" });
    expect(resolvePlan({ owner: false, subs: [{ plan: "basico", status: "active", current_period_end: future }], state: { trial_reason: "affiliate", trial_ends_at: future }, now: NOW }))
      .toMatchObject({ plan: "max", trialReason: "affiliate" });
    expect(resolvePlan({ owner: false, subs: [], state: { trial_reason: "starter", trial_ends_at: past }, now: NOW }).plan).toBe("free");
  });
  it("días que quedan", () => {
    expect(daysLeft("2026-12-17T09:00:00Z", NOW)).toBe(1);
    expect(daysLeft(past, NOW)).toBe(0);
    expect(daysLeft(null, NOW)).toBe(0);
  });
  it("los días de prueba coinciden con los fijados en la base de datos (30)", () => {
    expect(STARTER_TRIAL_MAX_DAYS).toBe(30);
    expect(AFFILIATE_FREE_DAYS).toBe(30);
  });
});

describe("límites y precios", () => {
  it("dentro del límite", () => {
    expect(withinLimit(15, 14)).toBe(true);
    expect(withinLimit(15, 15)).toBe(false);
    expect(withinLimit(null, 9999)).toBe(true);
  });
  it("plan al que subir por cada límite", () => {
    expect(upgradeForLimit("ordersPerMonth", "free")).toBe("basico");
    expect(upgradeForLimit("businesses", "free")).toBe("pro"); // Básico también tiene 1 negocio
    expect(upgradeForLimit("businesses", "pro")).toBe("max");
    expect(upgradeForLimit("scheduledPostsPerMonth", "basico")).toBe("pro");
    expect(upgradeForLimit("ordersPerMonth", "max")).toBeNull();
  });
  it("ahorro anual y Fundador", () => {
    expect(yearSavingCents("basico")).toBe(PLANS.basico.monthCents * 12 - PLANS.basico.yearCents);
    expect(yearSavingCents("free")).toBe(0);
    expect(founderCents(799)).toBe(479);
    expect(founderCents(14900)).toBe(8940);
  });
  it("importes en formato de España", () => {
    expect(euros(799)).toBe("7,99 €");
    expect(euros(7900)).toBe("79 €");
    expect(euros(123456)).toBe("1.234,56 €");
  });
  it("la tabla: Gratis con anuncios, Pro con varios negocios, Max con IA", () => {
    expect(planBullets("free")).toContain("Con anuncios");
    expect(planBullets("pro")[0]).toBe("3 negocios");
    expect(planBullets("pro")).toContain("Todo lo de Básico");
    expect(planBullets("max")).toContain("Conector de Claude");
    expect(planBullets("max")[0]).toBe("Negocios sin límite");
  });
});

describe("comisiones", () => {
  it("hacia abajo al céntimo y con tope", () => {
    expect(commissionFor(799, 3000)).toBe(239);
    expect(commissionFor(0, 3000)).toBe(0);
    expect(commissionFor(1000, 20000)).toBe(1000);
    expect(commissionFor(-5, 3000)).toBe(0);
  });
  it("reembolsos: total anula, parcial recalcula, pagada no se toca", () => {
    expect(afterRefund({ amount_cents: 799, status: "pending" }, 799, 3000)).toEqual({ status: "void", commission_cents: 0, amount_cents: 799 });
    expect(afterRefund({ amount_cents: 1000, status: "pending" }, 400, 3000)).toEqual({ status: "pending", commission_cents: 180, amount_cents: 1000 });
    expect(afterRefund({ amount_cents: 1000, status: "paid" }, 1000, 3000)).toBeNull();
  });
  it("solo los 12 primeros meses desde el primer pago del referido", () => {
    expect(AFFILIATE_COMMISSION_MONTHS).toBe(12);
    const first = "2026-01-15T10:00:00Z";
    expect(commissionWindowOpen(null, "2030-01-01T00:00:00Z", AFFILIATE_COMMISSION_MONTHS)).toBe(true); // primer pago
    expect(commissionWindowOpen(first, "2026-12-15T10:00:00Z", AFFILIATE_COMMISSION_MONTHS)).toBe(true); // mes 12
    expect(commissionWindowOpen(first, "2027-01-15T09:59:59Z", AFFILIATE_COMMISSION_MONTHS)).toBe(true);
    expect(commissionWindowOpen(first, "2027-01-15T10:00:00Z", AFFILIATE_COMMISSION_MONTHS)).toBe(false); // mes 13: nada
    expect(commissionWindowOpen(first, "2028-02-01T00:00:00Z", AFFILIATE_COMMISSION_MONTHS)).toBe(false);
  });
  it("totales y %", () => {
    expect(commissionTotals([{ status: "pending", commission_cents: 100 }, { status: "paid", commission_cents: 50 }, { status: "void", commission_cents: 0 }])).toEqual({ pending: 100, available: 0, applied: 0, transferred: 50, paid: 50 });
    expect(formatBp(3000)).toBe("30 %");
    expect(formatBp(1250)).toBe("12,5 %");
  });
});

describe("anuncios", () => {
  const ad = (id: string, o: Partial<HouseAd> = {}): HouseAd => ({ id, title: id, body: null, image_url: null, link_url: "/planes", cta: null, placements: ["home"], weight: 1, starts_at: null, ends_at: null, active: true, ...o });
  it("solo los vigentes de esa pantalla, por peso", () => {
    const ads = [ad("a", { weight: 1 }), ad("b", { weight: 3 }), ad("c", { placements: ["orders"] }), ad("d", { ends_at: past }), ad("e", { active: false })];
    expect(pickAd(ads, "home", NOW, 0)?.id).toBe("a");
    expect(pickAd(ads, "home", NOW, 0.3)?.id).toBe("b");
    expect(pickAd(ads, "home", NOW, 0.999)?.id).toBe("b");
    expect(pickAd(ads, "orders", NOW, 0.5)?.id).toBe("c");
    expect(pickAd(ads, "redes", NOW, 0.5)).toBeNull();
    expect(pickAd([ad("f", { starts_at: future })], "home", NOW, 0)).toBeNull();
  });
});

describe("afiliados", () => {
  it("códigos", () => {
    expect(normalizeCode(" Ane-Perez ")).toBe("ane-perez");
    expect(normalizeCode("ab")).toBeNull();
    expect(normalizeCode("-abc")).toBeNull();
    expect(normalizeCode("a b c")).toBeNull();
    expect(suggestCode("Ane Pérez")).toBe("ane-perez");
    expect(suggestCode("yo@example.com")).toBe("yo-bibu");
    expect(referralLink("https://bi-buru.vercel.app/", "ane")).toBe("https://bi-buru.vercel.app/r/ane");
  });
});

describe("Stripe sin red", () => {
  const env = { STRIPE_PRICE_BASICO_MONTH: "price_bm", STRIPE_PRICE_MAX_YEAR: "price_my" };
  it("firma del webhook: válida, alterada, caducada", () => {
    const body = '{"id":"evt_1"}';
    const h = signStripePayload(body, "whsec_x", 1000);
    expect(verifyStripeSignature(body, h, "whsec_x", 1100)).toBe(true);
    expect(verifyStripeSignature(body + " ", h, "whsec_x", 1100)).toBe(false);
    expect(verifyStripeSignature(body, h, "whsec_y", 1100)).toBe(false);
    expect(verifyStripeSignature(body, h, "whsec_x", 2000)).toBe(false);
    expect(verifyStripeSignature(body, null, "whsec_x", 1100)).toBe(false);
  });
  it("formularios anidados", () => {
    expect(formEncode({ mode: "subscription", line_items: [{ price: "p", quantity: 1 }], metadata: { user_id: "u" }, x: undefined }))
      .toBe("mode=subscription&line_items%5B0%5D%5Bprice%5D=p&line_items%5B0%5D%5Bquantity%5D=1&metadata%5Buser_id%5D=u");
  });
  it("precios → plan", () => {
    expect(planForPrice("price_bm", env)).toEqual({ plan: "basico", interval: "month" });
    expect(planForPrice("price_zz", env)).toBeNull();
  });
  const uid = "11111111-1111-4111-8111-111111111111";
  it("suscripción (API clásica y 2025)", () => {
    const classic = { object: "subscription", id: "sub_1", customer: "cus_1", status: "active", current_period_end: 1_800_000_000, cancel_at_period_end: false, trial_end: null, metadata: { user_id: uid, founder: "1" }, items: { data: [{ price: { id: "price_bm", recurring: { interval: "month" } } }] } };
    expect(subscriptionRowFrom(classic, env)).toMatchObject({ user_id: uid, plan: "basico", billing_interval: "month", status: "active", founder: true, stripe_price_id: "price_bm", current_period_end: new Date(1_800_000_000_000).toISOString() });
    const basil = { object: "subscription", id: "sub_2", customer: { id: "cus_2" }, status: "trialing", metadata: { plan: "max" }, items: { data: [{ current_period_end: 1_800_000_000, price: { id: "price_otro", recurring: { interval: "year" } } }] } };
    expect(subscriptionRowFrom(basil, env, uid)).toMatchObject({ plan: "max", billing_interval: "year", status: "trialing", stripe_customer_id: "cus_2" });
    expect(subscriptionRowFrom({ ...basil, metadata: {} }, env, uid)).toBeNull(); // precio desconocido y sin plan
    expect(subscriptionRowFrom(classic, env, null)).not.toBeNull();
    expect(subscriptionRowFrom({ ...classic, metadata: {} }, env, null)).toBeNull(); // no se sabe de quién es
  });
  it("facturas y reembolsos", () => {
    expect(invoiceFacts({ object: "invoice", id: "in_1", customer: "cus_1", subscription: "sub_1", amount_paid: 479, currency: "EUR", charge: "ch_1", payment_intent: "pi_1" }))
      .toEqual({ id: "in_1", customer: "cus_1", subscription: "sub_1", amountPaid: 479, currency: "eur", charge: "ch_1", paymentIntent: "pi_1" });
    expect(invoiceFacts({ object: "invoice", id: "in_2", customer: "cus_1", amount_paid: 799, currency: "eur", parent: { subscription_details: { subscription: "sub_9" } } })?.subscription).toBe("sub_9");
    expect(chargeRefundFacts({ object: "charge", id: "ch_1", payment_intent: "pi_1", amount_refunded: 200 })).toEqual({ charge: "ch_1", invoice: null, paymentIntent: "pi_1", refunded: 200 });
    expect(invoiceFacts({ object: "charge" })).toBeNull();
  });
});

describe("facturación apagada (sin Stripe)", () => {
  it("stripeKeySet solo con STRIPE_SECRET_KEY (los precios o el webhook solos no la encienden)", () => {
    expect(stripeKeySet({})).toBe(false);
    expect(stripeKeySet({ STRIPE_SECRET_KEY: "  " })).toBe(false);
    expect(stripeKeySet({ STRIPE_WEBHOOK_SECRET: "whsec_x", STRIPE_PRICE_MAX_MONTH: "price_1" })).toBe(false);
    expect(stripeKeySet({ STRIPE_SECRET_KEY: "sk_test_x" })).toBe(true);
  });
  it("apagada = todo incluido (como Max), sin prueba ni anuncios", () => {
    expect(UNBILLED).toMatchObject({ plan: "max", source: "unbilled", trialing: false, subscription: null });
  });
});

describe("plan en la base de datos", () => {
  it("la política de ofertas exige «pro»: mismo plan mínimo que marketplace (migración 20261217001100)", async () => {
    const { FEATURE_MIN_PLAN } = await import("./plans");
    expect(FEATURE_MIN_PLAN.marketplace).toBe("pro");
  });
});
