import { BottomNav } from "@/components/layout/bottom-nav";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { FunnelFirstAction } from "@/components/landing/funnel";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { Sidebar } from "@/components/layout/sidebar";
import { CaptureProvider } from "@/components/capture/capture-provider";
import { SearchPalette } from "@/components/search/search-palette";
import { ToastProvider } from "@/components/ui/toast";
import { countInbox } from "@/lib/notes/data";
import { getUiPrefs } from "@/lib/home/prefs";
import { getFeatures } from "@/lib/features-server";
import { defaultTabsFor, sectionsFor, sidebarFor } from "@/lib/features";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { Suspense } from "react";
import { CelebrationGate } from "@/components/billing/celebration-gate";
import { TrialEndBanner } from "@/components/billing/trial-end-banner";
import { Tour } from "@/components/tour/tour";
import { getTour } from "@/lib/tour/server";
import { LaunchAppBand } from "@/components/launch/app-band";
import { LaunchProvider, type LaunchValue } from "@/components/launch/launch-context";
import { getLaunch, waitlistStatus } from "@/lib/launch/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Fase del lanzamiento y, en prelanzamiento, tu puesto en la lista (para la banda y los botones de mejora). Nunca rompe la app. */
async function launchValue(owner: boolean): Promise<LaunchValue> {
  const { phase, launchAt } = await getLaunch();
  if (owner || phase !== "prelaunch") return { phase, launchAt, owner, wait: null };
  try {
    const { userId } = await getContext();
    return { phase, launchAt, owner, wait: await waitlistStatus(createAdminClient(), { userId }) };
  } catch (e) {
    console.error("[lanzamiento] lista:", e instanceof Error ? e.message : e);
    return { phase, launchAt, owner, wait: null };
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Cuenta nueva sin terminar el onboarding: primero la bienvenida (las cuentas de antes ya cuentan como hechas).
  if (!(await getContext()).onboarded) redirect("/bienvenida");
  const features = await getFeatures();
  const [inboxCount, nav, tour, launch] = await Promise.all([
    countInbox().catch(() => 0),
    getUiPrefs().catch(() => ({ tabs: defaultTabsFor(features), showCapture: false })),
    // Tutorial con Buru: nunca al dueño (getTour lo comprueba) y solo hasta que lo termine o lo salte.
    getTour().catch(() => null),
    launchValue(features.owner),
  ]);
  // Navegación ya calculada para esta cuenta (el dueño, la de siempre; las demás, la simple). Al navegador solo llegan las listas.
  const sections = new Map(sectionsFor(features).map((s) => [s.key, s]));
  const tabs = nav.tabs.flatMap((k) => (sections.has(k) ? [sections.get(k)!] : []));
  const side = sidebarFor(features);
  return (
    <LaunchProvider value={launch}>
    <ToastProvider>
    <CaptureProvider>
    <OfflineBanner />
    <div className="flex min-h-dvh">
      <Sidebar inboxCount={inboxCount} primary={side.primary} secondary={side.secondary} />
      <main className="min-w-0 flex-1 px-4 pt-safe pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pb-8">
        <div className="mx-auto w-full max-w-5xl py-6"><Suspense fallback={null}><CelebrationGate /><TrialEndBanner /></Suspense><LaunchAppBand />{children}</div>
      </main>
      <PullToRefresh />
      <FunnelFirstAction />
      <BottomNav inboxCount={inboxCount} tabs={tabs} showCapture={nav.showCapture} />
    </div>
    <SearchPalette />
    {tour && <Tour key={tour.run} steps={tour.steps} initial={tour.step} />}
    </CaptureProvider>
    </ToastProvider>
    </LaunchProvider>
  );
}
