import Link from "next/link";
import { AtSign, BadgeEuro, Calendar, Link2 } from "lucide-react";
import { getFeatures } from "@/lib/features-server";
import { cn } from "@/lib/utils";

/**
 * «Crear» (barra simple, cuentas que no son del dueño): Contenido (Redes), Calendario, Link in bio y Marcas a un toque.
 * Fila que se desliza en horizontal dentro de sí misma si no cabe (la página nunca). El dueño no lo ve: él entra desde «Más».
 */
export async function CreateTabs({ active }: { active: "redes" | "calendario" | "bio" | "ofertas" }) {
  if (!(await getFeatures()).simpleNav) return null;
  const tabs = [
    { key: "redes", href: "/redes", label: "Contenido", Icon: AtSign },
    { key: "calendario", href: "/calendario", label: "Calendario", Icon: Calendar },
    { key: "bio", href: "/bio", label: "Link in bio", Icon: Link2 },
    { key: "ofertas", href: "/ofertas", label: "Marcas", Icon: BadgeEuro },
  ] as const;
  return (
    <nav aria-label="Crear" className="-mx-4 -mt-3 mb-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      <div className="flex w-max gap-2">
        {tabs.map(({ key, href, label, Icon }) => (
          <Link key={key} href={href} aria-current={active === key ? "page" : undefined}
            className={cn("inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9", active === key && "border-accent bg-accent text-accent-foreground")}>
            <Icon className="size-4" strokeWidth={1.75} aria-hidden />{label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
