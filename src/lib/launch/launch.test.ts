import { describe, expect, it } from "vitest";
import {
  canChargeIn, countdown, countdownShort, founderAllowed, inviteUrl, launchDay, launchLine, launchMoment, launchPushDue, launchPushKey, launchStatic,
  normalizeWaitCode, plansEnforcedIn, positionLine, publicSignups, rankWaitlist, resolvePhase, WAITLIST_JUMP,
} from "./phase";
import { csvCell, launchChecklist, waitlistCsv, waitlistSummary } from "./stats";

const NOW = new Date("2026-12-17T10:00:00Z");
const FUTURE = "2027-01-15T11:00:00Z"; // 12:00 en Madrid
const PAST = "2026-12-10T11:00:00Z";

describe("fase de la facturación", () => {
  it("off manda siempre: todo incluido", () => {
    expect(resolvePhase({ mode: "off", launchAt: PAST, stripeKey: true, now: NOW })).toBe("off");
  });
  it("prelanzamiento por defecto, aunque haya clave, hasta que llega la fecha", () => {
    expect(resolvePhase({ mode: "prelaunch", launchAt: null, stripeKey: false, now: NOW })).toBe("prelaunch");
    expect(resolvePhase({ mode: "prelaunch", launchAt: FUTURE, stripeKey: true, now: NOW })).toBe("prelaunch");
    expect(resolvePhase({ mode: "prelaunch", launchAt: null, stripeKey: true, now: NOW })).toBe("prelaunch");
  });
  it("pasa sola a lanzado con clave y fecha pasada; sin clave nunca se cobra", () => {
    expect(resolvePhase({ mode: "prelaunch", launchAt: PAST, stripeKey: true, now: NOW })).toBe("live");
    expect(resolvePhase({ mode: "prelaunch", launchAt: PAST, stripeKey: false, now: NOW })).toBe("prelaunch");
  });
  it("«Lanzar ahora» (live) cobra en cuanto hay clave, sin mirar la fecha", () => {
    expect(resolvePhase({ mode: "live", launchAt: FUTURE, stripeKey: true, now: NOW })).toBe("live");
    expect(resolvePhase({ mode: "live", launchAt: null, stripeKey: false, now: NOW })).toBe("prelaunch");
  });
  it("planes aplicados vs se puede cobrar", () => {
    expect([plansEnforcedIn("off"), plansEnforcedIn("prelaunch"), plansEnforcedIn("live")]).toEqual([false, true, true]);
    expect([canChargeIn("off"), canChargeIn("prelaunch"), canChargeIn("live")]).toEqual([false, false, true]);
  });
});

describe("cuenta atrás", () => {
  it("fecha en Madrid, dd/mm/aaaa", () => {
    expect(launchDay(FUTURE)).toBe("15/01/2027");
    expect(launchMoment(FUTURE)).toBe("15/01/2027 a las 12:00");
    expect(launchDay(null)).toBeNull();
    expect(launchStatic(FUTURE)).toBe("Lanzamos el 15/01/2027");
    expect(launchStatic(null)).toBe("Lanzamos muy pronto");
  });
  it("días y horas; minutos al final; sin fecha «muy pronto»", () => {
    const c = countdown("2026-12-20T14:30:00Z", NOW)!;
    expect(c).toMatchObject({ days: 3, hours: 4, minutes: 30, done: false });
    expect(countdownShort(c)).toBe("3 d 4 h");
    expect(launchLine("2026-12-17T14:12:00Z", NOW)).toBe("Lanzamos en 4 h 12 min");
    expect(launchLine("2026-12-17T10:00:30Z", NOW)).toBe("Lanzamos en menos de 1 min");
    expect(launchLine(null, NOW)).toBe("Lanzamos muy pronto");
    expect(launchLine(PAST, NOW)).toBe("Lanzamos ya mismo");
  });
  it("nº de apuntadas en público solo si es real y ≥ 50", () => {
    expect(publicSignups(49)).toBeNull();
    expect(publicSignups(50)).toBe(50);
    expect(publicSignups(null)).toBeNull();
  });
});

