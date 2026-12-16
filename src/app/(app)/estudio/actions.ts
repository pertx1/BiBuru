"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getBilling } from "@/lib/billing/entitlements-server";
import { createTopupCheckout } from "@/lib/billing/stripe";
import { getContext } from "@/lib/context";
import { canCharge } from "@/lib/launch/server";
import { ASPECTS, sniffMime } from "@/lib/ai-studio/catalog";
import { packQuotes } from "@/lib/ai-studio/pricing";
import { generationToDraft, loadSettings, pollPending, startGeneration, uploadReference } from "@/lib/ai-studio/service";
import { createAdminClient } from "@/lib/supabase/admin";

const uuid = z.uuid();
const MAX_REF_BYTES = 3_800_000;

const generateSchema = z.object({
  modelId: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/),
  prompt: z.string().trim().min(3, "Describe qué quieres (mínimo 3 letras)").max(1500, "Máximo 1.500 caracteres"),
  aspect: z.enum(ASPECTS as [string, ...string[]]),
  duration: z.number().int().min(1).max(30).nullable(),
  refPath: z.string().max(300).nullable(),
  refConsent: z.boolean(),
});

export type GenerateState = { ok: true; id: string; credits: number } | { ok: false; error: string; code?: string };

/** Lanza una imagen o un vídeo: comprueba el texto, reserva los créditos y lo manda a la cola del proveedor. */
export async function generateAction(input: z.input<typeof generateSchema>): Promise<GenerateState> {
  const p = generateSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa los datos" };
  const { userId, workspaceId } = await getContext();
  const r = await startGeneration(createAdminClient(), { userId, workspaceId, ...p.data, aspect: p.data.aspect as (typeof ASPECTS)[number] });
  revalidatePath("/estudio");
  return r;
}

/** La galería se refresca sola: recoge lo pendiente de esta persona y dice cuántas siguen en marcha. */
export async function pollMine(): Promise<{ pending: number; changed: number }> {
  const { userId } = await getContext();
  const r = await pollPending(createAdminClient(), { userId, limit: 5 });
  const left = r.checked - r.done - r.failed;
  if (r.done || r.failed) revalidatePath("/estudio");
  return { pending: left, changed: r.done + r.failed };
}

/**
 * Imagen de referencia (imagen → vídeo): solo un archivo subido por la persona (JPG, PNG o WebP, máx. ~3,8 MB; el navegador
 * la reduce antes). Se comprueba por sus bytes y va a SU carpeta del bucket privado. Nada de enlaces de fuera.
 */
export async function uploadReferenceAction(form: FormData): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) return { ok: false, error: "Elige una imagen" };
  if (file.size > MAX_REF_BYTES) return { ok: false, error: "La imagen es demasiado grande" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(bytes);
  if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") return { ok: false, error: "Solo JPG, PNG o WebP" };
  const { userId, workspaceId } = await getContext();
  try {
    return { ok: true, path: await uploadReference(createAdminClient(), { userId, workspaceId, bytes, mime }) };
  } catch (e) {
    console.error("[estudio] referencia:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo subir la imagen" };
  }
}

/** «Usar en una publicación»: crea el borrador de Redes con el archivo y devuelve su id. */
export async function toPostAction(id: string): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { userId, workspaceId } = await getContext();
  const r = await generationToDraft(createAdminClient(), { userId, workspaceId, id });
  if (r.ok) { revalidatePath("/estudio"); revalidatePath("/redes"); revalidatePath("/calendario"); }
  return r;
}

/** Recargar: pago único en Stripe Checkout. Solo con la facturación lanzada (en prelanzamiento, la lista de espera). */
export async function startTopupAction(priceCents: number): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!Number.isInteger(priceCents)) return { ok: false, error: "Pack no válido" };
  if (!(await canCharge())) return { ok: false, error: "Las recargas llegan con el lanzamiento." };
  const { userId, email } = await getContext();
  const admin = createAdminClient();
  const pack = packQuotes(await loadSettings(admin)).find((q) => q.priceCents === priceCents);
  if (!pack) return { ok: false, error: "Pack no válido" };
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "bi-buru.vercel.app"}`;
  try {
    const billing = await getBilling();
    const url = await createTopupCheckout({ userId, email, customerId: billing.stripeCustomerId, packCents: pack.priceCents, credits: pack.credits, origin });
    return { ok: true, url };
  } catch (e) {
    console.error("[estudio] recarga:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo abrir el pago. Inténtalo de nuevo." };
  }
}
