import { describe, expect, it } from "vitest";
import { campaignDays, emailAllowance, emailLimits, marketingPerDay, retryDelayMinutes } from "./budget";
import { launchCampaigns } from "./campaigns";
import { brevoProvider, classifyStatus, emailProviderFrom, emailProviderInfo, parseFrom, resendProvider } from "./providers";
import { escapeHtml, renderEmail, TEMPLATE_CATEGORY, TEMPLATE_IDS } from "./templates";
import { maskEmail, unsubscribeOneClickUrl, unsubscribePageUrl, unsubscribeSecret, unsubscribeToken, verifyUnsubscribeToken } from "./unsubscribe";

const NOW = new Date("2027-01-07T18:00:00Z");
const LAUNCH = "2027-01-10T18:00:00.000Z"; // domingo 10/01/2027 a las 19:00 en Madrid
const ctx = (unsub: string | null = "https://bi.es/baja?t=x") => ({ origin: "https://bi.es", now: NOW, unsubscribeUrl: unsub });

describe("enlace de baja firmado", () => {
  it("firma y comprueba; cualquier cambio lo invalida", () => {
    const t = unsubscribeToken(" Ana@Example.com ", "secreto");
    expect(verifyUnsubscribeToken(t, "secreto")).toBe("ana@example.com");
    expect(verifyUnsubscribeToken(t, "otro")).toBeNull();
    const [b64, sig] = t.split(".");
    const other = Buffer.from("bea@example.com").toString("base64url");
    expect(verifyUnsubscribeToken(`${other}.${sig}`, "secreto")).toBeNull();
    expect(verifyUnsubscribeToken(`${b64}.${sig.slice(0, -1)}A`, "secreto")).toBeNull();
    expect(verifyUnsubscribeToken("", "secreto")).toBeNull();
    expect(verifyUnsubscribeToken("basura", "secreto")).toBeNull();
    expect(verifyUnsubscribeToken(t, "")).toBeNull();
  });
  it("enlaces, secreto y correo enmascarado", () => {
    expect(unsubscribePageUrl("https://bi.es/", "a.b")).toBe("https://bi.es/baja?t=a.b");
    expect(unsubscribeOneClickUrl("https://bi.es", "a.b")).toBe("https://bi.es/api/email/baja?t=a.b");
    expect(unsubscribeSecret({ EMAIL_UNSUB_SECRET: "u", CRON_SECRET: "c" })).toBe("u");
    expect(unsubscribeSecret({ CRON_SECRET: "c" })).toBe("c");
    expect(unsubscribeSecret({})).toBeNull();
    expect(maskEmail("ana.perez@gmail.com")).toBe("an***@gm***.com");
    expect(maskEmail("a@x.es")).toBe("a***@x***.es");
  });
});

