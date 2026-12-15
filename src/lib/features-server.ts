import "server-only";
import { cache } from "react";
import { getContext } from "@/lib/context";
import { featuresFor, type FeatureFlag, type Features } from "@/lib/features";
import { isOwnerEmail } from "@/lib/owner";

/** Funciones de la cuenta de esta petición (una vez por petición; el correo sale del JWT, sin otra llamada). */
export const getFeatures = cache(async (): Promise<Features> => featuresFor({ owner: isOwnerEmail((await getContext()).email) }));

/** Para Server Actions de funciones que solo tiene el dueño: `null` si se puede, o el error para devolver. */
export async function featureDenied(flag: FeatureFlag): Promise<{ ok: false; error: string } | null> {
  return (await getFeatures())[flag] ? null : { ok: false, error: "Esta función no está disponible en tu cuenta" };
}
