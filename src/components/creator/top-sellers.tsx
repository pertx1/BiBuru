import Link from "next/link";
import { Paywall } from "@/components/billing/paywall";
import { topSellers } from "@/lib/attribution/links";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { loadAttribution, loadTrackingLinks } from "@/lib/creator/data";
import { formatEUR } from "@/lib/money";
import { listPosts } from "@/lib/social/data";

/**
 * Estadísticas de Redes › «Lo que más vendió»: las publicaciones que más pedidos y euros trajeron (pedidos con
 * «¿De qué publicación vino?»). Función `attribution` (plan Pro); sin ella, una línea con el muro de pago.
 */
export async function TopSellers({ businessId, contentHref }: { businessId?: string | null; contentHref: string }) {
  const ent = await getEntitlements();
  if (!ent.can("attribution")) {
    return (
      <section aria-labelledby="top-sellers" className="flex flex-col gap-2">
        <h2 id="top-sellers" className="font-display text-2xl">Lo que más <span className="text-accent">vendió</span></h2>
        <Paywall feature="attribution" compact text="Descubre qué publicación te trae pedidos: enlace con código para cada una y pedidos y euros que trajo." />
      </section>
    );
  }
  const [posts, attr, links] = await Promise.all([listPosts(300), loadAttribution(), loadTrackingLinks()]);
  const top = topSellers(posts.filter((p) => !businessId || p.business_id === businessId), attr, 5);
  const sep = contentHref.includes("?") ? "&" : "?";
  return (
    <section aria-labelledby="top-sellers" className="flex flex-col gap-2">
      <h2 id="top-sellers" className="font-display text-2xl">Lo que más <span className="text-accent">vendió</span></h2>
      {top.length ? (
        <ol className="flex flex-col gap-2">
          {top.map((p, i) => {
            const l = links[p.id];
            return (
              <li key={p.id}>
                <Link href={`${contentHref}${sep}abrir=${p.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface p-3">
                  <span className="font-display w-6 shrink-0 text-center text-xl font-semibold tabular-nums text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.title || p.caption.slice(0, 60) || "Publicación sin texto"}</span>
                    <span className="block text-xs text-muted">{p.orders} {p.orders === 1 ? "pedido" : "pedidos"}{l ? ` · ${l.clicks.toLocaleString("es-ES")} ${l.clicks === 1 ? "clic" : "clics"}` : ""}</span>
                  </span>
                  <span className="num shrink-0 text-base font-semibold text-income">{formatEUR(p.cents)}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
          Aún no hay pedidos con «¿De qué publicación vino?». Crea un enlace con código en cada publicación y, al apuntar un pedido, elige de cuál vino.
        </p>
      )}
    </section>
  );
}
