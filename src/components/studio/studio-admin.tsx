"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { giftMyselfAction, saveModelAction, saveStudioSettingsAction } from "@/app/(app)/estudio/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SaveButton } from "@/components/ui/save-button";
import { useToast } from "@/components/ui/toast";
import { ASPECTS, type Aspect, type StudioModel } from "@/lib/ai-studio/catalog";
import { eurosText, type PackQuote, type StudioSettings } from "@/lib/ai-studio/pricing";
import { cn } from "@/lib/utils";

type AdminModel = StudioModel & { supported: boolean; unitEurMicro: number; credits: number };
const card = "rounded-[20px] border border-border bg-surface p-4";
const num = (v: string) => Number(v.replace(",", "."));
const UNIT: Record<StudioModel["unit"], string> = { image: "imagen", megapixel: "megapíxel", second: "segundo" };

export function StudioAdmin({ configured, settings, packs, monthCents, capCents, doneCount, models }: {
  configured: boolean; settings: StudioSettings; packs: PackQuote[]; monthCents: number; capCents: number; doneCount: number; models: AdminModel[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [s, setS] = useState({
    usdEur: String(settings.usdEurPpm / 1_000_000).replace(".", ","), creditValueCents: String(settings.creditValueMicro / 10_000).replace(".", ","),
    stripePercent: String(settings.stripePercentBp / 100).replace(".", ","), stripeFixedCents: String(settings.stripeFixedCents),
    vatPercent: String(settings.vatBp / 100).replace(".", ","), bufferPercent: String(settings.bufferBp / 100).replace(".", ","),
    minProfitCents: String(settings.minProfitCents), maxProfitCents: String(settings.maxProfitCents), packs: settings.packs.map((p) => (p / 100).toFixed(2).replace(".", ",")).join(" · "),
  });
  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveStudioSettingsAction({
        usdEur: num(s.usdEur), creditValueCents: num(s.creditValueCents), stripePercent: num(s.stripePercent), stripeFixedCents: Math.round(num(s.stripeFixedCents)),
        vatPercent: num(s.vatPercent), bufferPercent: num(s.bufferPercent), minProfitCents: Math.round(num(s.minProfitCents)), maxProfitCents: Math.round(num(s.maxProfitCents)),
        packs: s.packs.split(/[·;\s]+/).filter(Boolean).map((p) => Math.round(num(p) * 100)),
      });
      toast({ message: r.ok ? "Ajustes guardados" : r.error });
      if (r.ok) router.refresh();
    });
  };
  const field = (k: keyof typeof s, label: string, hint?: string) => (
    <label className="flex flex-col gap-1 text-sm"><span className="font-medium">{label}</span>
      <Input inputMode="decimal" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
  const pct = capCents > 0 ? Math.min(100, Math.round((monthCents / capCents) * 100)) : 0;

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <section className={cn(card, "grid gap-3 sm:grid-cols-3")} aria-label="Gasto del mes">
        <div><p className="text-sm text-muted">Gasto en fal.ai este mes</p><p className="font-display text-2xl">{eurosText(monthCents)}</p></div>
        <div><p className="text-sm text-muted">Tope global (AI_STUDIO_GLOBAL_MONTHLY_CENTS)</p><p className="font-display text-2xl">{capCents > 0 ? eurosText(capCents) : "Sin tope"}</p>
          {capCents > 0 && <div className="mt-1 h-2 overflow-hidden rounded-full bg-fill"><div className={cn("h-full rounded-full", pct >= 90 ? "bg-bad" : "bg-accent-strong")} style={{ width: `${pct}%` }} /></div>}</div>
        <div><p className="text-sm text-muted">Generaciones hechas</p><p className="font-display text-2xl">{doneCount.toLocaleString("es-ES")}</p>
          <p className={cn("text-xs", configured ? "text-[var(--good)]" : "text-bad")}>{configured ? "FAL_KEY configurada" : "Falta FAL_KEY: la sección dice «Muy pronto»"}</p></div>
      </section>

      <section className={card} aria-labelledby="sa-packs">
        <h2 id="sa-packs" className="mb-2 font-semibold">Margen por recarga</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-muted"><tr><th className="py-1">Pack</th><th>Créditos</th><th>IVA</th><th>Stripe</th><th>Neto</th><th>Coste IA</th><th>Beneficio</th><th>Si sube {settings.bufferBp / 100} %</th></tr></thead>
            <tbody className="num">
              {packs.map((p) => (
                <tr key={p.priceCents} className="border-t border-border">
                  <td className="py-1.5 font-semibold">{eurosText(p.priceCents)}</td><td>{p.credits}</td><td>{eurosText(p.vatCents)}</td><td>{eurosText(p.feeCents)}</td>
                  <td>{eurosText(p.netCents)}</td><td>{eurosText(p.providerCents)}</td>
                  <td className={cn("font-semibold", p.profitCents < settings.minProfitCents ? "text-bad" : "text-[var(--good)]")}>{eurosText(p.profitCents)}</td><td>{eurosText(p.worstProfitCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">Beneficio = precio − IVA − Stripe − coste del proveedor si se gastan todos los créditos. Los créditos de regalo de los planes salen del margen de la suscripción.</p>
      </section>

      <form onSubmit={saveSettings} className={cn(card, "flex flex-col gap-3")} aria-labelledby="sa-settings">
        <h2 id="sa-settings" className="font-semibold">Ajustes</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {field("usdEur", "€ por cada $", "Tipo de cambio (mejor pecar de alto)")}
          {field("creditValueCents", "Coste que cubre 1 crédito (céntimos)")}
          {field("packs", "Packs (€)", "Separados por «·»")}
          {field("stripePercent", "Stripe %")}
          {field("stripeFixedCents", "Stripe fijo (céntimos)")}
          {field("vatPercent", "IVA %")}
          {field("bufferPercent", "Colchón %", "Por si el proveedor sube precios")}
          {field("minProfitCents", "Beneficio mínimo (céntimos)")}
          {field("maxProfitCents", "Beneficio máximo (céntimos)")}
        </div>
        <SaveButton pending={pending} className="self-start">Guardar ajustes</SaveButton>
      </form>

      <section className="flex flex-col gap-3" aria-labelledby="sa-models">
        <h2 id="sa-models" className="font-semibold">Modelos</h2>
        {models.map((m) => <ModelRow key={m.id} m={m} />)}
      </section>

      <GiftMyself />
    </div>
  );
}

function ModelRow({ m }: { m: AdminModel }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [v, setV] = useState({
    label: m.label, description: m.description, usd: m.usdMicroPerUnit == null ? "" : String(m.usdMicroPerUnit / 1_000_000).replace(".", ","),
    credits: m.creditsPerUnit == null ? "" : String(m.creditsPerUnit), durations: m.durations.join(", "), aspects: m.aspects as Aspect[], active: m.active, note: m.note ?? "",
  });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveModelAction({
        id: m.id, label: v.label, description: v.description, usdPerUnit: v.usd.trim() ? num(v.usd) : null, creditsPerUnit: v.credits.trim() ? Math.round(num(v.credits)) : null,
        durations: v.durations.split(/[,\s]+/).filter(Boolean).map((d) => Math.round(num(d))), aspects: v.aspects, active: v.active, note: v.note.trim() || null,
      });
      toast({ message: r.ok ? `${v.label}: guardado` : r.error });
      if (r.ok) router.refresh();
    });
  };
  return (
    <form onSubmit={save} className={cn(card, "flex flex-col gap-2")} aria-label={m.label} data-model={m.id}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{m.label} <span className="text-xs font-normal text-muted">{m.kind === "video" ? "vídeo" : "imagen"} · {m.endpoint ?? m.endpointI2v}</span></p>
        <p className="num text-sm">{m.usdMicroPerUnit == null ? "sin precio" : `${(m.usdMicroPerUnit / 1_000_000).toLocaleString("es-ES", { maximumFractionDigits: 4 })} $ / ${UNIT[m.unit]} → ${m.credits} cr`}</p>
      </div>
      <p className="text-xs text-muted">Consultado: {m.priceCheckedOn ? m.priceCheckedOn.split("-").reverse().join("/") : "—"}{m.priceSource ? <> · <a href={m.priceSource} className="underline" target="_blank" rel="noreferrer">fuente</a></> : null}{!m.supported ? " · formato de petición sin comprobar (no se puede activar)" : ""}</p>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs">Nombre<Input value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-xs">$ por {UNIT[m.unit]}<Input inputMode="decimal" value={v.usd} onChange={(e) => setV({ ...v, usd: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-xs">Créditos fijos (vacío = auto)<Input inputMode="numeric" value={v.credits} onChange={(e) => setV({ ...v, credits: e.target.value })} /></label>
        {m.kind === "video" && <label className="flex flex-col gap-1 text-xs">Duraciones (s)<Input value={v.durations} onChange={(e) => setV({ ...v, durations: e.target.value })} /></label>}
      </div>
      <label className="flex flex-col gap-1 text-xs">Nota<Input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></label>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {ASPECTS.map((a) => (
          <label key={a} className="flex min-h-11 items-center gap-1.5 md:min-h-0"><input type="checkbox" checked={v.aspects.includes(a)} onChange={(e) => setV({ ...v, aspects: e.target.checked ? [...v.aspects, a] : v.aspects.filter((x) => x !== a) })} />{a}</label>
        ))}
        <label className="flex min-h-11 items-center gap-1.5 font-semibold md:min-h-0"><input type="checkbox" checked={v.active} disabled={!m.supported} onChange={(e) => setV({ ...v, active: e.target.checked })} />Activo</label>
        <SaveButton pending={pending} variant="secondary" className="ml-auto">Guardar</SaveButton>
      </div>
    </form>
  );
}

function GiftMyself() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <section className={cn(card, "flex flex-wrap items-center justify-between gap-3")}>
      <p className="text-sm">Créditos de prueba para ti (se apuntan como regalo; cuestan dinero real al generar).</p>
      <Button variant="secondary" disabled={pending} onClick={() => start(async () => { const r = await giftMyselfAction(200); toast({ message: r.ok ? "200 créditos añadidos" : r.error }); if (r.ok) router.refresh(); })}>
        Darme 200 créditos
      </Button>
    </section>
  );
}
