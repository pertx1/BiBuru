import { describe, expect, it } from "vitest";
import { afterRefund, commissionTotals } from "@/lib/billing/commission";
import { AFFILIATE_HOLD_DAYS } from "@/lib/billing/plans";
import { availableAt, commissionStatusLabel, connectEnabled, connectPayoutDue, matured, normalizeEmail, payoutRoute, selfReferral, transientStripeStatus, type Party } from "./rules";

const party = (p: Partial<Party> & { userId: string }): Party => ({ email: null, customerId: null, fingerprints: [], ...p });

describe("antifraude de afiliados", () => {
  it("correo normalizado como en SQL", () => {
    expect(normalizeEmail(" A.n.a+tienda@GoogleMail.com ")).toBe("ana@gmail.com");
    expect(normalizeEmail("a.na+x@outlook.es")).toBe("a.na@outlook.es");
    expect(normalizeEmail(null)).toBe("");
  });
  it("misma cuenta, mismo correo, mismo cliente o misma tarjeta = autorreferido", () => {
    const aff = party({ userId: "a", email: "ana@gmail.com", customerId: "cus_a", fingerprints: ["fp1"] });
    expect(selfReferral(aff, party({ userId: "a" }))).toBe("self_referral");
    expect(selfReferral(aff, party({ userId: "b", email: "a.na+2@gmail.com" }))).toBe("self_referral");
    expect(selfReferral(aff, party({ userId: "b", customerId: "cus_a" }))).toBe("self_referral");
    expect(selfReferral(aff, party({ userId: "b", fingerprints: ["fp9", "fp1"] }))).toBe("self_referral");
    expect(selfReferral(aff, party({ userId: "b", email: "bea@gmail.com", customerId: "cus_b", fingerprints: ["fp2"] }))).toBeNull();
    // Sin datos no se acusa a nadie.
    expect(selfReferral(party({ userId: "a" }), party({ userId: "b" }))).toBeNull();
  });
});

describe("estados de una comisión", () => {
  const now = new Date("2027-02-10T12:00:00Z");
  it("pendiente 30 días y luego disponible", () => {
    expect(AFFILIATE_HOLD_DAYS).toBe(30);
    expect(availableAt("2027-01-11T12:00:00.000Z")).toBe("2027-02-10T12:00:00.000Z");
    expect(matured({ status: "pending", available_at: "2027-02-10T12:00:00Z" }, now)).toBe(true);
    expect(matured({ status: "pending", available_at: "2027-02-10T12:00:01Z" }, now)).toBe(false);
    expect(matured({ status: "available", available_at: "2027-01-01T00:00:00Z" }, now)).toBe(false);
  });
  it("textos para la persona", () => {
    expect(commissionStatusLabel({ status: "pending", available_at: "2027-02-10T23:30:00Z" })).toBe("Pendiente hasta el 11/02/2027");
    expect(commissionStatusLabel({ status: "available", available_at: null })).toBe("Disponible");
    expect(commissionStatusLabel({ status: "applied", available_at: null })).toBe("Aplicada como saldo");
    expect(commissionStatusLabel({ status: "paid", available_at: null })).toBe("Pagada");
    expect(commissionStatusLabel({ status: "void", available_at: null, void_reason: "dispute" })).toBe("Anulada (contracargo)");
  });
  it("reembolso: anula o recalcula pendientes y disponibles sin abono; lo ya abonado no se toca", () => {
    expect(afterRefund({ amount_cents: 1000, status: "available" }, 1000, 3000)).toEqual({ status: "void", commission_cents: 0, amount_cents: 1000 });
    expect(afterRefund({ amount_cents: 1000, status: "available" }, 500, 3000)).toEqual({ status: "available", commission_cents: 150, amount_cents: 1000 });
    expect(afterRefund({ amount_cents: 1000, status: "available", payout_id: "p" }, 1000, 3000)).toBeNull();
    expect(afterRefund({ amount_cents: 1000, status: "applied" }, 1000, 3000)).toBeNull();
  });
  it("totales por estado", () => {
    expect(commissionTotals([
      { status: "pending", commission_cents: 100 }, { status: "available", commission_cents: 30 }, { status: "applied", commission_cents: 20 },
      { status: "paid", commission_cents: 5 }, { status: "void", commission_cents: 0 },
    ])).toEqual({ pending: 100, available: 30, applied: 20, transferred: 5, paid: 25 });
  });
});

describe("cómo cobra", () => {
  const base = { connectEnabled: false, method: "credit", connectReady: false, connectAccount: null, customerId: "cus_1", activeSubscription: true };
  it("saldo en su suscripción si la tiene; si no, se acumula", () => {
    expect(payoutRoute(base)).toBe("credit");
    expect(payoutRoute({ ...base, activeSubscription: false })).toBeNull();
    expect(payoutRoute({ ...base, customerId: null })).toBeNull();
  });
  it("Connect solo activado, elegido y con la cuenta lista", () => {
    const c = { ...base, method: "connect", connectReady: true, connectAccount: "acct_1" };
    expect(payoutRoute({ ...c, connectEnabled: true })).toBe("connect");
    expect(payoutRoute(c)).toBe("credit"); // apagado en el servidor: saldo
    expect(payoutRoute({ ...c, connectEnabled: true, connectReady: false })).toBe("credit");
    expect(connectEnabled({ STRIPE_CONNECT: "1" })).toBe(true);
    expect(connectEnabled({})).toBe(false);
  });
  it("transferencia como mucho una al mes; errores de Stripe que se reintentan", () => {
    const now = new Date("2027-03-01T10:00:00Z");
    expect(connectPayoutDue(null, now)).toBe(true);
    expect(connectPayoutDue("2027-02-28T22:30:00Z", now)).toBe(true);
    expect(connectPayoutDue("2027-02-28T23:30:00Z", now)).toBe(false); // ya 01/03 en Madrid
    expect([null, 429, 500, 400, 404].map(transientStripeStatus)).toEqual([true, true, true, false, false]);
  });
});
