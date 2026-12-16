"use client";

import { Copy, Link2, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { deleteTrackingLink, saveTrackingLink } from "@/app/(app)/redes/link-actions";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { attributionLine, conversionPct, DEST_KINDS, DEST_LABELS, shortUrl, trackingUrl, type Attribution, type DestKind } from "@/lib/attribution/links";

export type PostSales = {
  attribution: Record<string, Attribution>;
  links: Record<string, { id: string; code: string; dest_kind: string; dest_value: string; clicks: number }>;
  /** Función `attribution` del plan (Pro). */
  allowed: boolean;
  lastDest: { kind: string; value: string } | null;
  /** Muro de pago (se enseña si no está permitido). */
  paywall?: React.ReactNode;
};

const noop = () => () => {};
const PLACEHOLDER: Record<DestKind, string> = { whatsapp: "600 000 000", instagram: "@tu_tienda", url: "https://tutienda.com" };

/** En el detalle de una publicación: «Esta publicación trajo N pedidos y X €» y su enlace con código (/v/<código>). */
export function PostSalesBlock({ postId, sales }: { postId: string; sales: PostSales }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const link = sales.links[postId] ?? null;
  const a = sales.attribution[postId];
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [editing, setEditing] = useState(false);
  const initialKind = (link?.dest_kind ?? sales.lastDest?.kind ?? "whatsapp") as DestKind;
  const [kind, setKind] = useState<DestKind>(DEST_KINDS.includes(initialKind) ? initialKind : "whatsapp");
  const [value, setValue] = useState(link?.dest_value ?? sales.lastDest?.value ?? "");
  const url = link && origin ? trackingUrl(origin, link.code) : null;
  const conv = link ? conversionPct(link.clicks, a?.orders ?? 0) : null;

  const save = () => start(async () => {
    const r = await saveTrackingLink({ postId, kind, value });
    if (!r.ok) { toast({ message: r.error }); return; }
    setEditing(false);
    toast({ message: link ? "Destino cambiado" : "Enlace creado: ponlo en el texto o en tu bio" });
    router.refresh();
  });
  const copy = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); toast({ message: "Enlace copiado" }); } catch { toast({ message: "No se pudo copiar: selecciónalo a mano" }); }
  };

  return (
    <section aria-labelledby={`sales-${postId}`} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3">
      <h3 id={`sales-${postId}`} className="flex items-center gap-1.5 font-semibold"><ShoppingBag className="size-4 text-accent" strokeWidth={1.75} aria-hidden /> Ventas</h3>
      <p className={a?.orders ? "text-base font-semibold" : "text-muted"}>{attributionLine(a)}</p>
      {!sales.allowed ? sales.paywall : (
        <>
          {link && !editing ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <Link2 className="size-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
                <span className="num min-w-0 flex-1 truncate">{url ? shortUrl(url) : `/v/${link.code}`}</span>
                <Button variant="secondary" onClick={copy} disabled={!url} aria-label="Copiar enlace"><Copy className="size-4" strokeWidth={1.75} aria-hidden /></Button>
              </div>
              <p className="text-xs text-muted">
                {link.clicks.toLocaleString("es-ES")} {link.clicks === 1 ? "clic" : "clics"}{conv != null ? ` · ${conv.toLocaleString("es-ES")} % acaban en pedido` : ""} · lleva a {DEST_LABELS[link.dest_kind as DestKind] ?? link.dest_kind}
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setEditing(true)}>Cambiar destino</Button>
                <Button variant="ghost" className="text-bad" disabled={pending} onClick={() => { if (confirm("¿Quitar el enlace? Dejará de funcionar y se pierden sus clics.")) start(async () => { await deleteTrackingLink(link.id); router.refresh(); }); }}>Quitar</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {!link && <p className="text-xs text-muted">Crea un enlace con código para esta publicación: cuenta los clics y, si lleva a WhatsApp, el mensaje llega con la referencia para apuntar de dónde vino el pedido.</p>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
                <Field label="Lleva a" htmlFor={`dk-${postId}`}><Select id={`dk-${postId}`} value={kind} onChange={(e) => setKind(e.target.value as DestKind)}>{DEST_KINDS.map((k) => <option key={k} value={k}>{DEST_LABELS[k]}</option>)}</Select></Field>
                <Field label={kind === "whatsapp" ? "Teléfono" : kind === "instagram" ? "Usuario" : "Dirección"} htmlFor={`dv-${postId}`}>
                  <Input id={`dv-${postId}`} value={value} onChange={(e) => setValue(e.target.value)} maxLength={500} placeholder={PLACEHOLDER[kind]} autoCapitalize="none" autoComplete="off" inputMode={kind === "whatsapp" ? "tel" : kind === "url" ? "url" : "text"} />
                </Field>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={pending || !value.trim()} onClick={save}>{link ? "Guardar destino" : "Crear enlace"}</Button>
                {editing && <Button variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
