import { DeadStockPanel } from "@/components/stock/dead-stock";
import { StockTable } from "@/components/stock/stock-table";
import { getContext } from "@/lib/context";
import { listProducts } from "@/lib/data";
import { loadBase } from "@/lib/production/data";
import { parseDeadWindow } from "@/lib/stock/dead";
import { loadDeadStock, loadInventory, syncStockTasks } from "@/lib/stock/service";

export const metadata = { title: "Stock" };

/**
 * Stock en tabla (la de Producción, ahora la única): prendas, DTF y materiales/productos, con su historial y «Recalcular desde pedidos».
 * Debajo, «Sin moverse» (stock parado 30/60/90 días, `?parado=`).
 */
export default async function StockPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ parado?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const deadDays = parseDeadWindow(sp.parado);
  // Las tareas «Pedir …» se ponen al día al abrir (por si algo cambió sin pasar por la app, p. ej. un pedido importado).
  const synced = await syncStockTasks(id);
  const { supabase, workspaceId } = await getContext();
  const [inv, products, moves, tasks, dead] = await Promise.all([
    loadInventory(id).catch(() => null),
    listProducts(id),
    supabase.from("stock_movements").select("id, label, kind, delta, reason, moved_on, order_id").eq("workspace_id", workspaceId).eq("business_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("tasks").select("id, stock_key").eq("workspace_id", workspaceId).eq("business_id", id).eq("status", "open").not("stock_key", "is", null),
    loadDeadStock(id, deadDays).catch((e) => { console.error("[stock] parado", e instanceof Error ? e.message : e); return null; }),
  ]);
  if (!inv || synced === null && moves.error) {
    return <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">El stock aún no está disponible: falta aplicar la actualización de la base de datos (se aplica sola al publicar en producción).</p>;
  }
  const catalog = inv.production ? (await loadBase(id).catch(() => null))?.catalog ?? null : null;
  return (
    <div className="flex flex-col gap-6">
      <StockTable
        businessId={id} lines={inv.lines} items={inv.items} production={inv.production} catalog={catalog}
        products={products.map((p) => ({ id: p.id, name: p.name }))}
        moves={moves.data ?? []}
        taskByKey={Object.fromEntries((tasks.data ?? []).map((t) => [t.stock_key!, t.id]))}
      />
      {dead && <DeadStockPanel businessId={id} summary={dead} hrefFor={(d) => `/negocios/${id}/stock?parado=${d}#sin-moverse`} />}
    </div>
  );
}
