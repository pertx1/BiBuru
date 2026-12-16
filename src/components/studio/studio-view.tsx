"use client";

import { Clapperboard, Download, ImageIcon, ImagePlus, Loader2, Plus, Send, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { generateAction, pollMine, startTopupAction, uploadReferenceAction, toPostAction } from "@/app/(app)/estudio/actions";
import { EmptyState } from "@/components/empty/empty-state";
import { UpgradeCta } from "@/components/launch/upgrade-cta";
import { Buru } from "@/components/onboarding/buru";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { SaveButton } from "@/components/ui/save-button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { ASPECT_LABEL, type Aspect, type StudioKind } from "@/lib/ai-studio/catalog";
import { creditsText, eurosText } from "@/lib/ai-studio/pricing";
import { creditsFor, isPending, MOVE_LABEL, STATUS_LABEL, type StudioGeneration, type StudioModelView, type StudioPack, type StudioPageData } from "@/lib/ai-studio/view-types";
import type { Phase } from "@/lib/launch/phase";
import { cn } from "@/lib/utils";

const chip = "press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9";
const chipOn = "border-accent bg-accent text-accent-foreground";
const card = "rounded-[20px] border border-border bg-surface p-4";
const dateTime = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" });

/** Precio de referencia de un crédito (pack del medio) para enseñar equivalencias en € honestas. */
function centsPerCredit(packs: StudioPack[]): number {
  if (!packs.length) return 0;
  const ref = packs[Math.floor((packs.length - 1) / 2)];
  return ref.priceCents / ref.credits;
}

/** Reduce la foto en el navegador (máx. 1.536 px, JPEG): sube rápido y cabe en el límite. */
async function shrinkImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1536 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("No se pudo leer la imagen"))), "image/jpeg", 0.88));
}

