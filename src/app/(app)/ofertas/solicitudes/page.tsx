import Link from "next/link";
import { EmptyState } from "@/components/empty/empty-state";
import { OfertasHeader } from "@/components/marketplace/header";
import { StatusPill } from "@/components/marketplace/offer-card";
import { formatDate } from "@/lib/dates";
import { payText } from "@/lib/marketplace/format";
import { myApplications } from "@/lib/marketplace/service";

export const metadata = { title: "Mis solicitudes" };

/** Mis solicitudes con su estado (aceptadas arriba). */
export default async function SolicitudesPage() {
  const apps = await myApplications();
  const order = { accepted: 0, awaiting_payment: 1, pending: 2, rejected: 3, withdrawn: 4 } as const;
  const sorted = [...apps].sort((a, b) => order[a.status] - order[b.status]);
  return (
    <>
      <OfertasHeader active="solicitudes" />
      {sorted.length === 0
        ? <EmptyState buru="breathe" title="Aún no te has" highlight="apuntado" text="Elige una oferta del tablón que te encaje y escribe a la marca." primary={{ label: "Ver ofertas", href: "/ofertas" }} />
        : (
          <ul className="flex flex-col gap-3">
            {sorted.map((a) => (
              <li key={a.id}>
                <Link href={a.offer ? `/ofertas/${a.offer.id}` : "/ofertas"} className="press flex items-center gap-3 rounded-[20px] border border-border bg-surface p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-muted">{a.offer?.brand?.name ?? "Marca"} · {formatDate(a.created_at.slice(0, 10))}</p>
                    <p className="truncate font-semibold">{a.offer?.title ?? "Oferta retirada"}</p>
                    {a.offer && <p className="num text-sm text-muted">{payText(a.offer)}</p>}
                  </div>
                  <StatusPill status={a.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
