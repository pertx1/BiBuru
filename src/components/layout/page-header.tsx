import { SearchButton } from "@/components/search/search-button";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-3 border-b border-foreground pb-4">
      <div className="min-w-0">
        <h1 className="font-display text-[2.25rem] leading-none md:text-[2.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-muted">{subtitle}</p>}
      </div>
      <SearchButton />
    </header>
  );
}
