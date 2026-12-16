/**
 * Lado navegador de la lista de espera: el código de quien te invitó (`?ref=` en cualquier página pública) y el tuyo
 * (para volver a ver tu puesto). localStorage con try/catch: sin él, todo sigue funcionando (sin recordar nada).
 */
import { normalizeWaitCode } from "./phase";

const REF_KEY = "bb_wl_ref";
const CODE_KEY = "bb_wl_code";

function store(): Storage | null {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
}

/** Guarda `?ref=` de la URL (el primero que llega manda: no se pisa). Devuelve el código guardado. */
export function captureRef(): string | null {
  const s = store();
  try {
    const fromUrl = normalizeWaitCode(new URLSearchParams(window.location.search).get("ref"));
    const saved = normalizeWaitCode(s?.getItem(REF_KEY));
    if (fromUrl && !saved) s?.setItem(REF_KEY, fromUrl);
    return saved ?? fromUrl;
  } catch { return null; }
}

export function savedRef(): string | null {
  try { return normalizeWaitCode(store()?.getItem(REF_KEY)); } catch { return null; }
}

export function saveMyCode(code: string) {
  try { if (normalizeWaitCode(code)) store()?.setItem(CODE_KEY, code); } catch { /* sin almacenamiento */ }
}

export function myCode(): string | null {
  try { return normalizeWaitCode(store()?.getItem(CODE_KEY)); } catch { return null; }
}