describe("lista de espera", () => {
  const row = (id: string, minute: number, invites = 0) => ({ id, createdAt: `2026-12-17T10:${String(minute).padStart(2, "0")}:00Z`, invites });
  it("cada invitada adelanta WAITLIST_JUMP puestos; empate, quien llegó antes", () => {
    expect(WAITLIST_JUMP).toBe(5);
    const rows = Array.from({ length: 10 }, (_, i) => row(`u${i + 1}`, i + 1));
    const base = rankWaitlist(rows);
    expect(base.get("u10")).toBe(10);
    rows[9].invites = 1; // u10: 10 − 5 = 5 → empata con u5 y va delante (ha invitado) → sube justo 5 puestos
    expect(rankWaitlist(rows).get("u10")).toBe(5);
    expect(rankWaitlist(rows).get("u5")).toBe(6);
    rows[9].invites = 2; // 10 − 10 = 0 → primero
    expect(rankWaitlist(rows).get("u10")).toBe(1);
    expect(rankWaitlist(rows).get("u1")).toBe(2);
  });
  it("prioridad fundador: 72 h solo para los 100 primeros; después, para cualquiera", () => {
    const launchAt = "2027-01-15T11:00:00Z";
    expect(founderAllowed({ launchAt, now: new Date("2027-01-16T11:00:00Z"), priority: true })).toBe(true);
    expect(founderAllowed({ launchAt, now: new Date("2027-01-16T11:00:00Z"), priority: false })).toBe(false);
    expect(founderAllowed({ launchAt, now: new Date("2027-01-18T11:00:00Z"), priority: false })).toBe(true);
  });
  it("códigos, enlaces y textos", () => {
    expect(normalizeWaitCode(" AB12cd34 ")).toBe("ab12cd34");
    expect(normalizeWaitCode("ab")).toBeNull();
    expect(normalizeWaitCode("ab12-cd34")).toBeNull();
    expect(inviteUrl("https://biburu.app/", "ab12cd34")).toBe("https://biburu.app/lista?ref=ab12cd34");
    expect(positionLine(1234, 5000)).toBe("Eres el nº 1234 de 5000".replace("1234", (1234).toLocaleString("es-ES")).replace("5000", (5000).toLocaleString("es-ES")));
  });
  it("aviso del lanzamiento: 72 h desde la fecha y clave estable", () => {
    expect(launchPushDue(PAST, NOW)).toBe(false); // hace 7 días
    expect(launchPushDue("2026-12-16T10:00:00Z", NOW)).toBe(true);
    expect(launchPushDue(FUTURE, NOW)).toBe(false);
    expect(launchPushKey("2027-01-15T11:00:00.000Z")).toBe("launch:2027-01-15T11:00");
  });
});

describe("panel /lanzamiento", () => {
  it("resumen por día y por origen", () => {
    const s = waitlistSummary([
      { day: "2026-12-16", source: "tiktok", people: 3 }, { day: "2026-12-17", source: "tiktok", people: 2 }, { day: "2026-12-17", source: "directo", people: 1 },
    ]);
    expect(s.total).toBe(6);
    expect(s.byDay).toEqual([{ day: "2026-12-17", people: 3 }, { day: "2026-12-16", people: 3 }]);
    expect(s.bySource[0]).toEqual({ source: "tiktok", people: 5 });
  });
  it("CSV con «;», BOM, fechas de Madrid y sin fórmulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell('a;"b"')).toBe('"a;""b"""');
    const csv = waitlistCsv([
      { rank: 2, email: "b@x.com", invites: 0, code: "bbbbbbbb", source: null, medium: null, campaign: null, hasAccount: false, createdAt: "2026-12-17T10:05:00Z" },
      { rank: 1, email: "a@x.com", invites: 1, code: "aaaaaaaa", source: "tiktok", medium: "bio", campaign: null, hasAccount: true, createdAt: "2026-12-16T23:30:00Z" },
    ]);
    expect(csv.startsWith("﻿Puesto;Correo")).toBe(true);
    const lines = csv.trim().split("\r\n");
    expect(lines[1]).toBe("1;a@x.com;1;aaaaaaaa;tiktok;bio;;Sí;17/12/2026 00:30");
    expect(lines[2]).toBe("2;b@x.com;0;bbbbbbbb;directo;;;No;17/12/2026 11:05");
  });
  it("«Antes de lanzar» mira solo si existen las variables", () => {
    const none = launchChecklist({});
    expect(none.every((c) => !c.ok)).toBe(true);
    const env = {
      STRIPE_SECRET_KEY: "sk_x", STRIPE_WEBHOOK_SECRET: "whsec_x", SUPABASE_SERVICE_ROLE_KEY: "k", GEMINI_API_KEY: "g",
      STRIPE_PRICE_BASICO_MONTH: "p", STRIPE_PRICE_BASICO_YEAR: "p", STRIPE_PRICE_PRO_MONTH: "p", STRIPE_PRICE_PRO_YEAR: "p", STRIPE_PRICE_MAX_MONTH: "p", STRIPE_PRICE_MAX_YEAR: "p",
      RESEND_API_KEY: "re_x", EMAIL_FROM: "biburu <hola@x.es>",
    };
    const all = launchChecklist(env);
    expect(all.filter((c) => !c.optional).every((c) => c.ok)).toBe(true);
    expect(JSON.stringify(all)).not.toContain("sk_x");
    expect(JSON.stringify(all)).not.toContain("re_x");
    expect(launchChecklist({ ...env, RESEND_API_KEY: "" }).find((c) => c.id === "email")!.ok).toBe(false);
    expect(launchChecklist({ ...env, STRIPE_PRICE_MAX_YEAR: " " }).find((c) => c.id === "prices")!.ok).toBe(false);
  });
});
