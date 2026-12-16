"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Tab = { slug: string; label: string; production?: boolean };

/**
 * Pestañas del negocio, en este orden. Bolsa imprenta, Facturas y Reglas Antola (antes dentro de Producción) salen si el
 * negocio tiene el módulo de producción. Ingresos, Producción, Tareas y Objetivos ya no son pestañas: sus direcciones
 * antiguas redirigen a su sitio nuevo (Estadísticas, Stock y las secciones Tareas y Objetivos filtradas por el negocio).
 * Mensajes (solo correo) se quitó con el correo: su dirección lleva al Resumen.
 */
const TABS: Tab[] = [
  { slug: "", label: "Resumen" },
  { slug: "pedidos", label: "Pedidos" },
  { slug: "gastos", label: "Gastos" },
  { slug: "stock", label: "Stock" },
  { slug: "bolsa", label: "Bolsa imprenta", production: true },
  { slug: "facturas", label: "Facturas", production: true },
  { slug: "reglas", label: "Reglas Antola", production: true },
  { slug: "redes", label: "Redes" },
  { slug: "estadisticas", label: "Estadísticas" },
  { slug: "productos", label: "Productos" },
];

export function BusinessTabs({ id, production }: { id: string; production?: boolean }) {
  const pathname = usePathname();
  return (
    // En móvil: una fila con desplazamiento horizontal.
    <nav aria-label="Secciones del negocio" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      {/* Pestañas tipo shadcn: cápsula gris con la activa en blanco. */}
      <div className="inline-flex gap-0.5 rounded-full bg-fill p-1">
      {TABS.filter((t) => !t.production || production).map((t) => {
        const href = `/negocios/${id}${t.slug ? `/${t.slug}` : ""}`;
        const active = t.slug === "" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={t.slug} href={href} aria-current={active ? "page" : undefined} data-tour={`biz:${t.slug || "resumen"}`}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted hover:text-foreground md:min-h-8",
              active && "bg-surface text-foreground shadow-[var(--card-shadow)] dark:bg-surface-2",
            )}
          >
            {t.label}
          </Link>
        );
      })}
      </div>
    </nav>
  );
}
