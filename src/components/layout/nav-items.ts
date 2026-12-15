import {
  AtSign, Bookmark, Briefcase, Calendar, CircleCheck, ClipboardList, Ellipsis, FileText, Folder, House, Inbox, MessageSquare, Route, Rss, Settings2, Target, Wallet,
  type LucideIcon,
} from "lucide-react";

import { SECTION_BY_KEY, type SectionKey } from "@/lib/home/nav";

export type NavItem = { href: string; label: string; icon: LucideIcon };

/** «Tu ruta» en la barra lateral: solo cuentas que no son del dueño (al dueño no le cambia nada; la tiene en «Más»). */
export const rutaSidebarItem: NavItem = { href: "/ruta", label: "Tu ruta", icon: Route };

/** Barra lateral de escritorio. Revisión y Objetivos no van aquí (a petición): siguen en «Más», en la barra inferior si se eligen y en sus widgets. */
export const sidebarItems: NavItem[] = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/chat", label: "Asistente", icon: MessageSquare },
  { href: "/bandeja", label: "Bandeja", icon: Inbox },
  { href: "/tareas", label: "Tareas", icon: CircleCheck },
  { href: "/calendario", label: "Calendario", icon: Calendar },
  { href: "/negocios", label: "Negocios", icon: Briefcase },
  { href: "/proyectos", label: "Proyectos", icon: Folder },
  { href: "/noticias", label: "Noticias", icon: Rss },
  { href: "/redes", label: "Redes", icon: AtSign },
  { href: "/ahorro", label: "Ahorro", icon: Wallet },
  { href: "/notas", label: "Notas", icon: FileText },
  { href: "/favoritos", label: "Favoritos", icon: Bookmark },
  { href: "/ajustes", label: "Ajustes", icon: Settings2 },
];

/** Iconos geométricos y sobrios (sin dibujos como hucha, megáfono o chispas), a petición. Icono de cada sección (la barra inferior se elige en Ajustes → Navegación, ver `src/lib/home/nav.ts`). */
export const SECTION_ICONS: Record<SectionKey, LucideIcon> = {
  inicio: House, revision: ClipboardList, tareas: CircleCheck, negocios: Briefcase, proyectos: Folder, calendario: Calendar, objetivos: Target, noticias: Rss, redes: AtSign,
  notas: FileText, favoritos: Bookmark, bandeja: Inbox, chat: MessageSquare, ajustes: Settings2, ahorro: Wallet, ruta: Route,
};

/** Pestañas de la barra inferior: las elegidas + «Más» siempre al final. */
export function mobileTabItems(tabs: SectionKey[]): NavItem[] {
  return [
    ...tabs.map((k) => { const s = SECTION_BY_KEY.get(k)!; return { href: s.href, label: s.label, icon: SECTION_ICONS[k] }; }),
    { href: "/mas", label: "Más", icon: Ellipsis },
  ];
}

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
