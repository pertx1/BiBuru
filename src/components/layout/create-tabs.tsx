import Link from "next/link";
import { AtSign, Calendar } from "lucide-react";
import { getFeatures } from "@/lib/features-server";
import { cn } from "@/lib/utils";

/** «Crear» (barra simple, cuentas que no son del dueño): Contenido (Redes) y Calendario a un toque. El dueño no lo ve. */
export async function CreateTabs({ active }: { active: "redes" | "calendario" }) {
  if (!(await getFeatures()).simpleNav) return null;
  const tabs = [
    { key: "redes", href: "/redes", label: "Contenido", Icon: AtSign },
    { key: "calendario", href: "/calendario", label: "Calendario", Icon: Calendar },
  ] as const;
  return (
    <nav aria-label="Crear" className="-mt-3 mb-5 flex gap-2">
      {tabs.map(({ key, href, label, Icon }) => (
        <Link key={key} href={href} aria-current={active === key ? "page" : undefined} data-tour={`create:${href}`}
          className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9", active === key && "border-accent bg-accent text-accent-foreground")}>
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />{label}
        </Link>
      ))}
    </nav>
  );
}
