"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** «Compartir resultado»: Web Share si hay; si no, copia el enlace (`/test?r=<tipo>`); si tampoco, lo enseña para copiarlo a mano. */
export function ShareResult({ path, title, text, className }: { path: string; title: string; text: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const [url, setUrl] = useState("");

  async function share() {
    const href = new URL(path, window.location.origin).href;
    setUrl(href);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title, text, url: href }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(href); setState("copied"); } catch { setState("manual"); }
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={share} className={cn("press inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-surface px-6 text-base font-medium", className)}>
        <Share2 className="size-4" aria-hidden /> Compartir resultado
      </button>
      <p className="text-center text-sm text-muted empty:hidden" aria-live="polite">
        {state === "copied" && "Enlace copiado."}
      </p>
      {state === "manual" && (
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Enlace del resultado" className="field-control min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-base" />
      )}
    </div>
  );
}
