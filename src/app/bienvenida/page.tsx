import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { todayISO } from "@/lib/dates";
import { isOwner } from "@/lib/owner-server";
import { AGE_RANGE_IDS, HEARD_FROM_IDS, START_IDS, STATEMENT_IDS, STAGE_IDS, USE_CASE_IDS, type AgeRange, type HeardFrom, type StartPoint, type StatementId, type UseCase } from "@/lib/onboarding/catalog";
import { normalizeQuietDays, STEPS, type Step } from "@/lib/onboarding/plan";
import { Onboarding, type Initial } from "@/components/onboarding/onboarding";

export const metadata: Metadata = { title: "Bienvenida" };

/** Bienvenida de las cuentas nuevas (una pregunta por pantalla). Las cuentas que ya la hicieron van a Inicio. */
export default async function WelcomePage() {
  const { supabase, userId, onboarded } = await getContext();
  if (onboarded) redirect("/");
  const { data } = await supabase.from("profiles").select("display_name, use_cases, onboarding, onboarding_step, daily_digest_time, quiet_hours_start, quiet_hours_end, quiet_days, age_range, heard_from, heard_from_other").eq("user_id", userId).maybeSingle();

  // Lo guardado a medias se relee con cuidado (nunca se confía en el jsonb).
  const saved = (data?.onboarding && typeof data.onboarding === "object" && !Array.isArray(data.onboarding) ? data.onboarding : {}) as Record<string, unknown>;
  const statements: Partial<Record<StatementId, boolean>> = {};
  const rawSt = saved.statements && typeof saved.statements === "object" ? (saved.statements as Record<string, unknown>) : {};
  for (const id of STATEMENT_IDS) if (typeof rawSt[id] === "boolean") statements[id] = rawSt[id] as boolean;
  const step = (STEPS as readonly string[]).includes(data?.onboarding_step ?? "") ? (data!.onboarding_step as Step) : "intro";

  const initial: Initial = {
    step: step === "build" || step === "done" ? "promise" : step,
    name: data?.display_name ?? "",
    start: typeof saved.start === "string" && (START_IDS as string[]).includes(saved.start) ? (saved.start as StartPoint) : null,
    useCases: (data?.use_cases ?? []).filter((u): u is UseCase => (USE_CASE_IDS as string[]).includes(u)),
    stage: typeof saved.stage === "string" && (STAGE_IDS as string[]).includes(saved.stage) ? saved.stage : null,
    statements,
    ageRange: (AGE_RANGE_IDS as string[]).includes(data?.age_range ?? "") ? (data!.age_range as AgeRange) : null,
    heardFrom: (HEARD_FROM_IDS as string[]).includes(data?.heard_from ?? "") ? (data!.heard_from as HeardFrom) : null,
    heardFromOther: data?.heard_from_other ?? "",
    digestTime: (data?.daily_digest_time ?? "08:00").slice(0, 5),
    quiet: { start: (data?.quiet_hours_start ?? "22:00").slice(0, 5), end: (data?.quiet_hours_end ?? "08:00").slice(0, 5) },
    quietDays: normalizeQuietDays(data?.quiet_days) ?? [],
    today: todayISO(),
  };

  return (
    <main className="relative min-h-dvh overflow-x-clip pt-safe pb-safe">
      <Onboarding initial={initial} allowProduction={await isOwner()} vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
    </main>
  );
}
