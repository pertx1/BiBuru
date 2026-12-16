"use client";

import { useEffect, useRef } from "react";
import { anonId, firstTouch, track } from "@/lib/funnel/browser";
import { FIRST_ACTION_KEY } from "@/lib/funnel/events";

/**
 * Medición de las landings (embudo propio, sin cookies de terceros): la visita al cargar y el clic en cualquier enlace a
 * «Crear cuenta». Guarda el primer contacto (UTM o dominio de quien enlaza) para atribuir el registro.
 */
export function FunnelTracker() {
  useEffect(() => {
    firstTouch();
    track("landing_view");
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a && /^\/login\?(.*&)?modo=crear/.test(a.getAttribute("href") ?? "")) track("signup_click");
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}

/** Campo oculto del registro con el id anónimo del navegador (si lo hay) para contar «Cuenta creada» en el embudo. */
export function FunnelAnonField() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.value = anonId(false) ?? ""; }, []);
  return <input ref={ref} type="hidden" name="fa" defaultValue="" />;
}

/**
 * Dentro de la app: avisa UNA vez de la «primera acción» (el servidor comprueba que la cuenta ya apuntó algo).
 * Solo si este navegador pasó por una landing (tiene id anónimo). Reintenta como mucho cada 6 horas.
 */
export function FunnelFirstAction() {
  useEffect(() => {
    const anon = anonId(false);
    if (!anon) return;
    let state: string | null = null;
    try { state = localStorage.getItem(FIRST_ACTION_KEY); } catch { return; }
    if (state === "done" || (state && Date.now() - Number(state) < 6 * 3600_000)) return;
    const t = setTimeout(() => {
      fetch("/api/funnel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "first_action", anon }) })
        .then((r) => r.json())
        .then((r: { ok?: boolean }) => { try { localStorage.setItem(FIRST_ACTION_KEY, r.ok ? "done" : String(Date.now())); } catch { /* nada */ } })
        .catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
