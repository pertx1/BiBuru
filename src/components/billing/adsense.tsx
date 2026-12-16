"use client";

import { useEffect } from "react";

/**
 * Hueco de AdSense (opcional, apagado por defecto). Solo se pinta si existe `NEXT_PUBLIC_ADSENSE_CLIENT`; la CSP de
 * next.config.ts solo abre los dominios de Google en ese caso.
 */
export function AdSense({ client, slot }: { client: string; slot?: string }) {
  useEffect(() => {
    try {
      if (!document.querySelector("script[data-adsense]")) {
        const s = document.createElement("script");
        s.async = true; s.dataset.adsense = "1"; s.crossOrigin = "anonymous";
        s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
        document.head.appendChild(s);
      }
      ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ||= []).push({});
    } catch { /* bloqueador de anuncios: no pasa nada */ }
  }, [client]);
  return <ins className="adsbygoogle block min-h-24 w-full" data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />;
}
