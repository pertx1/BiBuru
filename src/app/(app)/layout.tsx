import { BottomNav } from "@/components/layout/bottom-nav";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { Sidebar } from "@/components/layout/sidebar";
import { CaptureProvider } from "@/components/capture/capture-provider";
import { SearchPalette } from "@/components/search/search-palette";
import { ToastProvider } from "@/components/ui/toast";
import { countInbox } from "@/lib/notes/data";
import { getUiPrefs } from "@/lib/home/prefs";
import { DEFAULT_TABS } from "@/lib/home/nav";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Cuenta nueva sin terminar el onboarding: primero la bienvenida (las cuentas de antes ya cuentan como hechas).
  if (!(await getContext()).onboarded) redirect("/bienvenida");
  const [inboxCount, nav, owner] = await Promise.all([countInbox().catch(() => 0), getUiPrefs().catch(() => ({ tabs: DEFAULT_TABS, showCapture: false })), isOwner().catch(() => true)]);
  return (
    <ToastProvider>
    <CaptureProvider>
    <OfflineBanner />
    <div className="flex min-h-dvh">
      <Sidebar inboxCount={inboxCount} showRuta={!owner} />
      <main className="min-w-0 flex-1 px-4 pt-safe pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pb-8">
        <div className="mx-auto w-full max-w-5xl py-6">{children}</div>
      </main>
      <PullToRefresh />
      <BottomNav inboxCount={inboxCount} tabs={nav.tabs} showCapture={nav.showCapture} />
    </div>
    <SearchPalette />
    </CaptureProvider>
    </ToastProvider>
  );
}
