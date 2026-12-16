import { describe, expect, it } from "vitest";
import {
  brandDebts, brandReminderMessage, brandReminderSubject, canAddActive, deliverableMediaKind, deliverableTitle, dueLabel, dueOf,
  groupBoard, isActive, nextStatus, payState, remainingOf, type DealStatus,
} from "./status";

const deal = (id: string, status: DealStatus, amount: number, paid = 0, expected: string | null = null) =>
  ({ id, brand: `Marca ${id}`, status, amount_cents: amount, paid_cents: paid, expected_pay_date: expected });

describe("colaboraciones: estados", () => {
  it("avanzan por el camino y se paran en cobrada y perdida", () => {
    expect(nextStatus("propuesta")).toBe("aceptada");
    expect(nextStatus("aceptada")).toBe("entregada");
    expect(nextStatus("entregada")).toBe("facturada");
    expect(nextStatus("facturada")).toBe("cobrada");
    expect(nextStatus("cobrada")).toBeNull();
    expect(nextStatus("perdida")).toBeNull();
  });
  it("activas = las que aún no están cobradas ni perdidas; el límite del plan", () => {
    expect(isActive("propuesta")).toBe(true);
    expect(isActive("facturada")).toBe(true);
    expect(isActive("cobrada")).toBe(false);
    expect(isActive("perdida")).toBe(false);
    expect(canAddActive(0, 1)).toBe(true);
    expect(canAddActive(1, 1)).toBe(false);
    expect(canAddActive(99, null)).toBe(true);
  });
  it("tablero agrupado por estado", () => {
    const g = groupBoard([deal("a", "propuesta", 0), deal("b", "facturada", 100), deal("c", "propuesta", 0)]);
    expect(g.propuesta.map((d) => d.id).sort()).toEqual(["a", "c"]);
    expect(g.facturada).toHaveLength(1);
    expect(g.cobrada).toEqual([]);
  });
  it("entregables: tipo del borrador y título", () => {
    expect(deliverableMediaKind("reel")).toBe("reel");
    expect(deliverableMediaKind("tiktok")).toBe("reel");
    expect(deliverableMediaKind("ugc")).toBe("reel");
    expect(deliverableMediaKind("story")).toBe("image");
    expect(deliverableTitle(" Café Luna ", "story")).toBe("Café Luna · Story");
  });
});

describe("colaboraciones: cobros y deuda", () => {
  it("solo se debe desde «entregada» y lo cobrado se resta", () => {
    expect(dueOf(deal("a", "aceptada", 30000))).toBe(0);
    expect(dueOf(deal("a", "entregada", 30000))).toBe(30000);
    expect(dueOf(deal("a", "facturada", 30000, 10000))).toBe(20000);
    expect(dueOf(deal("a", "facturada", 30000, 40000))).toBe(0);
    expect(dueOf(deal("a", "cobrada", 30000, 0))).toBe(0);
    expect(remainingOf({ amount_cents: 30000, paid_cents: 12000 })).toBe(18000);
    expect(payState({ amount_cents: 0, paid_cents: 0 })).toBe("sin_importe");
    expect(payState({ amount_cents: 100, paid_cents: 0 })).toBe("sin_cobrar");
    expect(payState({ amount_cents: 100, paid_cents: 40 })).toBe("parcial");
    expect(payState({ amount_cents: 100, paid_cents: 100 })).toBe("cobrada");
  });
  it("«Me deben las marcas»: total y las atrasadas primero", () => {
    const r = brandDebts([
      deal("a", "facturada", 20000, 0, "2026-12-20"),
      deal("b", "entregada", 15000, 5000, "2026-12-01"),
      deal("c", "facturada", 9000, 0, "2026-12-10"),
      deal("d", "aceptada", 50000, 0, "2026-11-01"),
      deal("e", "entregada", 8000, 0, null),
    ], "2026-12-16");
    expect(r.total).toBe(20000 + 10000 + 9000 + 8000);
    expect(r.count).toBe(4);
    expect(r.overdue).toBe(2);
    expect(r.items.map((x) => x.deal.id)).toEqual(["b", "c", "a", "e"]);
    expect(r.items[0].overdueDays).toBe(15);
  });
  it("etiqueta de vencimiento", () => {
    expect(dueLabel(null, "2026-12-16")).toBeNull();
    expect(dueLabel("2026-12-16", "2026-12-16")).toBe("Vence hoy");
    expect(dueLabel("2026-12-15", "2026-12-16")).toBe("Atrasada 1 día");
    expect(dueLabel("2027-01-12", "2026-12-16")).toBe("Vence el 12/01/2027");
  });
  it("mensaje para la marca: lo entregado, el importe y la fecha; datos de pago solo si los hay", () => {
    const m = brandReminderMessage({ brand: "Café Luna", contactName: "Marta Ruiz", dueCents: 25000, expectedPayDate: "2026-12-01",
      deliverables: [{ kind: "reel" }, { kind: "story" }, { kind: "story" }], invoiced: true });
    expect(m).toContain("¡Hola, Marta!");
    expect(m).toContain("(el reel y 2 stories) con Café Luna");
    expect(m).toContain("Os envié la factura");
    expect(m).toMatch(/250,00\s€/);
    expect(m).toContain("01/12/2026");
    expect(m).not.toContain("Datos de pago");
    expect(brandReminderMessage({ brand: "X", dueCents: 100, paymentNote: "ES00 1234" })).toContain("Datos de pago: ES00 1234");
    expect(brandReminderSubject(" Café Luna ")).toBe("Pago pendiente · colaboración con Café Luna");
  });
});