export function StudioView({ data, phase, recarga }: { data: StudioPageData; phase: Phase; recarga: "ok" | "cancelada" | null }) {
  const router = useRouter();
  const toast = useToast();
  const [kind, setKind] = useState<StudioKind>(data.models.some((m) => m.kind === "image") ? "image" : "video");
  const models = data.models.filter((m) => m.kind === kind);
  const [modelId, setModelId] = useState<string>(models[0]?.id ?? "");
  const model = models.find((m) => m.id === modelId) ?? models[0] ?? null;
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState<number | null>(null);
  const [prompt, setPrompt] = useState("");
  const [refFile, setRefFile] = useState<File | null>(null);
  const [refPreview, setRefPreview] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [topup, setTopup] = useState(recarga === "ok");
  const fileRef = useRef<HTMLInputElement>(null);
  const cpc = centsPerCredit(data.packs);

  const effAspect: Aspect = model?.aspects.includes(aspect) ? aspect : (model?.aspects[0] ?? "9:16");
  const effDuration = model?.kind === "video" ? (duration && model.durations.includes(duration) ? duration : model.durations[0] ?? null) : null;
  const cost = model ? creditsFor(model, effAspect, effDuration) : 0;
  const short = cost > data.balance;
  const withRef = !!model?.acceptsRef && !!refFile;

  // Galería que se refresca sola mientras haya algo en marcha.
  const anyPending = data.generations.some((g) => isPending(g.status));
  useEffect(() => {
    if (!anyPending) return;
    let stop = false;
    const tick = async () => {
      if (stop || document.hidden) return;
      try { await pollMine(); } catch { /* sin red: se reintenta */ }
      if (!stop) router.refresh();
    };
    const t = setInterval(tick, 4000);
    return () => { stop = true; clearInterval(t); };
  }, [anyPending, router]);

  useEffect(() => {
    if (recarga === "ok") toast({ message: "Pago recibido. Los créditos aparecen en cuanto Stripe lo confirme." });
    if (recarga === "cancelada") toast({ message: "Recarga cancelada: no se ha cobrado nada." });
  }, [recarga, toast]);

  const pickKind = (k: StudioKind) => {
    setKind(k);
    setModelId(data.models.find((m) => m.kind === k)?.id ?? "");
    setError(null);
  };
  const pickFile = (f: File | null) => {
    if (refPreview) URL.revokeObjectURL(refPreview);
    setRefFile(f);
    setRefPreview(f ? URL.createObjectURL(f) : null);
    setConsent(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!model) return;
    setError(null);
    if (model.needsRef && !refFile) { setError("Este modelo anima una imagen: elige una foto de partida."); return; }
    if (withRef && !consent) { setError("Marca la casilla: la foto es tuya o tienes permiso de quien sale."); return; }
    start(async () => {
      let refPath: string | null = null;
      if (withRef && refFile) {
        try {
          const blob = await shrinkImage(refFile);
          const fd = new FormData();
          fd.append("file", new File([blob], "referencia.jpg", { type: "image/jpeg" }));
          const up = await uploadReferenceAction(fd);
          if (!up.ok) { setError(up.error); return; }
          refPath = up.path;
        } catch { setError("No se pudo leer la imagen"); return; }
      }
      const r = await generateAction({ modelId: model.id, prompt, aspect: effAspect, duration: effDuration, refPath, refConsent: withRef && consent });
      if (!r.ok) {
        setError(r.error);
        if (r.code === "credits") setTopup(true);
        return;
      }
      toast({ message: `En marcha: ${creditsText(r.credits)}. Si falla, te los devolvemos.` });
      setPrompt("");
      pickFile(null);
      router.refresh();
    });
  };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {/* Saldo y recarga */}
      <section aria-labelledby="st-balance" className={cn(card, "flex flex-wrap items-center justify-between gap-3")}>
        <div>
          <p id="st-balance" className="text-sm font-medium text-muted">Tu saldo</p>
          <p className="font-display text-[2rem] leading-tight" data-testid="studio-balance">{creditsText(data.balance)}</p>
          {cpc > 0 && <p className="text-xs text-muted">≈ {eurosText(data.balance * cpc)} al precio del pack de {eurosText(data.packs[Math.floor((data.packs.length - 1) / 2)].priceCents)}</p>}
        </div>
        <Button onClick={() => setTopup(true)}><Plus className="size-4" aria-hidden /> Recargar</Button>
      </section>

      {/* Crear */}
      <form onSubmit={submit} className={cn(card, "flex flex-col gap-4")} aria-label="Generar con IA">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Qué quieres crear">
          {(["image", "video"] as StudioKind[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => pickKind(k)} disabled={!data.models.some((m) => m.kind === k)}
              className={cn(chip, "justify-center", kind === k && chipOn)}>
              {k === "image" ? <ImageIcon className="size-4" aria-hidden /> : <Clapperboard className="size-4" aria-hidden />}{k === "image" ? "Imagen" : "Vídeo"}
            </button>
          ))}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-medium">Modelo</legend>
          {models.map((m) => <ModelOption key={m.id} m={m} on={model?.id === m.id} cpc={cpc} onPick={() => setModelId(m.id)} />)}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="st-prompt" className="text-sm font-medium">{model?.needsRef ? "Qué movimiento quieres" : "Qué quieres ver"}</label>
          <Textarea id="st-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1500} required minLength={3}
            placeholder={kind === "image" ? "Una taza de cerámica azul sobre una mesa de madera, luz de mañana, foto de producto" : "La cámara se acerca despacio a una taza humeante, luz cálida"} />
          <p className="text-xs text-muted">Nada de desnudos, menores, violencia ni caras de otras personas: se rechaza sin gastar créditos.</p>
        </div>

        {model && (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium">Formato</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Formato">
              {model.aspects.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={effAspect === a} onClick={() => setAspect(a)} className={cn(chip, effAspect === a && chipOn)}>{ASPECT_LABEL[a]}</button>
              ))}
            </div>
          </div>
        )}

        {model?.kind === "video" && (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium">Duración</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Duración">
              {model.durations.map((d) => (
                <button key={d} type="button" role="radio" aria-checked={effDuration === d} onClick={() => setDuration(d)} className={cn(chip, effDuration === d && chipOn)}>{d} s</button>
              ))}
            </div>
          </div>
        )}

        {model?.acceptsRef && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">{model.needsRef ? "Foto de partida" : "Foto de partida (opcional)"}</p>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="st-ref" data-testid="studio-ref"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
            {refPreview ? (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={refPreview} alt="Foto de partida elegida" className="size-16 rounded-xl object-cover" />
                <Button type="button" variant="secondary" onClick={() => { pickFile(null); if (fileRef.current) fileRef.current.value = ""; }}><X className="size-4" aria-hidden /> Quitar</Button>
              </div>
            ) : (
              <label htmlFor="st-ref" className={cn(chip, "cursor-pointer self-start")}><ImagePlus className="size-4" aria-hidden /> Elegir foto</label>
            )}
            {refFile && (
              <label className="flex min-h-11 items-start gap-3 rounded-xl border border-border bg-surface-2 p-3 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0" required data-testid="studio-consent" />
                <span>Si sale una persona, <strong>soy yo o tengo su permiso</strong>. No subo fotos de otras personas sin permiso ni de menores.</span>
              </label>
            )}
          </div>
        )}

        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <SaveButton pending={pending} pendingLabel="Enviando…" disabled={!model || pending} className="min-h-12 w-full">
          <Send className="size-4" aria-hidden /> Generar · {creditsText(cost)}{cpc > 0 && <span className="opacity-80">(≈ {eurosText(cost * cpc)})</span>}
        </SaveButton>
        {short && <p className="-mt-2 text-center text-sm text-muted">Te faltan {creditsText(cost - data.balance)}. <button type="button" className="font-semibold text-[var(--accent-text)] underline" onClick={() => setTopup(true)}>Recargar</button></p>}
        <p className="-mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted"><ShieldCheck className="size-3.5" aria-hidden /> Si falla o se rechaza, los créditos vuelven solos. Lo generado se guarda {30} días.</p>
      </form>

      {/* Galería */}
      <section aria-labelledby="st-gallery" className="flex flex-col gap-3">
        <h2 id="st-gallery" className="font-display text-[1.375rem]">Lo que has creado</h2>
        {data.generations.length === 0 ? (
          <EmptyState size="inline" buru="breathe" title="Aún no has" highlight="creado nada" text="Escribe qué quieres ver y pulsa Generar. Aparecerá aquí en unos segundos (los vídeos tardan unos minutos)." />
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {data.generations.map((g) => <GenerationCard key={g.id} g={g} />)}
          </ul>
        )}
      </section>

      {/* Movimientos */}
      {data.moves.length > 0 && (
        <details className={cn(card, "group")}>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold">Movimientos de créditos <span className="text-muted group-open:hidden">Ver</span></summary>
          <ul className="mt-2 divide-y divide-border">
            {data.moves.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0"><span className="font-medium">{MOVE_LABEL[m.kind]}</span>{m.note ? <span className="text-muted"> · {m.note}</span> : null}<br /><span className="text-xs text-muted">{dateTime(m.createdAt)}{m.amountCents ? ` · ${eurosText(m.amountCents)}` : ""}</span></span>
                <span className={cn("num shrink-0 font-semibold", m.credits > 0 ? "text-[var(--good)]" : "text-foreground")}>{m.credits > 0 ? "+" : "−"}{Math.abs(m.credits)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Sheet open={topup} onClose={() => setTopup(false)} title="Recargar créditos">
        <TopupSheet packs={data.packs} models={data.models} phase={phase} />
      </Sheet>
    </div>
  );
}

function ModelOption({ m, on, cpc, onPick }: { m: StudioModelView; on: boolean; cpc: number; onPick: () => void }) {
  const unit = m.kind === "video" ? "/s" : "/imagen";
  const minCredits = Math.min(...m.aspects.map((a) => m.aspectCredits[a] ?? m.creditsPerUnit));
  return (
    <label className={cn("press flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-2 p-3", on && "border-accent ring-2 ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]")}>
      <input type="radio" name="st-model" checked={on} onChange={onPick} className="mt-1 size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="font-semibold">{m.label}</span>
          <span className="num text-sm font-semibold">{minCredits} cr{unit}{cpc > 0 && <span className="font-normal text-muted"> ≈ {eurosText(minCredits * cpc)}</span>}</span>
        </span>
        <span className="block text-sm text-muted">{m.description}</span>
      </span>
    </label>
  );
}

function GenerationCard({ g }: { g: StudioGeneration }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const ratio = g.aspect === "9:16" ? "aspect-[9/16]" : g.aspect === "16:9" ? "aspect-video" : "aspect-square";
  const toPost = () => start(async () => {
    const r = await toPostAction(g.id);
    if (!r.ok) { toast({ message: r.error }); return; }
    toast({ message: "Borrador creado en Redes (con el aviso «Generado con IA»)." });
    router.push(`/redes/publicar/${r.postId}`);
  });
  return (
    <li className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-surface" data-status={g.status}>
      <div className={cn("relative grid place-items-center bg-fill", ratio, "max-h-80 w-full")}>
        {g.status === "done" && g.viewUrl ? (
          g.kind === "video"
            ? <video src={g.viewUrl} controls playsInline preload="metadata" className="size-full object-cover" aria-label={`Vídeo generado: ${g.prompt}`} />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={g.viewUrl} alt={`Imagen generada: ${g.prompt}`} loading="lazy" className="size-full object-cover" />
        ) : isPending(g.status) ? (
          <div className="flex flex-col items-center gap-2 p-3 text-center"><Buru size={56} mood="think" /><span className="text-xs text-muted">{g.kind === "video" ? "Los vídeos tardan unos minutos" : "Unos segundos…"}</span></div>
        ) : g.status === "done" ? (
          <span className="p-3 text-center text-xs text-muted">Caducado (se guarda 30 días)</span>
        ) : (
          <span className="p-3 text-center text-xs text-muted">{g.error ?? "No salió"}{g.refunded ? ` · ${g.credits} créditos devueltos` : ""}</span>
        )}
        <span className={cn("absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
          g.status === "done" ? "bg-[var(--good)] text-white" : isPending(g.status) ? "bg-accent text-accent-foreground" : "bg-bad text-white")}>
          {isPending(g.status) && <Loader2 className="size-3 animate-spin" aria-hidden />}{STATUS_LABEL[g.status]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="line-clamp-2 text-sm">{g.prompt}</p>
        <p className="text-xs text-muted">{g.model} · {g.credits} cr · {dateOnly(g.createdAt)}{g.status === "done" && g.expiresAt ? ` · hasta el ${dateOnly(g.expiresAt)}` : ""}</p>
        {g.status === "done" && g.viewUrl && (
          <div className="mt-auto flex flex-col gap-2">
            {g.postId
              ? <Link href={`/redes/publicar/${g.postId}`} className={cn(chip, "justify-center")}>Ver borrador</Link>
              : <button type="button" onClick={toPost} disabled={busy} className={cn(chip, "justify-center")}>{busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}Usar en una publicación</button>}
            {g.downloadUrl && <a href={g.downloadUrl} className={cn(chip, "justify-center")} download><Download className="size-4" aria-hidden />Descargar</a>}
            <p className="text-center text-[11px] text-muted">Generado con IA</p>
          </div>
        )}
      </div>
    </li>
  );
}

/** Packs de recarga. Lanzado: pago único en Stripe. Prelanzamiento: lista de espera (como el resto de botones de pago). */
function TopupSheet({ packs, models, phase }: { packs: StudioPack[]; models: StudioModelView[]; phase: Phase }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const img = useMemo(() => models.filter((m) => m.kind === "image").sort((a, b) => b.creditsPerUnit - a.creditsPerUnit)[0], [models]);
  const vid = useMemo(() => models.filter((m) => m.kind === "video").sort((a, b) => a.creditsPerUnit - b.creditsPerUnit)[0], [models]);
  const pay = async (price: number) => {
    setBusy(price);
    const r = await startTopupAction(price);
    if (!r.ok) { toast({ message: r.error }); setBusy(null); return; }
    window.location.assign(r.url);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">Pago único, sin suscripción. Los créditos no caducan. No se devuelven salvo que una generación falle (entonces vuelven solos).</p>
      <ul className="flex flex-col gap-2">
        {packs.map((p) => (
          <li key={p.priceCents} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 p-3">
            <span className="min-w-0">
              <span className="block font-semibold">{creditsText(p.credits)}</span>
              <span className="block text-xs text-muted">
                {img ? `≈ ${Math.floor(p.credits / (img.aspectCredits["9:16"] ?? img.creditsPerUnit))} imágenes de ${img.label}` : ""}
                {img && vid ? " · " : ""}
                {vid ? `≈ ${Math.floor(p.credits / vid.creditsPerUnit)} s de vídeo con ${vid.label}` : ""}
              </span>
            </span>
            {phase === "live" && (
              <Button onClick={() => pay(p.priceCents)} disabled={busy !== null} className="shrink-0">
                {busy === p.priceCents ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}{eurosText(p.priceCents)}
              </Button>
            )}
            {phase !== "live" && <span className="num shrink-0 font-semibold">{eurosText(p.priceCents)}</span>}
          </li>
        ))}
      </ul>
      {phase === "prelaunch" && <UpgradeCta page />}
      {phase === "off" && <p className="text-sm font-semibold">Las recargas llegan con el lanzamiento.</p>}
      <p className="text-xs text-muted">IVA incluido. Al pagar aceptas las <Link href="/terminos#estudio" className="underline">condiciones del Estudio IA</Link>.</p>
    </div>
  );
}
