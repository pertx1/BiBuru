import { describe, expect, it } from "vitest";
import { resolvePlan } from "./effective";
import { can, FEATURE_MIN_PLAN, MARKETPLACE_FEE_BP, MARKETPLACE_FEE_MIN_CENTS, PAID_TRIAL_DAYS } from "./plans";
import { planBullets } from "./pricing";
import { marketFeeFacts } from "./stripe-core";
import { chargeDayOf, firstChargeCents, firstChargeLine, trialButton, trialChargeDay, trialEndingSoon, trialOfferDays, trialTerms } from "./trial";
import { brandTotalCents, marketFeeCents, marketFeeLine } from "@/lib/marketplace/fee";
import { planTrialEndPush } from "@/lib/notifications/planning";

const NOW = new Date("2026-12-16T10:00:00Z");
const fresh = { everSubscribed: false, paidTrialUsed: false, oldTrial: null, referred: false };

describe("prueba con tarjeta (15 días, una por persona)", () => {
  it("cuenta nueva: 15 días; por un afiliado: 30", () => {
    expect(PAID_TRIAL_DAYS).toBe(15);
    expect(trialOfferDays(fresh, NOW)).toBe(15);
    expect(trialOfferDays({ ...fresh, referred: true }, NOW)).toBe(30);
  });
  it("una sola prueba: ni tras suscribirse, ni tras usarla, ni tras la antigua ya acabada", () => {
    expect(trialOfferDays({ ...fresh, everSubscribed: true }, NOW)).toBeNull();
    expect(trialOfferDays({ ...fresh, paidTrialUsed: true, referred: true }, NOW)).toBeNull();
    expect(trialOfferDays({ ...fresh, oldTrial: { startedAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-01T00:00:00Z" } }, NOW)).toBeNull();
  });
  it("la prueba antigua aún en curso pasa a Stripe con los días que le quedan", () => {
    expect(trialOfferDays({ ...fresh, oldTrial: { startedAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-20T09:00:00Z" } }, NOW)).toBe(4);
  });
  it("texto de transparencia: cuánto, cuándo y cómo no pagar (dd/mm/aaaa, euros)", () => {
    const day = trialChargeDay(NOW, 15);
    expect(day).toBe("2026-12-31");
    expect(trialTerms({ days: 15, priceCents: 699, interval: "month", chargeDay: day }))
      .toBe("15 días gratis. Después 6,99 €/mes. Cancela cuando quieras antes del 31/12/2026 y no se te cobra nada.");
    expect(trialTerms({ days: 30, priceCents: 14900, interval: "year", chargeDay: "2027-01-15" })).toContain("Después 149 €/año");
    expect(trialButton(15)).toBe("Empezar 15 días gratis");
  });
  it("primer cobro de una prueba en curso (con Fundador) y aviso 2 días antes", () => {
    expect(firstChargeCents("max", "month")).toBe(1799);
    expect(firstChargeCents("max", "year", true)).toBe(8940);
    expect(firstChargeLine("2026-12-31T09:00:00Z", 1799)).toBe("El 31/12/2026 se cobran 17,99 €");
    expect(chargeDayOf("2026-12-31T23:30:00Z")).toBe("2027-01-01"); // Madrid
    expect(trialEndingSoon("2026-12-18T09:00:00Z", NOW)).toBe(true);
    expect(trialEndingSoon("2026-12-18T11:00:00Z", NOW)).toBe(false);
    expect(trialEndingSoon("2026-12-16T09:00:00Z", NOW)).toBe(false);
    expect(trialEndingSoon(null, NOW)).toBe(false);
  });
  it("la prueba de Stripe usa trial_end como fin", () => {
    const e = resolvePlan({ owner: false, subs: [{ plan: "max", status: "trialing", current_period_end: "2027-01-31T00:00:00Z", trial_end: "2026-12-31T00:00:00Z" }], state: null, now: NOW });
    expect(e).toMatchObject({ plan: "max", trialing: true, trialReason: "stripe", trialEndsAt: "2026-12-31T00:00:00Z" });
  });
});

describe("aviso push del primer cobro", () => {
  const t = { id: "sub_1", trialEnd: "2026-12-18T09:00:00Z", planName: "Max", amountCents: 1799, tz: "Europe/Madrid", canceled: false };
  it("de día, dentro de los 2 últimos días, una clave por prueba", () => {
    const n = planTrialEndPush(NOW, { date: "2026-12-16", time: "11:00" }, t);
    expect(n).toMatchObject({ key: "trial-end:sub_1:2026-12-18", kind: "trial", url: "/ajustes#plan" });
    expect(n?.body).toContain("El 18/12/2026 se cobran 17,99 €");
  });
  it("nada de noche, nada si la canceló y nada fuera de la ventana", () => {
    expect(planTrialEndPush(NOW, { date: "2026-12-16", time: "09:59" }, t)).toBeNull();
    expect(planTrialEndPush(NOW, { date: "2026-12-16", time: "21:00" }, t)).toBeNull();
    expect(planTrialEndPush(NOW, { date: "2026-12-16", time: "11:00" }, { ...t, canceled: true })).toBeNull();
    expect(planTrialEndPush(NOW, { date: "2026-12-16", time: "11:00" }, { ...t, trialEnd: "2026-12-20T09:00:00Z" })).toBeNull();
  });
});

describe("link in bio en Gratis", () => {
  it("Gratis la publica (con la marca); los planes de pago quitan la marca y ven los clics; el media kit sigue en Pro", () => {
    expect(FEATURE_MIN_PLAN.linkInBio).toBe("free");
    expect(can("free", "linkInBio")).toBe(true);
    expect(can("free", "bioPro")).toBe(false);
    expect(can("basico", "bioPro")).toBe(true);
    expect(can("basico", "mediaKit")).toBe(false);
    expect(can("pro", "mediaKit")).toBe(true);
    expect(planBullets("free")).toContain("Link in bio (con la marca biburu)");
  });
});

describe("comisión del tablón de marcas", () => {
  it("10 % de lo pactado, mínimo 5 € (solo producto = 5 €)", () => {
    expect(MARKETPLACE_FEE_BP).toBe(1000);
    expect(MARKETPLACE_FEE_MIN_CENTS).toBe(500);
    expect(marketFeeCents(10_000)).toBe(1000);
    expect(marketFeeCents(15_005)).toBe(1501); // redondeo al céntimo
    expect(marketFeeCents(3000)).toBe(500);
    expect(marketFeeCents(null)).toBe(500);
    expect(marketFeeCents(-50)).toBe(500);
    expect(brandTotalCents(10_000)).toBe(11_000);
  });
  it("texto antes de aceptar", () => {
    expect(marketFeeLine(15_000)).toBe("Comisión biburu: 10 % = 15 €");
    expect(marketFeeLine(null)).toBe("Comisión biburu: 5 € (mínimo; el 10 % no llega)");
  });
  it("lee el pago de Stripe solo si es una comisión con solicitud válida", () => {
    const app = "0f1e2d3c-4b5a-4968-8776-655443322110";
    const s = { object: "checkout.session", id: "cs_1", metadata: { kind: "market_fee", app_id: app }, amount_total: 1000, payment_status: "paid", payment_intent: "pi_1" };
    expect(marketFeeFacts(s)).toEqual({ appId: app, session: "cs_1", paymentIntent: "pi_1", amount: 1000, paid: true });
    expect(marketFeeFacts({ ...s, payment_status: "unpaid" })?.paid).toBe(false);
    expect(marketFeeFacts({ ...s, metadata: { kind: "market_fee", app_id: "x" } })).toBeNull();
    expect(marketFeeFacts({ ...s, metadata: {} })).toBeNull();
  });
});
