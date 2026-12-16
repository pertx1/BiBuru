import "server-only";
import { cache } from "react";
import { getContext } from "@/lib/context";
import { getFeatures } from "@/lib/features-server";
import { mainBusiness } from "@/lib/ruta/service";
import { normalizeTour, startFrom, tourSteps, type TourStep } from "./steps";

/**
 * Tutorial pendiente de esta cuenta (null = no se enseña). El dueño NUNCA lo ve. Estado en `profiles.onboarding`
 * (`tour_done`, `tour_step`), sin migración.
 */
export const getTour = cache(async (): Promise<{ steps: TourStep[]; step: number; run: number } | null> => {
  if ((await getFeatures()).owner) return null;
  const { supabase, userId, workspaceId, timezone } = await getContext();
  const { data } = await supabase.from("profiles").select("onboarding").eq("user_id", userId).maybeSingle();
  const st = normalizeTour(data?.onboarding);
  if (st.done) return null;
  const biz = await mainBusiness({ db: supabase, workspaceId, userId, timezone }).catch(() => null);
  const steps = tourSteps({ start: startFrom(data?.onboarding), kind: biz?.kind ?? null, businessId: biz?.id ?? null });
  return { steps, step: Math.min(st.step, steps.length - 1), run: st.run };
});
