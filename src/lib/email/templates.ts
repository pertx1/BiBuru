/**
 * Plantillas de correo. Puro (con tests): HTML sencillo con tablas y estilos en línea (lo entienden Gmail, Outlook y Apple
 * Mail) + versión de texto. Marca «biburu» escrita (sin imágenes remotas), azul #1951FC, textos cortos.
 * Nada inventado: sin cifras de usuarios, testimonios ni logos. Todo lo que viene de fuera se escapa.
 *
 * `category`: los de marketing llevan pie con el enlace de baja (y la cabecera List-Unsubscribe la pone `send.ts`);
 * los transaccionales (dinero y cuenta) no llevan baja. Una plantilla puede devolver null = ya no toca (caducado).
 */
import { formatEUR } from "@/lib/money";
import { launchMoment, WAITLIST_FOUNDER_SEATS, FOUNDER_PRIORITY_HOURS } from "@/lib/launch/phase";
import { diffDays, formatDate, todayISO } from "@/lib/dates";
import { AFFILIATE_COMMISSION_MONTHS, AFFILIATE_HOLD_DAYS, FOUNDER } from "@/lib/billing/plans";

export const BRAND_BLUE = "#1951FC";
export const TAGLINE = "Gana dinero en redes, aunque empieces hoy";

export type EmailCategory = "marketing" | "transactional";
export type TemplateId =
  | "waitlist-welcome" | "waitlist-up" | "launch-countdown" | "launch-day" | "account-welcome"
  | "trial-ending" | "payment-failed" | "subscription-canceled"
  | "affiliate-referral" | "affiliate-earned" | "affiliate-available" | "affiliate-credit" | "affiliate-paid"
  | "test";

export const TEMPLATE_CATEGORY: Record<TemplateId, EmailCategory> = {
  "waitlist-welcome": "marketing",
  "waitlist-up": "marketing",
  "launch-countdown": "marketing",
  "launch-day": "marketing",
  "account-welcome": "marketing",
  "trial-ending": "transactional",
  "payment-failed": "transactional",
  "subscription-canceled": "transactional",
  "affiliate-referral": "transactional",
  "affiliate-earned": "transactional",
  "affiliate-available": "transactional",
  "affiliate-credit": "transactional",
  "affiliate-paid": "transactional",
  test: "transactional",
};
export const TEMPLATE_IDS = Object.keys(TEMPLATE_CATEGORY) as TemplateId[];
export const isTemplateId = (v: unknown): v is TemplateId => typeof v === "string" && v in TEMPLATE_CATEGORY;

export type RenderContext = { origin: string; now: Date; unsubscribeUrl: string | null };
export type RenderedEmail = { subject: string; preheader: string; html: string; text: string; category: EmailCategory };

// ------------------------------------------------------------------ piezas
export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const nf = (n: number) => n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);
const day = (iso: string | null) => (iso && Number.isFinite(new Date(iso).getTime()) ? formatDate(todayISO(new Date(iso), "Europe/Madrid")) : null);
const link = (origin: string, path: string) => `${origin.replace(/\/+$/, "")}${path}`;
const ok = (u: string) => /^https?:\/\//.test(u);

type Block = { kind: "p"; text: string } | { kind: "big"; text: string } | { kind: "note"; text: string } | { kind: "code"; text: string };
type Body = { subject: string; preheader: string; title: string; blocks: Block[]; cta?: { label: string; url: string } };

