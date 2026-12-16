import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";

/**
 * Puente con las colaboraciones (`brand_deals`, de la rama de Colaboraciones, hecha en paralelo: aquí no se ve su esquema).
 * Lo llaman: aceptar una solicitud del marketplace (colaboración en el espacio del creador) y el formulario «Trabaja conmigo»
 * de la página de bio (colaboración en estado «propuesta»). Mientras nadie registre la función, no se crea nada y la
 * información queda en `brand_offer_applications` / `bio_inquiries` (que la app ya enseña).
 *
 * TODO(al juntar con Colaboraciones): en su módulo de servidor, llamar una vez a
 *   registerDealCreator(async (admin, seed) => { insert en brand_deals …; return `brand_deals:${id}` })
 * e importarlo desde src/app/(app)/ofertas/actions.ts y src/app/api/bio/contacto/route.ts (como `registerSocialHooks`).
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

let creator: DealCreator | null = null;
export function registerDealCreator(fn: DealCreator) { creator = fn; }

/** Crea la colaboración si hay puente; devuelve su referencia («tabla:id») o null. Nunca lanza. */
export async function createDealFrom(admin: AdminClient, seed: DealSeed): Promise<string | null> {
  if (!creator) return null;
  try { return await creator(admin, seed); } catch (e) {
    console.error("[deals] puente:", e instanceof Error ? e.message : e);
    return null;
  }
}
