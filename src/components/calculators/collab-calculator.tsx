"use client";

import { useState } from "react";
import { collabAssumptions, collabRange, FORMATS, formatFor, formatsFor, NETWORKS, UGC_LEVELS, usd, USAGE, type CollabFormat, type Network, type UgcLevel, type UsageRights } from "@/lib/calculators/collab";
import { parseCount, parsePercent, toQuery } from "@/lib/calculators/common";
import { formatEUR } from "@/lib/money";
import { Chips, NumField, ResultActions, Row, useUrlSync } from "./fields";

export type CollabValues = { red: string; formato: string; seg: string; inter: string; derechos: string; nivel: string };

const pick = <T extends string>(v: string, list: readonly { id: T }[], fallback: T): T => (list.some((x) => x.id === v) ? (v as T) : fallback);

/** «¿Cuánto cobro por una publicación o un UGC?»: rango orientativo con la cuenta a la vista. */
export function CollabCalculator({ initial }: { initial: CollabValues }) {
  const [v, setV] = useState<CollabValues>(initial);
  const set = (k: keyof CollabValues) => (x: string) => setV((o) => ({ ...o, [k]: x }));
  const network = pick<Network>(v.red, NETWORKS, "instagram");
  // Solo los formatos de esa red (historias solo en Instagram, vídeo largo solo en YouTube); UGC siempre.
  const format = formatFor(network, pick<CollabFormat>(v.formato, FORMATS, "reel"));
  const usage = pick<UsageRights>(v.derechos, USAGE, "none");
  const level = pick<UgcLevel>(v.nivel, UGC_LEVELS, "standard");
  const ugc = format === "ugc";
  const followers = parseCount(v.seg);
  const er = parsePercent(v.inter, 10000);
  const ready = ugc || (followers !== null && followers > 0 && er !== null);
  const r = ready ? collabRange({ network, format, followers: followers ?? 0, engagementBp: er ?? 0, usage, ugcLevel: level }) : null;
  const query = toQuery({ red: network, formato: format, seg: ugc ? "" : v.seg, inter: ugc ? "" : v.inter, derechos: usage === "none" ? "" : usage, nivel: ugc ? level : "" });
  useUrlSync(query);
  const tierRange = r?.tier?.ranges[network];

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-start">
      <form className="flex flex-col gap-5 rounded-[1.5rem] border border-border bg-surface p-5 md:p-7" onSubmit={(e) => e.preventDefault()} aria-label="Tu cuenta y la colaboración">
        <Chips label="¿Qué te piden?" name="formato" value={format} options={formatsFor(network)} onChange={set("formato")} />
        {ugc ? (
          <Chips label="Tu experiencia haciendo UGC" name="nivel" value={level} options={UGC_LEVELS} onChange={set("nivel")} />
        ) : (
          <>
            <Chips label="Red" name="red" value={network} options={NETWORKS} onChange={set("red")} />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumField id="seg" label="Seguidores" value={v.seg} onChange={set("seg")} invalid={followers === null} integer placeholder="12.000" />
              <NumField id="inter" label="Interacción media" unit="%" value={v.inter} onChange={set("inter")} invalid={er === null} placeholder="3"
                hint="(Me gusta + comentarios + guardados) ÷ seguidores × 100, de tus últimas publicaciones." />
            </div>
          </>
        )}
        <Chips label="¿Puede la marca usarlo en sus anuncios o su web?" name="derechos" value={usage} options={USAGE} onChange={set("derechos")} />
      </form>

      <section className="rounded-[1.5rem] border border-border bg-surface p-5 md:sticky md:top-24 md:p-7" aria-live="polite" aria-labelledby="res-t">
        <h2 id="res-t" className="text-sm font-medium text-muted">Rango orientativo</h2>
        <p className="mt-1 font-display text-[2.5rem] leading-none tabular-nums">{r ? `${formatEUR(r.lowCents)} – ${formatEUR(r.highCents)}` : "—"}</p>
        <p className="mt-2 text-muted">{r ? "Por pieza, sin IVA. Es un punto de partida para negociar, no una tarifa oficial." : "Pon tus seguidores para empezar."}</p>
        {r && (
          <>
            <h3 className="mt-5 text-sm font-medium">Cómo sale</h3>
            <dl className="ruled mt-1 text-sm">{r.steps.map((s) => <Row key={s.label} label={s.label} value={s.value} />)}</dl>
            {r.tier && tierRange && (
              <p className="mt-4 rounded-xl bg-fill p-3 text-sm">
                Para comparar: en cuentas {r.tier.label.split(" (")[0].toLowerCase()} de {NETWORKS.find((x) => x.id === network)!.label}, Hootsuite da {usd(tierRange[0])}{tierRange[1] ? ` – ${usd(tierRange[1])}` : " o más"} por publicación.
              </p>
            )}
            {r.notes.map((t) => <p key={t} className="mt-3 text-sm text-muted">{t}</p>)}
            <p className="mt-3 text-sm text-muted">{collabAssumptions(network, format)}</p>
          </>
        )}
        <ResultActions campaign="calc-colaboracion" path={`/calculadoras/precio-colaboracion${query ? `?${query}` : ""}`} shareTitle="¿Cuánto cobro por una colaboración?"
          shareText={r ? `Según la calculadora de BiBuru, podría cobrar ${formatEUR(r.lowCents)} – ${formatEUR(r.highCents)} por esta colaboración.` : "Calcula cuánto cobrar por una publicación o un UGC."} />
      </section>
    </div>
  );
}