function layout(b: Body, ctx: RenderContext, category: EmailCategory): { html: string; text: string } {
  const e = escapeHtml;
  const blocks = b.blocks.map((x) => {
    if (x.kind === "big") return `<p style="margin:0 0 16px;font-size:28px;line-height:1.2;font-weight:700;color:#0b1b3f;">${e(x.text)}</p>`;
    if (x.kind === "note") return `<p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#5b6478;">${e(x.text)}</p>`;
    if (x.kind === "code") return `<p style="margin:0 0 16px;font-size:15px;line-height:1.4;word-break:break-all;"><a href="${e(x.text)}" style="color:${BRAND_BLUE};">${e(x.text)}</a></p>`;
    return `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#1d2433;">${e(x.text)}</p>`;
  }).join("\n");
  const cta = b.cta && ok(b.cta.url)
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;"><tr><td style="border-radius:999px;background:${BRAND_BLUE};">
<a href="${e(b.cta.url)}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${e(b.cta.label)}</a></td></tr></table>`
    : "";
  const unsub = category === "marketing" && ctx.unsubscribeUrl
    ? `<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#7a8296;">¿No quieres más correos como este? <a href="${e(ctx.unsubscribeUrl)}" style="color:#7a8296;text-decoration:underline;">Darte de baja</a>.</p>`
    : `<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#7a8296;">Te escribimos por un aviso de tu cuenta.</p>`;
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(b.subject)}</title></head>
<body style="margin:0;padding:0;background:#eef3ff;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${e(b.preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#eef3ff;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border-radius:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<tr><td style="padding:28px 28px 8px;"><a href="${e(link(ctx.origin, "/conoce"))}" style="font-size:24px;font-weight:800;letter-spacing:-0.5px;color:${BRAND_BLUE};text-decoration:none;">biburu</a></td></tr>
<tr><td style="padding:8px 28px 4px;"><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0b1b3f;">${e(b.title)}</h1>
${blocks}
${cta}</td></tr>
<tr><td style="padding:16px 28px 26px;border-top:1px solid #e3e8f4;">
<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#7a8296;">biburu · ${e(TAGLINE)}</p>
${unsub}</td></tr>
</table></td></tr></table></body></html>`;
  const textBlocks = b.blocks.map((x) => x.text);
  const text = [
    "biburu", "", b.title, "", ...textBlocks.flatMap((t) => [t, ""]),
    ...(b.cta && ok(b.cta.url) ? [`${b.cta.label}: ${b.cta.url}`, ""] : []),
    "—", `biburu · ${TAGLINE}`,
    category === "marketing" && ctx.unsubscribeUrl ? `Darte de baja: ${ctx.unsubscribeUrl}` : "Te escribimos por un aviso de tu cuenta.",
  ].join("\n");
  return { html, text };
}

// ------------------------------------------------------------------ cada correo
type P = Record<string, unknown>;

function body(id: TemplateId, p: P, ctx: RenderContext): Body | null {
  const o = ctx.origin;
  const invite = str(p.code, 12) ? link(o, `/lista?ref=${encodeURIComponent(str(p.code, 12))}`) : null;
  const rank = num(p.rank);
  const launchAt = str(p.launchAt, 40) || null;
  switch (id) {
    case "waitlist-welcome": {
      const total = num(p.total);
      return {
        subject: "Estás dentro de la lista de biburu",
        preheader: rank ? `Eres el nº ${nf(rank)}. Invita y sube puestos.` : "Te avisamos en cuanto abramos.",
        title: "¡Ya estás en la lista!",
        blocks: [
          ...(rank ? [{ kind: "big" as const, text: total ? `Eres el nº ${nf(rank)} de ${nf(total)}` : `Eres el nº ${nf(rank)}` }] : []),
          { kind: "p", text: launchMoment(launchAt) ? `Lanzamos el ${launchMoment(launchAt)} (hora de Madrid). Te escribimos antes.` : "Te escribimos en cuanto abramos." },
          { kind: "p", text: `Los ${WAITLIST_FOUNDER_SEATS} primeros de la lista tienen ${FOUNDER_PRIORITY_HOURS} h de prioridad para el precio fundador (−${FOUNDER.percentOff}\u00a0% el primer año).` },
          ...(invite ? [
            { kind: "p" as const, text: "Cada persona que se apunte con tu enlace te adelanta 5 puestos:" },
            { kind: "code" as const, text: invite },
          ] : []),
        ],
        cta: invite ? { label: "Ver mi puesto", url: invite } : undefined,
      };
    }
    case "waitlist-up": {
      if (!rank) return null;
      const invites = num(p.invites);
      return {
        subject: `Has subido al nº ${nf(rank)} de la lista`,
        preheader: "Alguien se ha apuntado con tu enlace.",
        title: "Has subido puestos",
        blocks: [
          { kind: "big", text: `Ahora eres el nº ${nf(rank)}` },
          { kind: "p", text: invites ? `Ya se han apuntado ${nf(invites)} ${invites === 1 ? "persona" : "personas"} con tu enlace. Cada una te adelanta 5 puestos.` : "Alguien se ha apuntado con tu enlace y te adelanta 5 puestos." },
          ...(rank > WAITLIST_FOUNDER_SEATS ? [{ kind: "p" as const, text: `Los ${WAITLIST_FOUNDER_SEATS} primeros tienen prioridad para el precio fundador. Sigue compartiendo:` }] : [{ kind: "p" as const, text: `Estás entre los ${WAITLIST_FOUNDER_SEATS} primeros: tienes prioridad para el precio fundador.` }]),
          ...(invite ? [{ kind: "code" as const, text: invite }] : []),
        ],
      };
    }
    case "launch-countdown": {
      if (!launchAt) return null;
      const ms = new Date(launchAt).getTime() - ctx.now.getTime();
      if (!Number.isFinite(ms) || ms <= 0) return null; // ya lanzado: este correo caducó
      // Días de calendario en Madrid (el 07/01 por la tarde para el 10/01 = «Quedan 3 días», no 4).
      const days = diffDays(todayISO(ctx.now), todayISO(new Date(launchAt)));
      const when = days <= 0 ? "Hoy abrimos" : days === 1 ? "Mañana abrimos" : `Quedan ${days} días`;
      return {
        subject: `${when}: biburu abre el ${day(launchAt)}`,
        preheader: `Abrimos el ${launchMoment(launchAt)}.`,
        title: when,
        blocks: [
          { kind: "p", text: `biburu abre el ${launchMoment(launchAt)} (hora de Madrid). Tus pedidos, tu contenido y tu dinero en un sitio.` },
          rank && rank <= WAITLIST_FOUNDER_SEATS
            ? { kind: "p", text: `Eres el nº ${nf(rank)}: al abrir tendrás ${FOUNDER_PRIORITY_HOURS} h de prioridad para el precio fundador (−${FOUNDER.percentOff}\u00a0% el primer año, pago anual).` }
            : { kind: "p", text: `Al abrir, los ${WAITLIST_FOUNDER_SEATS} primeros de la lista tienen ${FOUNDER_PRIORITY_HOURS} h de prioridad para el precio fundador; después, para quien llegue mientras queden plazas.` },
          ...(invite && (!rank || rank > WAITLIST_FOUNDER_SEATS) ? [{ kind: "p" as const, text: "Aún puedes subir puestos con tu enlace:" }, { kind: "code" as const, text: invite }] : []),
        ],
        cta: { label: "Ver los planes", url: link(o, "/precios") },
      };
    }
    case "launch-day": {
      const founder = !!rank && rank <= WAITLIST_FOUNDER_SEATS;
      const until = launchAt ? new Date(new Date(launchAt).getTime() + FOUNDER_PRIORITY_HOURS * 3_600_000).toISOString() : null;
      return {
        subject: founder ? "biburu ya está aquí: tu precio fundador te espera" : "biburu ya está aquí",
        preheader: founder ? `Tienes ${FOUNDER_PRIORITY_HOURS} h de prioridad para el −${FOUNDER.percentOff}\u00a0%.` : "Ya puedes crear tu cuenta y elegir plan.",
        title: "¡Ya hemos abierto!",
        blocks: [
          { kind: "p", text: "Ya puedes crear tu cuenta y elegir plan. Gratis para empezar; los planes de pago se prueban con 15 días gratis." },
          founder
            ? { kind: "p", text: `Eres el nº ${nf(rank!)} de la lista: hasta el ${launchMoment(until) ?? "fin de las 72 h"} el precio fundador (−${FOUNDER.percentOff}\u00a0% el primer año, pago anual) es solo para los ${WAITLIST_FOUNDER_SEATS} primeros. Entra con este mismo correo.` }
            : { kind: "p", text: `El precio fundador (−${FOUNDER.percentOff}\u00a0% el primer año, pago anual) es para los ${WAITLIST_FOUNDER_SEATS} primeros de la lista hasta el ${launchMoment(until) ?? "fin de las 72 h"}; después, para quien llegue mientras queden plazas.` },
        ],
        cta: { label: founder ? "Conseguir el precio fundador" : "Crear mi cuenta", url: link(o, founder ? "/planes" : "/login?modo=crear") },
      };
    }
    case "account-welcome": {
      const name = str(p.name, 60).trim();
      return {
        subject: "Bienvenida a biburu",
        preheader: "Tu primer paso ya está hecho.",
        title: name ? `¡Hola, ${name}!` : "¡Hola!",
        blocks: [
          { kind: "p", text: "Ya tienes biburu listo: tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso." },
          { kind: "p", text: "Un consejo: apunta hoy tu primer pedido, gasto o idea. Con eso ya ves cómo va." },
        ],
        cta: { label: "Abrir biburu", url: link(o, "/") },
      };
    }
    case "trial-ending": {
      const plan = str(p.planName, 40) || "tu plan";
      const cents = num(p.amountCents);
      const end = day(str(p.trialEnd, 40) || null);
      return {
        subject: `Tu prueba de ${plan} acaba el ${end ?? "pronto"}`,
        preheader: "Si no quieres seguir, cancela antes y no se te cobra nada.",
        title: `Tu prueba de ${plan} acaba pronto`,
        blocks: [
          { kind: "p", text: end && cents ? `El ${end} se te cobrará ${formatEUR(cents)} y seguirás con ${plan}.` : `Al acabar la prueba se te cobrará el plan ${plan}.` },
          { kind: "p", text: "Si no quieres seguir, cancela antes en Ajustes › Tu plan y no se te cobra nada." },
        ],
        cta: { label: "Ver mi plan", url: link(o, "/ajustes#plan") },
      };
    }
    case "payment-failed": {
      const plan = str(p.planName, 40) || "tu plan";
      const cents = num(p.amountCents);
      return {
        subject: "No hemos podido cobrar tu plan",
        preheader: "Revisa tu tarjeta para no perder tu plan.",
        title: "Tu pago no ha salido",
        blocks: [
          { kind: "p", text: cents ? `No hemos podido cobrar ${formatEUR(cents)} de ${plan}. Tu banco lo ha rechazado o la tarjeta ha caducado.` : `No hemos podido cobrar ${plan}.` },
          { kind: "p", text: "Stripe lo volverá a intentar en unos días. Para no perder tu plan, revisa o cambia la tarjeta." },
        ],
        cta: { label: "Revisar mi tarjeta", url: link(o, "/ajustes#plan") },
      };
    }
    case "subscription-canceled": {
      const plan = str(p.planName, 40) || "tu plan";
      return {
        subject: `Tu plan ${plan} se ha cancelado`,
        preheader: "Tus datos siguen ahí.",
        title: "Plan cancelado",
        blocks: [
          { kind: "p", text: `Tu suscripción a ${plan} ha terminado y ya no se te cobrará más. Sigues en el plan Gratis y no se borra nada de lo que tienes.` },
          { kind: "p", text: "Si fue un error, puedes volver a elegir plan cuando quieras." },
        ],
        cta: { label: "Ver los planes", url: link(o, "/planes") },
      };
    }
    case "affiliate-referral":
      return {
        subject: "Alguien se ha registrado con tu enlace",
        preheader: "Cuando pague, te llevas tu comisión.",
        title: "Nuevo registro con tu enlace",
        blocks: [
          { kind: "p", text: "Una persona ha creado su cuenta con tu enlace de afiliado. Por privacidad no te decimos quién." },
          { kind: "p", text: `Cuando pague un plan, te llevas tu comisión de cada pago durante ${AFFILIATE_COMMISSION_MONTHS} meses.` },
        ],
        cta: { label: "Ver mis afiliados", url: link(o, "/afiliados") },
      };
    case "affiliate-earned": {
      const c = num(p.commissionCents);
      const when = day(str(p.availableAt, 40) || null);
      if (!c) return null;
      return {
        subject: `Has ganado ${formatEUR(c)} de comisión`,
        preheader: when ? `Estará disponible el ${when}.` : "Te avisamos cuando esté disponible.",
        title: "Comisión ganada",
        blocks: [
          { kind: "big", text: `+${formatEUR(c)}` },
          { kind: "p", text: `Alguien que llegó con tu enlace ha pagado su plan. La comisión queda pendiente ${AFFILIATE_HOLD_DAYS} días (por si pide la devolución)${when ? ` y estará disponible el ${when}` : ""}.` },
        ],
        cta: { label: "Ver mis comisiones", url: link(o, "/afiliados") },
      };
    }
    case "affiliate-available": {
      const c = num(p.amountCents);
      if (!c) return null;
      return {
        subject: `Tienes ${formatEUR(c)} de comisiones disponibles`,
        preheader: "Se aplican solas como saldo a tu suscripción.",
        title: "Comisiones disponibles",
        blocks: [
          { kind: "big", text: formatEUR(c) },
          { kind: "p", text: "Ya han pasado los días de garantía. Se descuentan solas de tu suscripción de biburu: en cuanto tengas un plan de pago, se aplican como saldo a tu favor." },
        ],
        cta: { label: "Ver mis comisiones", url: link(o, "/afiliados") },
      };
    }
    case "affiliate-credit": {
      const c = num(p.amountCents);
      if (!c) return null;
      return {
        subject: `${formatEUR(c)} de saldo a tu favor en biburu`,
        preheader: "Se descuenta solo de tus próximas facturas.",
        title: "Comisión aplicada como saldo",
        blocks: [
          { kind: "big", text: formatEUR(c) },
          { kind: "p", text: "Hemos sumado tus comisiones como saldo a tu favor. Se descuenta solo de tus próximas facturas de biburu, sin que hagas nada." },
        ],
        cta: { label: "Ver mis comisiones", url: link(o, "/afiliados") },
      };
    }
    case "affiliate-paid": {
      const c = num(p.amountCents);
      if (!c) return null;
      return {
        subject: `Te hemos enviado ${formatEUR(c)}`,
        preheader: "Tu pago de comisiones está en camino.",
        title: "Pago enviado",
        blocks: [
          { kind: "big", text: formatEUR(c) },
          { kind: "p", text: "Hemos enviado tus comisiones a tu cuenta de Stripe. Llegan a tu banco según el calendario de pagos de Stripe (normalmente en pocos días)." },
        ],
        cta: { label: "Ver mis comisiones", url: link(o, "/afiliados") },
      };
    }
    case "test":
      return {
        subject: "Correo de prueba de biburu",
        preheader: "Si lees esto, los correos funcionan.",
        title: "¡Funciona!",
        blocks: [{ kind: "p", text: "Si lees esto, biburu ya puede mandar correos automáticos." }],
      };
  }
}

/** Renderiza un correo. null = ya no toca (caducado o sin datos). */
export function renderEmail(id: TemplateId, params: Record<string, unknown>, ctx: RenderContext): RenderedEmail | null {
  const b = body(id, params ?? {}, ctx);
  if (!b) return null;
  const category = TEMPLATE_CATEGORY[id];
  return { subject: b.subject, preheader: b.preheader, category, ...layout(b, ctx, category) };
}
