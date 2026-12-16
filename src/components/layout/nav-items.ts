import {
  Aperture, AtSign, BadgeEuro, Bookmark, ChartNoAxesColumn, Briefcase, Calendar, CircleCheck, ClipboardList, Ellipsis, FileText, Folder, GraduationCap, House, Inbox, Link2, MessageSquare, Rocket, Route, Rss, Settings2, SquarePen, Store, Target, Wallet,
  type LucideIcon,
} from "lucide-react";

import type { SectionView } from "@/lib/features";
import { isActiveHref } from "@/lib/features";
import type { SectionKey } from "@/lib/home/nav";

export type NavItem = { href: string; label: string; icon: LucideIcon; match?: string[] };

/** Iconos geométricos y sobrios (sin dibujos como hucha, megáfono o chispas), a petición. Icono de cada sección (la barra inferior se elige en Ajustes → Navegación, ver `src/lib/home/nav.ts`). */
export const SECTION_ICONS: Record<SectionKey, LucideIcon> = {
  inicio: House, revision: ClipboardList, tareas: CircleCheck, negocios: Briefcase, proyectos: Folder, calendario: Calendar, objetivos: Target, noticias: Rss, redes: AtSign,
  notas: FileText, favoritos: Bookmark, bandeja: Inbox, chat: MessageSquare, ajustes: Settings2, ahorro: Wallet, crear: SquarePen, ruta: Route, embudo: ChartNoAxesColumn, lanzamiento: Rocket, aprender: GraduationCap, bio: Link2, ofertas: BadgeEuro, estudio: Aperture,
};
export const ICON_OVERRIDES = { store: Store } as const;

/** Icono de una sección tal como la ve esta cuenta (p. ej. «Vender» lleva tienda). */
export const sectionIcon = (s: Pick<SectionView, "key" | "icon">): LucideIcon => (s.icon ? ICON_OVERRIDES[s.icon] : SECTION_ICONS[s.key]);

export const toNavItem = (s: SectionView): NavItem => ({ href: s.href, label: s.label, icon: sectionIcon(s), match: s.match });

/** Pestañas de la barra inferior: las elegidas (ya con el nombre de esta cuenta) + «Más» siempre al final. */
export function mobileTabItems(tabs: SectionView[]): NavItem[] {
  return [...tabs.map(toNavItem), { href: "/mas", label: "Más", icon: Ellipsis }];
}

export function isActive(pathname: string, href: string, match?: string[]) {
  return (match ?? [href]).some((h) => isActiveHref(pathname, h));
}
