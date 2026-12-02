import { planSavingsPush } from "@/lib/notifications/planning";
import { describe, expect, it } from "vitest";
import { euros, GENERAL_JAR, isLastDayOfMonth, jarStats, monthsLeft, moveError, parseGoal, savingsTotals, statusAfter, suggestedSaving, widgetJar, type Jar } from "./calc";
const sp = (t: string | null) => t?.replace(/\u00a0/g, " ") ?? null;

describe("caja, ahorro y disponible", () => {
  it("caja = inicial + ingresos + me pago − gastos; disponible = caja − ahorro", () => {
    expect(savingsTotals({ opening: 50000, income: 10000, ownerPay: 30000, expense: 5000, saved: 12000 })).toEqual({ caja: 85000, saved: 12000, available: 73000 });
  });
  it("euros con punto de miles siempre", () => {
    expect(sp(euros(123450))).toBe("1.234,50 €");
    expect(sp(euros(30600))).toBe("306,00 €");
  });
});

describe("huchas", () => {
  const today = "2026-12-02";
  it("meses que quedan: finales de mes hasta la fecha", () => {
    expect(monthsLeft(today, "2027-02-28")).toBe(3); // dic, ene, feb
    expect(monthsLeft(today, "2027-02-15")).toBe(2); // dic, ene
    expect(monthsLeft(today, "2026-12-20")).toBe(1);
    expect(monthsLeft(today, "2026-11-30")).toBe(0);
  });
  it("progreso, lo que falta y cuánto apartar al mes", () => {
    const s = jarStats({ target_cents: 30600, target_date: "2027-02-28", status: "active" }, 12000, today);
    expect(s).toMatchObject({ remaining: 18600, pct: 39.2, monthsLeft: 3, perMonth: 6200, reached: false, late: false });
    expect(jarStats({ target_cents: 25000, target_date: null, status: "paused" }, 0, today)).toMatchObject({ remaining: 25000, perMonth: null, monthsLeft: null });
    expect(jarStats({ target_cents: 10000, target_date: "2026-11-01", status: "active" }, 2000, today).late).toBe(true);
    expect(jarStats({ target_cents: 10000, target_date: null, status: "active" }, 12000, today)).toMatchObject({ remaining: 0, pct: 100, reached: true });
  });
  it("hucha del widget: activa con la fecha más cercana", () => {
    const j = (id: string, status: Jar["status"], target_date: string | null): Jar => ({ id, name: id, emoji: null, target_cents: 1, target_date, status });
    expect(widgetJar([j("a", "active", null), j("b", "active", "2027-05-01"), j("c", "paused", "2026-12-24"), j("d", "active", "2027-02-28")])?.id).toBe("d");
    expect(widgetJar([j("c", "paused", "2026-12-24")])).toBeNull();
  });
  it("apartar y sacar: límites", () => {
    expect(sp(moveError("apartar", 5000, { available: 4000, balance: 0, status: "active" }))).toBe("Solo tienes 40,00 € disponibles para apartar.");
    expect(sp(moveError("sacar", 5000, { available: 0, balance: 1000, status: "active" }))).toBe("En esta hucha solo hay 10,00 €.");
    expect(moveError("apartar", 1000, { available: 4000, balance: 0, status: "paused" })).toBeNull();
    expect(moveError("apartar", 0, { available: 4000, balance: 0, status: "active" })).toMatch(/mayor que 0/);
  });
  it("estado: conseguida al llegar; vuelve a activa si se saca", () => {
    expect(statusAfter("active", 30600, 30600)).toBe("achieved");
    expect(statusAfter("achieved", 20000, 30600)).toBe("active");
    expect(statusAfter("paused", 40000, 30600)).toBe("paused");
  });
  it("aviso mensual: mitad del beneficio y último día del mes", () => {
    expect(suggestedSaving(123401)).toBe(61701);
    expect(suggestedSaving(-500)).toBe(0);
    expect(isLastDayOfMonth("2026-12-31")).toBe(true);
    expect(isLastDayOfMonth("2027-02-28")).toBe(true);
    expect(isLastDayOfMonth("2026-12-30")).toBe(false);
  });
});

describe("aviso de fin de mes", () => {
  const base = { enabled: true, hasJars: true, suggested: 12300, text: "123,00 € (la mitad de 246,00 €)" };
  it("solo el último día del mes desde las 19:30", () => {
    expect(planSavingsPush({ date: "2026-11-30", time: "19:30" }, base)?.key).toBe("savings:2026-11");
    expect(planSavingsPush({ date: "2026-11-30", time: "19:29" }, base)).toBeNull();
    expect(planSavingsPush({ date: "2026-11-29", time: "20:00" }, base)).toBeNull();
    expect(planSavingsPush({ date: "2027-02-28", time: "21:59" }, base)?.url).toBe("/ahorro?apartar=12300");
    expect(planSavingsPush({ date: "2026-12-31", time: "22:00" }, base)).toBeNull();
  });
  it("sin huchas, apagado o sin beneficio", () => {
    expect(planSavingsPush({ date: "2026-11-30", time: "20:00" }, { ...base, hasJars: false })).toBeNull();
    expect(planSavingsPush({ date: "2026-11-30", time: "20:00" }, { ...base, enabled: false })).toBeNull();
    const p = planSavingsPush({ date: "2026-11-30", time: "20:00" }, { ...base, suggested: 0 });
    expect(p?.url).toBe("/ahorro");
    expect(p?.title).toBe("Aparta la mitad del beneficio del mes a tus huchas");
  });
});

describe("objetivo escrito a mano y huchas sin meta", () => {
  it("parseGoal saca el nombre y la meta", () => {
    expect(parseGoal("AirPods Max 306 €")).toEqual({ name: "AirPods Max", target: 30600 });
    expect(parseGoal("iPhone de trabajo: 1.250,50€")).toEqual({ name: "iPhone de trabajo", target: 125050 });
    expect(parseGoal("Viaje a Japón 2000 euros")).toEqual({ name: "Viaje a Japón", target: 200000 });
    expect(parseGoal("  AirPods  Max ")).toEqual({ name: "AirPods Max", target: null });
    expect(parseGoal("306")).toEqual({ name: "306", target: null });
  });
  it("sin meta: solo cuenta lo apartado, nunca se «consigue» y no sale en el widget", () => {
    expect(jarStats({ target_cents: null, target_date: null, status: "active" }, 5000, "2026-12-02")).toMatchObject({ balance: 5000, remaining: 0, pct: 0, reached: false, perMonth: null });
    expect(statusAfter("active", 999999, null)).toBe("active");
    const gen: Jar = { id: "g", name: GENERAL_JAR, emoji: null, target_cents: null, target_date: null, status: "active" };
    expect(widgetJar([gen])).toBeNull();
  });
});
