"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { inviteText, inviteUrl, WAITLIST_JUMP } from "@/lib/launch/phase";
import { cn } from "@/lib/utils";

/**
 * Invitar a la lista: compartir con el menú del móvil (Web Share) o copiar el enlace. Cada persona que se apunte con él
 * te adelanta `WAITLIST_JUMP` puestos.
 */
export function ShareInvite({ code, rank, className }: { code: string; rank: number | null; className?: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => inviteUrl(window.location.origin, code);
  const share = async () => {
    const data = { title: "biburu", text: inviteText(rank), url: url() };
    try {
      if (typeof navigator.share === "function") { await navigator.share(data); return; }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
    await copy();
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url()); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* sin portapapeles */ }
  };
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className="key-primary press inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold">
          <Share2 className="size-4" strokeWidth={1.75} aria-hidden />Invitar y subir puestos
        </button>
        <button type="button" onClick={copy} className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-[15px] font-semibold">
          {copied ? <Check className="size-4 text-good" strokeWidth={1.75} aria-hidden /> : <Copy className="size-4" strokeWidth={1.75} aria-hidden />}
          {copied ? "Copiado" : "Copiar enlace"}
        </button>
      </div>
      <p className="text-sm text-muted">Cada persona que se apunte con tu enlace te adelanta {WAITLIST_JUMP} puestos.</p>
    </div>
  );
}
