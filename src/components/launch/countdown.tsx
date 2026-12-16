"use client";

import { useEffect, useState } from "react";
import { launchLine, launchStatic } from "@/lib/launch/phase";
import "./launch.css";

/**
 * Cuenta atrás hasta el lanzamiento. Sin JS (y en el primer pintado) se ve la fecha fija («Lanzamos el 01/02/2027»);
 * en el navegador pasa a «Lanzamos en 3 d 4 h» y se actualiza cada 30 s con un fundido corto (solo opacidad; reduced-motion lo quita).
 * Sin fecha: «Lanzamos muy pronto».
 */
export function LaunchCountdown({ launchAt, className }: { launchAt: string | null; className?: string }) {
  const [text, setText] = useState(() => launchStatic(launchAt));
  useEffect(() => {
    if (!launchAt) return;
    const tick = () => setText(launchLine(launchAt, new Date()));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [launchAt]);
  return launchAt
    ? <time dateTime={launchAt} className={className}><span key={text} className="lch-in">{text}</span></time>
    : <span className={className}>{text}</span>;
}
