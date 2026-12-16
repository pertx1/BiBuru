import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ImportOrders } from "@/components/orders/import-orders";
import { getBusiness } from "@/lib/data";

export const metadata = { title: "Importar pedidos" };

/** Vender › Importar: pedidos desde el CSV de Shopify o cualquier CSV (ver `components/orders/import-orders.tsx`). */
export default async function ImportarPedidosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const business = await getBusiness(id).catch(() => null);
  if (!business) notFound();
  const back = `/negocios/${id}/pedidos`;
  return (
    <div className="flex max-w-2xl flex-col gap-4 pb-20 md:pb-0">
      <Link href={back} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-[var(--accent-text)]"><ChevronLeft className="size-4" aria-hidden /> Pedidos</Link>
      <h2 className="font-display text-[1.75rem] leading-tight">Importar pedidos</h2>
      <ImportOrders businessId={id} businessName={business.name} backHref={back} />
    </div>
  );
}
