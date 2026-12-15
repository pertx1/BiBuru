"use client";

import { Download, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { cardQuery, type CardFormat, type CardOptions, type CardPeriod } from "@/lib/ruta/card";
import { cn } from "@/lib/utils";

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
            className={cn("min-h-11 rounded-full border px-4 text-[15px] md:min-h-9 md:text-sm", value === o.value ? "border-accent bg-accent text-white" : "border-border bg-surface")}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * «Compartir mis números»: imagen 1080×1920 (historia) o 1080×1350 (publicación) generada en el servidor con las cifras de
 * Estadísticas. Nombre del negocio oculto por defecto; «Ocultar importes» deja solo % de crecimiento y racha.
 */
export function ShareNumbers({ businessId = null, businessName = null, label = "Compartir mis números", variant = "secondary" }: {
  businessId?: string | null; businessName?: string | null; label?: string; variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<CardOptions>({ period: "this", format: "story", hideAmounts: false, showName: false, businessId });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = (p: Partial<CardOptions>) => setOpts((o) => ({ ...o, ...p }));
  const src = `/api/ruta/tarjeta?${cardQuery(opts)}`;
  const fileName = `biburu-numeros-${opts.period === "this" ? "este-mes" : "mes-pasado"}-${opts.format === "story" ? "historia" : "post"}.png`;

  async function getFile(): Promise<File> {
    const res = await fetch(src, { credentials: "same-origin" });
    if (!res.ok) throw new Error(String(res.status));
    return new File([await res.blob()], fileName, { type: "image/png" });
  }
  function download(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function share() {
    setBusy(true);
    try {
      const file = await getFile();
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: "Mis números" }); } catch (e) { if ((e as Error).name !== "AbortError") download(file); }
      } else download(file);
    } catch { toast({ message: "No se pudo crear la imagen. Inténtalo otra vez." }); } finally { setBusy(false); }
  }
  async function save() {
    setBusy(true);
    try { download(await getFile()); } catch { toast({ message: "No se pudo descargar la imagen." }); } finally { setBusy(false); }
  }

  return (
    <>
      <Button type="button" variant={variant} onClick={() => setOpen(true)}><Share2 className="size-4" aria-hidden />{label}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Compartir mis números" variant="panel">
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <div className="mx-auto w-full max-w-[15rem] shrink-0 md:mx-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen generada al momento por la API */}
            <img key={src} src={src} alt="Vista previa de la tarjeta" className={cn("w-full rounded-2xl border border-border bg-surface-2", opts.format === "story" ? "aspect-[9/16]" : "aspect-[4/5]")} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <Choice<CardPeriod> label="Periodo" value={opts.period} onChange={(v) => set({ period: v })} options={[{ value: "this", label: "Este mes" }, { value: "last", label: "Mes pasado" }]} />
            <Choice<CardFormat> label="Formato" value={opts.format} onChange={(v) => set({ format: v })} options={[{ value: "story", label: "Historia" }, { value: "post", label: "Publicación" }]} />
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1.5 text-sm font-medium">Privacidad</legend>
              <label className="flex min-h-11 items-center gap-3 text-[15px] md:text-sm"><input type="checkbox" className="size-5" checked={opts.hideAmounts} onChange={(e) => set({ hideAmounts: e.target.checked })} />Ocultar importes (solo % de crecimiento y racha)</label>
              <label className="flex min-h-11 items-center gap-3 text-[15px] md:text-sm"><input type="checkbox" className="size-5" checked={opts.showName} onChange={(e) => set({ showName: e.target.checked })} />Mostrar el nombre{businessName ? ` («${businessName}»)` : " del negocio"}</label>
            </fieldset>
            <p className="text-xs text-muted">Las cifras son las de Estadísticas{businessId ? " de este negocio" : " de todos tus negocios"}. Sin fotos tuyas ni datos de clientes.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={share} disabled={busy}><Share2 className="size-4" aria-hidden />{busy ? "Preparando…" : "Compartir"}</Button>
              <Button type="button" variant="secondary" onClick={save} disabled={busy}><Download className="size-4" aria-hidden />Descargar</Button>
            </div>
          </div>
        </div>
      </Sheet>
    </>
  );
}