describe("plantillas", () => {
  it("todas se pintan con marca, texto y HTML de tablas; las de marketing llevan baja y las transaccionales no", () => {
    const params = { code: "abcd1234", rank: 12, total: 340, invites: 2, launchAt: LAUNCH, name: "Ane", planName: "Max", amountCents: 123450, commissionCents: 209, availableAt: "2027-02-10T10:00:00Z", trialEnd: "2027-01-09T10:00:00Z" };
    for (const id of TEMPLATE_IDS) {
      const m = renderEmail(id, params, ctx());
      expect(m, id).not.toBeNull();
      expect(m!.html).toContain("biburu");
      expect(m!.html).toContain("#1951FC");
      expect(m!.html).toContain('role="presentation"');
      expect(m!.html).not.toMatch(/<img/);
      expect(m!.text).toContain(m!.subject.split(":")[0].slice(0, 10) ? "biburu" : "");
      expect(m!.category).toBe(TEMPLATE_CATEGORY[id]);
      if (m!.category === "marketing") { expect(m!.html).toContain("Darte de baja"); expect(m!.text).toContain("https://bi.es/baja?t=x"); }
      else { expect(m!.html).not.toContain("Darte de baja"); expect(m!.text).not.toContain("/baja"); }
    }
  });
  it("euros con miles, fechas dd/mm/aaaa y puesto", () => {
    expect(renderEmail("trial-ending", { planName: "Max", amountCents: 123450, trialEnd: "2027-01-09T10:00:00Z" }, ctx())!.text).toMatch(/El 09\/01\/2027 se te cobrará 1\.234,50\s€/);
    const w = renderEmail("waitlist-welcome", { code: "abcd1234", rank: 1200, total: 3400, launchAt: LAUNCH }, ctx())!;
    expect(w.text).toContain("Eres el nº 1.200 de 3.400");
    expect(w.text).toContain("10/01/2027 a las 19:00");
    expect(w.text).toContain("https://bi.es/lista?ref=abcd1234");
  });
  it("cuenta atrás: días que quedan al enviarse; caduca al llegar el lanzamiento", () => {
    expect(renderEmail("launch-countdown", { launchAt: LAUNCH, rank: 5 }, ctx())!.subject).toBe("Quedan 3 días: biburu abre el 10/01/2027");
    expect(renderEmail("launch-countdown", { launchAt: LAUNCH }, { ...ctx(), now: new Date("2027-01-10T08:00:00Z") })!.subject).toBe("Hoy abrimos: biburu abre el 10/01/2027");
    expect(renderEmail("launch-countdown", { launchAt: LAUNCH }, { ...ctx(), now: new Date("2027-01-09T22:30:00Z") })!.subject).toBe("Mañana abrimos: biburu abre el 10/01/2027"); // 23:30 del 09/01 en Madrid
    expect(renderEmail("launch-countdown", { launchAt: LAUNCH }, { ...ctx(), now: new Date("2027-01-09T12:00:00Z") })!.subject).toBe("Mañana abrimos: biburu abre el 10/01/2027");
    expect(renderEmail("launch-countdown", { launchAt: LAUNCH }, { ...ctx(), now: new Date("2027-01-07T16:00:00Z") })!.subject).toBe("Quedan 3 días: biburu abre el 10/01/2027");
    expect(renderEmail("launch-countdown", { launchAt: LAUNCH }, { ...ctx(), now: new Date("2027-01-10T18:00:01Z") })).toBeNull();
  });
  it("lanzamiento: los 100 primeros con sus 72 h de precio fundador", () => {
    const top = renderEmail("launch-day", { launchAt: LAUNCH, rank: 7 }, ctx())!;
    expect(top.subject).toContain("precio fundador");
    expect(top.text).toContain("hasta el 13/01/2027 a las 19:00");
    const rest = renderEmail("launch-day", { launchAt: LAUNCH, rank: 300 }, ctx())!;
    expect(rest.subject).toBe("biburu ya está aquí");
    expect(rest.text).toContain("/login?modo=crear");
  });
  it("escapa lo que viene de fuera y no pinta enlaces raros", () => {
    const m = renderEmail("account-welcome", { name: '<script>alert("x")</script>' }, ctx())!;
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(escapeHtml(`"'&`)).toBe("&quot;&#39;&amp;");
    expect(renderEmail("account-welcome", {}, { ...ctx(), origin: "javascript:" })!.html).not.toContain('href="javascript:/"');
    expect(renderEmail("affiliate-earned", {}, ctx())).toBeNull();
  });
});

describe("tope del proveedor y tandas", () => {
  const l = emailLimits({});
  it("por defecto el plan gratis de Resend (100/día, 3.000/mes) con 10 para transaccionales", () => {
    expect(l).toEqual({ daily: 100, monthly: 3000, reserve: 10 });
    expect(emailLimits({ EMAIL_DAILY_LIMIT: "300", EMAIL_TRANSACTIONAL_RESERVE: "999" })).toEqual({ daily: 300, monthly: 3000, reserve: 300 });
    expect(emailLimits({ EMAIL_DAILY_LIMIT: "nada" }).daily).toBe(100);
  });
  it("marketing respeta la reserva; transaccionales llegan hasta el tope", () => {
    expect(emailAllowance(l, { today: 0, month: 0 }, 10)).toEqual({ total: 10, marketing: 10 });
    expect(emailAllowance(l, { today: 85, month: 85 }, 10)).toEqual({ total: 10, marketing: 5 });
    expect(emailAllowance(l, { today: 95, month: 95 }, 10)).toEqual({ total: 5, marketing: 0 });
    expect(emailAllowance(l, { today: 100, month: 100 }, 10)).toEqual({ total: 0, marketing: 0 });
    expect(emailAllowance(l, { today: 0, month: 2995 }, 10)).toEqual({ total: 5, marketing: 0 });
  });
  it("una campaña se reparte en días", () => {
    expect(marketingPerDay(l)).toBe(90);
    expect(campaignDays(0, l)).toBe(1);
    expect(campaignDays(90, l)).toBe(1);
    expect(campaignDays(91, l)).toBe(2);
    expect(campaignDays(400, l)).toBe(5);
  });
  it("reintentos cada vez más espaciados", () => {
    expect([1, 2, 3, 4, 5, 6].map(retryDelayMinutes)).toEqual([5, 15, 45, 135, 360, 360]);
  });
});

