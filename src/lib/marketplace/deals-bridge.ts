import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";

/**
 * Puente con las colaboraciones (`brand_deals`, de Crear › Colaboraciones). Lo llaman: aceptar una solicitud del tablón
 * (colaboración «aceptada» en el espacio de la creadora) y el formulario «Trabaja conmigo» de la página de bio («propuesta»).
 * Por defecto inserta en `brand_deals` con la clave de servicio (sin sesión de la creadora); `registerDealCreator` permite
 * sustituirlo (tests). La referencia («brand_deals:<id>») se guarda en `deal_ref` para no crearla dos veces.
 */
export type DealSeed = {
  source: "marketplace" | "bio";
  /** Espacio y persona del CREADOR (dueña de la colaboración). */
  workspaceId: string;
  userId: string;
  /** «propuesta» desde la bio; «aceptada» desde el marketplace. */
  stage: "proposal" | "accepted";
  brandName: string;
  title: string;
  amountCents: number | null;
  productNote: string | null;
  contactEmail: string | null;
  notes: string | null;
  /** «brand_offer_applications:<id>» o «bio_inquiries:<id>». */
  ref: string;
};
type DealCreator = (admin: AdminClient, seed: DealSeed) => Promise<string | null>;

/** Alta en brand_deals: sin negocio (no suma en las cifras hasta que la creadora lo elija), importe 0 si es solo producto. */
export const insertBrandDeal: DealCreator = async (admin, seed) => {
  const notes = [seed.title, seed.productNote && `Producto: ${seed.productNote}`, seed.notes, seed.source === "marketplace" ? "Desde el tablón de marcas." : "Desde tu link in bio."]
    .filter(Boolean).join("\n\n").slice(0, 2000);
  const { data, error } = await admin.from("brand_deals").insert({
    workspace_id: seed.workspaceId, user_id: seed.userId, brand: seed.brandName.trim().slice(0, 80) || "Marca",
    contact_email: seed.contactEmail?.slice(0, 254) ?? null, amount_cents: Math.max(0, seed.amountCents ?? 0),
    status: seed.stage === "accepted" ? "aceptada" : "propuesta", notes,
  }).select("id").single();
  if (error) throw new Error(error.message);
  return `brand_deals:${data.id}`;
};

let creator: DealCreator | null = insertBrandDeal;
export function registerDealCreator(fn: DealCreator) { creator = fn; }

/** Crea la colaboración; devuelve su referencia («tabla:id») o null. Nunca lanza. */
export async function createDealFrom(admin: AdminClient, seed: DealSeed): Promise<string | null> {
  if (!creator) return null;
  try { return await creator(admin, seed); } catch (e) {
    console.error("[deals] puente:", e instanceof Error ? e.message : e);
    return null;
  }
}
