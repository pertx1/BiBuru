import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Tarjeta de cifra con variación frente al periodo anterior. */
export function Stat({
  label, value, variation, goodWhenUp = true, sub,
}: {
  label: string;
  value: string;
  variation?: number | null;
  goodWhenUp?: boolean;
  sub?: string;
}) {
  const good = variation == null || variation === 0 ? null : (variation > 0) === goodWhenUp;
  return (
    <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-1 font-display text-[1.75rem] tabular-nums">{value}</p>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        {variation != null && variation !== 0 && (
          <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", good ? "text-good" : "text-danger")}>
            {variation > 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
            {Math.abs(variation).toLocaleString("es-ES")} %
          </span>
        )}
        {sub && <span className="text-muted">{sub}</span>}
      </div>
    </div>
  );
}
