import Link from "next/link";
import { Aperture, AtSign, BadgeEuro, BarChart3, Calendar, Handshake, Lightbulb, Link2 } from "lucide-react";
import { getFeatures } from "@/lib/features-server";
import { cn } from "@/lib/utils";

export type CreateTab = "contenido" | "ideas" | "colaboraciones" | "estadisticas" | "calendario" | "bio" | "ofertas" | "estudio";

/**
 * «Crear» (barra simple, cuentas que no son del dueño): Contenido · Ideas · Colaboraciones · Estadísticas (las vistas de
 * /redes) , Calendario, Estudio IA, Link in bio y Marcas, arriba y a un toque (la fila se desliza en horizontal). El dueño no lo ve: él tiene las mismas pestañas dentro de /redes.
 */
export async function CreateTabs({ active }: { active: CreateTab }) {
  if (!(await getFeatures()).simpleNav) return null;
  const tabs = [
    { key: "contenido", href: "/redes", label: "Contenido", Icon: AtSign },
    { key: "ideas", href: "/redes?vista=ideas", label: "Ideas", Icon: Lightbulb },
    { key: "colaboraciones", href: "/redes?vista=colaboraciones", label: "Colaboraciones", Icon: Handshake },
    { key: "estadisticas", href: "/redes?vista=estadisticas", label: "Estadísticas", Icon: BarChart3 },
    { key: "calendario", href: "/calendario", label: "Calendario", Icon: Calendar },
    { key: "estudio", href: "/estudio", label: "Estudio IA", Icon: Aperture },
    { key: "bio", href: "/bio", label: "Link in bio", Icon: Link2 },
    { key: "ofertas", href: "/ofertas", label: "Marcas", Icon: BadgeEuro },
  ] as const;
  return (
    <nav aria-label="Crear" className="-mx-4 -mt-3 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
      {tabs.map(({ key, href, label, Icon }) => (
        <Link key={key} href={href} aria-current={active === key ? "page" : undefined} data-tour={`create:${href}`}
          className={cn("inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9", active === key && "border-accent bg-accent text-accent-foreground")}>
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />{label}
        </Link>
      ))}
    </nav>
  );
}