describe("campañas de lanzamiento", () => {
  const l = emailLimits({});
  const base = { mode: "prelaunch" as const, phase: "prelaunch" as const, launchAt: LAUNCH, recipients: 50, limits: l };
  const at = (iso: string) => new Date(iso);
  it("cuenta atrás desde 3 días antes (antes si la lista no cabe en un día) y hasta la hora", () => {
    expect(launchCampaigns({ ...base, now: at("2027-01-07T17:59:00Z") })).toEqual([]);
    expect(launchCampaigns({ ...base, now: at("2027-01-07T18:00:00Z") }).map((c) => c.key)).toEqual(["launch-3d:2027-01-10T18:00"]);
    expect(launchCampaigns({ ...base, recipients: 200, now: at("2027-01-05T18:00:00Z") }).map((c) => c.template)).toEqual(["launch-countdown"]);
    expect(launchCampaigns({ ...base, recipients: 200, now: at("2027-01-05T17:59:00Z") })).toEqual([]);
    expect(launchCampaigns({ ...base, now: at("2027-01-10T18:00:00Z") })).toEqual([]); // sin clave de Stripe no hay «ya está aquí»
  });
  it("«ya está aquí» solo lanzado de verdad y durante 7 días; nada sin fecha, sin lista o en «Todo incluido»", () => {
    const live = { ...base, phase: "live" as const, mode: "live" as const };
    const c = launchCampaigns({ ...live, now: at("2027-01-10T18:00:00Z") });
    expect(c).toEqual([{ key: "launch:2027-01-10T18:00", kind: "launch", template: "launch-day", params: { launchAt: LAUNCH }, priorityBase: 0 }]);
    expect(launchCampaigns({ ...live, now: at("2027-01-17T18:00:00Z") })).toEqual([]);
    expect(launchCampaigns({ ...live, launchAt: null, now: NOW })).toEqual([]);
    expect(launchCampaigns({ ...live, recipients: 0, now: at("2027-01-10T19:00:00Z") })).toEqual([]);
    expect(launchCampaigns({ ...base, mode: "off", now: NOW })).toEqual([]);
  });
});

describe("proveedores (REST, sin SDK)", () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fake = (status: number, body: unknown) => (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch;
  const msg = { from: "biburu <hola@bi.es>", to: "ana@x.com", subject: "Hola", html: "<p>h</p>", text: "h", idempotencyKey: "k1", headers: { "List-Unsubscribe": "<https://bi.es/u>" } };
  it("sin clave o sin remitente no hay proveedor; el panel nunca ve la clave", () => {
    expect(emailProviderFrom({ RESEND_API_KEY: "re_1" })).toBeNull();
    expect(emailProviderFrom({ EMAIL_FROM: "hola@bi.es" })).toBeNull();
    expect(emailProviderFrom({ EMAIL_FROM: "hola@bi.es", RESEND_API_KEY: "re_1" })!.name).toBe("resend");
    expect(emailProviderFrom({ EMAIL_FROM: "hola@bi.es", EMAIL_PROVIDER: "brevo", BREVO_API_KEY: "b" })!.name).toBe("brevo");
    const info = emailProviderInfo({ EMAIL_FROM: "hola@bi.es", RESEND_API_KEY: "re_secreta" });
    expect(info).toEqual({ configured: true, name: "Resend", from: "hola@bi.es", test: false });
    expect(JSON.stringify(info)).not.toContain("re_secreta");
  });
  it("Resend: POST /emails con clave, idempotencia y cabecera de baja; el proveedor falso solo fuera de Vercel", async () => {
    calls.length = 0;
    const r = await resendProvider("re_1", msg.from, null, { EMAIL_TEST_BASE: "http://localhost:9900" }, fake(200, { id: "em_1" })).send(msg);
    expect(r).toEqual({ ok: true, id: "em_1" });
    expect(calls[0].url).toBe("http://localhost:9900/emails");
    const h = calls[0].init.headers as Record<string, string>;
    expect(h.Authorization).toBe("Bearer re_1");
    expect(h["Idempotency-Key"]).toBe("k1");
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ to: ["ana@x.com"], headers: { "List-Unsubscribe": "<https://bi.es/u>" } });
    await resendProvider("re_1", msg.from, null, { EMAIL_TEST_BASE: "http://localhost:9900", VERCEL: "1" }, fake(200, {})).send(msg);
    expect(calls[1].url).toBe("https://api.resend.com/emails");
  });
  it("errores: 429/5xx/red se reintentan; 4xx no", async () => {
    expect(classifyStatus(202)).toBe("ok");
    expect(classifyStatus(429)).toBe("transient");
    expect(classifyStatus(503)).toBe("transient");
    expect(classifyStatus(422)).toBe("permanent");
    expect(await resendProvider("k", "a@b.es", null, {}, fake(422, { message: "invalid to" })).send(msg)).toEqual({ ok: false, permanent: true, error: "422 invalid to" });
    const broken = (async () => { throw new Error("ECONNRESET"); }) as unknown as typeof fetch;
    expect(await resendProvider("k", "a@b.es", null, {}, broken).send(msg)).toMatchObject({ ok: false, permanent: false });
  });
  it("Brevo: remitente separado en nombre y correo", async () => {
    calls.length = 0;
    expect(parseFrom("biburu <hola@bi.es>")).toEqual({ name: "biburu", email: "hola@bi.es" });
    expect(parseFrom("hola@bi.es")).toEqual({ name: null, email: "hola@bi.es" });
    await brevoProvider("b", msg.from, null, {}, fake(201, { messageId: "m" })).send(msg);
    expect(calls[0].url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ sender: { name: "biburu", email: "hola@bi.es" }, to: [{ email: "ana@x.com" }] });
  });
});
