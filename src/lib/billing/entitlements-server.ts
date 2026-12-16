import "server-only";
import { cache } from "react";
import { isOwner } from "@/lib/owner-server";
import { can, limitsFor, type PaidFeature, type PlanId, type PlanLimits } from "./plans";

export type Entitlements = {
  plan: PlanId;
  /** Plan efectivo durante una prueba (p. ej. «max» en la prueba de quien empieza de cero). */
  owner: boolean;
  trialing: boolean;
  /** Ver anuncios (solo el plan gratis sin prueba). */
  showAds: boolean;
  limits: PlanLimits;
  can: (f: PaidFeature) => boolean;
};

/**
 * Qué puede usar la cuenta actual. CONTRATO COMÚN: la firma no cambia.
 * Implementación provisional: dueño = Max; resto = Gratis. La rama de facturación la sustituye por la lectura real
 * (suscripción, prueba de quien empieza de cero y mes gratis de afiliado).
 */
export const getEntitlements = cache(async (): Promise<Entitlements> => {
  const owner = await isOwner();
  const plan: PlanId = owner ? "max" : "free";
  return { plan, owner, trialing: false, showAds: !owner && plan === "free", limits: limitsFor(plan), can: (f) => can(plan, f) };
});
