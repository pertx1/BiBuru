/**
 * Lado navegador del embudo: id anónimo en localStorage, primer contacto (UTM o dominio de quien enlaza) y envío con
 * `sendBeacon`. Nunca rompe la página: si no hay localStorage (modo privado, bloqueado) simplemente no mide.
 */
import { ANON_KEY, cleanPath, cleanUtm, isAnonId, sourceFromReferrer, TOUCH_KEY, type FunnelEvent } from "./events";

type Touch = { source: string; medium: string | null; campaign: string | null };

function store(): Storage | null {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
}

/** Id anónimo de este navegador (se crea la primera vez). null si no se puede guardar. */
export function anonId(create = true): string | null {
  const s = store();
  if (!s) return null;
  try {
    const have = s.getItem(ANON_KEY);
    if (isAnonId(have)) return have;
    if (!create || typeof crypto?.randomUUID !== "function") return null;
    const id = crypto.randomUUID();
    s.setItem(ANON_KEY, id);
    return id;
  } catch { return null; }
}

/** Primer contacto: lo guardado o, si es la primera visita, las UTM de la URL o el dominio de quien enlaza. */
export function firstTouch(): Touch {
  const s = store();
  try {
    const saved = s?.getItem(TOUCH_KEY);
    if (saved) {
      const t = JSON.parse(saved) as Touch;
      if (t && typeof t.source === "string") return t;
    }
  } catch { /* se recalcula */ }
  const q = new URLSearchParams(location.search);
  const touch: Touch = {
    source: cleanUtm(q.get("utm_source")) ?? sourceFromReferrer(document.referrer, location.hostname),
    medium: cleanUtm(q.get("utm_medium")),
    campaign: cleanUtm(q.get("utm_campaign"), 60),
  };
  try { s?.setItem(TOUCH_KEY, JSON.stringify(touch)); } catch { /* sin guardar */ }
  return touch;
}

/** Apunta un paso del embudo (sin esperar respuesta). */
export function track(event: Exclude<FunnelEvent, "signup" | "first_action">) {
  const anon = anonId();
  if (!anon) return;
  const t = firstTouch();
  const body = JSON.stringify({ event, anon, path: cleanPath(location.pathname), source: t.source, medium: t.medium, campaign: t.campaign });
  try {
    if (navigator.sendBeacon?.(("/api/funnel"), new Blob([body], { type: "application/json" }))) return;
  } catch { /* se intenta con fetch */ }
  fetch("/api/funnel", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
}
