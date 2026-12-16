import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND_STATUS_LABEL } from "@/lib/marketplace/catalog";

/** Entrada «Soy una marca» de Ajustes: crear o ver el perfil de marca, el tablón y, al dueño, la cola de moderación. */
export function BrandEntry({ status, name, owner }: { status: "pending" | "approved" | "rejected" | null; name: string | null; owner: boolean }) {
  const row = "flex min-h-11 items-center justify-between gap-3 rounded-xl px-1 font-medium hover:text-accent-text";
  return (
    <div className="flex flex-col gap-1">
      <p className="mb-2 text-sm text-muted">
        {status ? <>Tu marca <strong className="text-foreground">{name}</strong>: {BRAND_STATUS_LABEL[status].toLowerCase()}.</> : "¿Tienes una marca? Publica ofertas de publicidad o UGC y elige entre las creadoras que se apunten."}
      </p>
      <Link href="/ofertas/marca" className={row}>{status ? "Mis ofertas de marca" : "Soy una marca"}<ArrowRight className="size-4" strokeWidth={1.75} aria-hidden /></Link>
      <Link href="/ofertas" className={row}>Ofertas para creadoras<ArrowRight className="size-4" strokeWidth={1.75} aria-hidden /></Link>
      {owner && <Link href="/ofertas/moderar" className={row}>Moderar marcas<ArrowRight className="size-4" strokeWidth={1.75} aria-hidden /></Link>}
    </div>
  );
}
