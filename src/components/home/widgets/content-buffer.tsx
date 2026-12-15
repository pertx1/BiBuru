import { BufferStrip } from "@/components/content/buffer-strip";
import { CreateInGap } from "@/components/content/create-in-gap";
import { loadBuffer } from "@/lib/content/service";
import { WidgetCard } from "../widget-card";
import { businessOf, type WidgetProps, bizLabel } from "../types";

/** «Colchón de contenido»: cuántos de los próximos días tienes contenido listo, los huecos y crear en el primero. */
export async function ContentBufferWidget({ w, ctx }: WidgetProps) {
  const biz = businessOf(w, ctx);
  const v = await loadBuffer(biz?.id ?? null);
  const b = v.buffer;
  const base = biz ? `/negocios/${biz.id}/redes` : "/redes";
  return (
    <WidgetCard title={`Colchón de contenido${bizLabel(biz, ctx)}`} href={`${base}?vista=contenido`}>
      <p className="font-display text-[2rem] leading-tight font-semibold tabular-nums tracking-[-0.035em]">
        {b.covered}<span className="text-base font-normal text-muted"> / {b.needed}</span>
        <span className="ml-1 text-sm font-normal text-muted">días</span>
      </p>
      <p className="mb-2 text-xs text-muted">{v.text}</p>
      <BufferStrip days={b.days} compact={w.size === "s" || b.days.length > 14} />
      {w.size !== "s" && b.firstGap && <div className="mt-3"><CreateInGap day={b.firstGap} today={ctx.today} businessId={biz?.id ?? null} basePath={base} variant="secondary" /></div>}
    </WidgetCard>
  );
}
