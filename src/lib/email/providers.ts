/**
 * Proveedores de correo por REST, sin SDK. Resend por defecto (`RESEND_API_KEY`); Brevo si `EMAIL_PROVIDER=brevo`
 * (`BREVO_API_KEY`). Mismo contrato para los dos: así se cambia de proveedor con una variable.
 * `EMAIL_TEST_BASE` (solo pruebas locales, ignorada en Vercel, como `SOCIAL_API_TEST_BASE`) manda las llamadas a un
 * proveedor falso (scripts/e2e/fake-email.mjs).
 * Sin clave o sin remitente (`EMAIL_FROM`): no hay proveedor y no se envía nada (la app sigue igual).
 */
export type OutgoingEmail = {
  from: string; to: string; replyTo?: string | null;
  subject: string; html: string; text: string;
  headers?: Record<string, string>;
  /** Clave de idempotencia del proveedor (la `dedupe_key` del registro): un reintento no duplica el correo. */
  idempotencyKey?: string;
};
/** `permanent`: no tiene arreglo reintentando (4xx salvo 408/409/429); si no, se reintenta más tarde. */
export type SendResult = { ok: true; id: string | null } | { ok: false; permanent: boolean; error: string };

export type EmailProvider = { name: "resend" | "brevo"; from: string; replyTo: string | null; send: (m: OutgoingEmail) => Promise<SendResult> };

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export function testBase(env: Env): string | null {
  const b = env.EMAIL_TEST_BASE?.trim();
  return b && !env.VERCEL ? b.replace(/\/+$/, "") : null;
}

/** Clasifica una respuesta HTTP del proveedor. */
export function classifyStatus(status: number): "ok" | "transient" | "permanent" {
  if (status >= 200 && status < 300) return "ok";
  if (status === 408 || status === 409 || status === 429 || status >= 500) return "transient";
  return "permanent";
}

async function post(f: Fetch, url: string, headers: Record<string, string>, body: unknown): Promise<SendResult & { raw?: unknown }> {
  let res: Response;
  try {
    res = await f(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    return { ok: false, permanent: false, error: `red: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300) };
  }
  const json = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string; message?: string; name?: string; code?: string };
  const kind = classifyStatus(res.status);
  if (kind === "ok") return { ok: true, id: json.id ?? json.messageId ?? null };
  return { ok: false, permanent: kind === "permanent", error: `${res.status} ${json.message ?? json.name ?? json.code ?? ""}`.trim().slice(0, 300) };
}

/** Resend: POST /emails (https://resend.com/docs/api-reference/emails/send-email). */
export function resendProvider(key: string, from: string, replyTo: string | null, env: Env, f: Fetch = fetch): EmailProvider {
  const base = testBase(env) ?? "https://api.resend.com";
  return {
    name: "resend", from, replyTo,
    send: (m) => post(f, `${base}/emails`, { Authorization: `Bearer ${key}`, ...(m.idempotencyKey ? { "Idempotency-Key": m.idempotencyKey.slice(0, 256) } : {}) }, {
      from: m.from, to: [m.to], subject: m.subject, html: m.html, text: m.text,
      ...(m.replyTo ? { reply_to: m.replyTo } : {}),
      ...(m.headers && Object.keys(m.headers).length ? { headers: m.headers } : {}),
    }),
  };
}

/** «biburu <hola@x.es>» → { name, email }. */
export function parseFrom(from: string): { name: string | null; email: string } {
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || null, email: m[2].trim() } : { name: null, email: from.trim() };
}

/** Brevo: POST /v3/smtp/email (https://developers.brevo.com/reference/sendtransacemail). */
export function brevoProvider(key: string, from: string, replyTo: string | null, env: Env, f: Fetch = fetch): EmailProvider {
  const base = testBase(env) ?? "https://api.brevo.com";
  return {
    name: "brevo", from, replyTo,
    send: (m) => {
      const s = parseFrom(m.from);
      return post(f, `${base}/v3/smtp/email`, { "api-key": key, ...(m.idempotencyKey ? { "X-Mailin-Idempotency-Key": m.idempotencyKey.slice(0, 256) } : {}) }, {
        sender: { email: s.email, ...(s.name ? { name: s.name } : {}) }, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text,
        ...(m.replyTo ? { replyTo: { email: parseFrom(m.replyTo).email } } : {}),
        ...(m.headers && Object.keys(m.headers).length ? { headers: m.headers } : {}),
      });
    },
  };
}

/** Proveedor según el entorno, o null si falta la clave o el remitente. */
export function emailProviderFrom(env: Env, f: Fetch = fetch): EmailProvider | null {
  const from = env.EMAIL_FROM?.trim();
  if (!from) return null;
  const replyTo = env.EMAIL_REPLY_TO?.trim() || null;
  const which = (env.EMAIL_PROVIDER ?? "resend").trim().toLowerCase();
  if (which === "brevo") {
    const key = env.BREVO_API_KEY?.trim();
    return key ? brevoProvider(key, from, replyTo, env, f) : null;
  }
  const key = env.RESEND_API_KEY?.trim();
  return key ? resendProvider(key, from, replyTo, env, f) : null;
}

/** Para el panel: proveedor configurado (sin enseñar claves). */
export function emailProviderInfo(env: Env): { configured: boolean; name: string; from: string | null; test: boolean } {
  const which = (env.EMAIL_PROVIDER ?? "resend").trim().toLowerCase() === "brevo" ? "Brevo" : "Resend";
  const p = emailProviderFrom(env, (() => { throw new Error("no"); }) as unknown as Fetch);
  return { configured: !!p, name: which, from: env.EMAIL_FROM?.trim() || null, test: !!testBase(env) };
}
