/** Reglas puras del conector de IA (sin servidor ni Zod; con tests). */
import { can, type PlanId } from "@/lib/billing/plans";

/** El dueño siempre; el resto, si su plan incluye `aiConnector` (Max). */
export function connectorAllowed(o: { owner: boolean; plan: PlanId }): boolean {
  return o.owner || can(o.plan, "aiConnector");
}

/** Lo que responde cada herramienta cuando la clave existe pero el plan ya no incluye el conector. */
export function lockedMessage(origin: string): string {
  return `Tu plan no incluye el conector de IA. Para seguir usando BiBuru desde tu IA, mira los planes: ${origin}/planes`;
}
