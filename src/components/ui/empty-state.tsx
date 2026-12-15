import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 px-6 py-10 text-center">
      {/* Sin recuadro punteado (pantallas-b): el icono en una burbuja suave y el texto centrado. */}
      <span className="flex size-14 items-center justify-center rounded-full bg-fill text-accent"><Icon className="size-7" aria-hidden /></span>
      <h2 className="font-display text-lg">{title}</h2>
      {children && <p className="text-sm text-muted">{children}</p>}
    </div>
  );
}
