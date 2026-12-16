/**
 * Estudio IA · lo que llega al navegador (tipos y textos puros, sin Zod: los importan componentes de cliente).
 */
import type { Aspect, PriceUnit, StudioKind } from "./catalog";

export type StudioModelView = {
  id: string; kind: StudioKind; label: string; description: string; unit: PriceUnit;
  creditsPerUnit: number; centsPerUnit: number; durations: number[]; aspects: Aspect[];
  acceptsRef: boolean; needsRef: boolean;
  /** Créditos por imagen (o por segundo de vídeo) en cada formato. */
  aspectCredits: Partial<Record<Aspect, number>>;
};
export type StudioPack = { priceCents: number; credits: number };
export type GenerationStatus = "queued" | "running" | "done" | "failed" | "blocked";
export type StudioGeneration = {
  id: string; model: string; kind: StudioKind; prompt: string; aspect: Aspect; duration: number | null; credits: number;
  status: GenerationStatus; error: string | null; refunded: boolean; viewUrl: string | null; downloadUrl: string | null;
  expiresAt: string | null; createdAt: string; postId: string | null;
};
export type StudioMove = { id: string; kind: "topup" | "spend" | "refund" | "gift" | "adjust"; credits: number; balanceAfter: number; amountCents: number | null; note: string | null; createdAt: string };

export const STATUS_LABEL: Record<GenerationStatus, string> = {
  queued: "En cola", running: "Generando", done: "Listo", failed: "Falló", blocked: "Rechazado",
};
export const MOVE_LABEL: Record<StudioMove["kind"], string> = {
  topup: "Recarga", spend: "Generación", refund: "Devolución", gift: "Regalo", adjust: "Ajuste",
};
export const isPending = (s: GenerationStatus) => s === "queued" || s === "running";

/** Créditos de una generación con lo elegido en el formulario. */
export function creditsFor(m: StudioModelView, aspect: Aspect, duration: number | null): number {
  const per = m.aspectCredits[aspect] ?? m.creditsPerUnit;
  return m.kind === "video" ? per * (duration ?? m.durations[0] ?? 1) : per;
}

/** Datos de /estudio (los calcula el servidor en `loadStudioPage`). */
export type StudioPageData = {
  configured: boolean; balance: number; models: StudioModelView[]; packs: StudioPack[]; generations: StudioGeneration[]; moves: StudioMove[];
};
