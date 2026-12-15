import { SearchButton } from "@/components/search/search-button";

/** Cabecera de sección: título y buscar en la misma fila (centrados entre sí); el subtítulo debajo, a todo el ancho. */
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6 pb-2">
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 font-display text-[2.25rem] leading-none md:text-[2.75rem]">{title}</h1>
        <SearchButton />
      </div>
      {subtitle && <p className="mt-1.5 text-pretty text-[15px] text-muted">{subtitle}</p>}
    </header>
  );
}
