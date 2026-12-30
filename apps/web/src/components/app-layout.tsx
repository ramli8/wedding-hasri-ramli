import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SearchProvider } from "@/context/search-provider";
import { ThemeProvider } from "@/context/theme-provider";
import { getCookie } from "@/lib/cookies";
import { adminPageTitle, useDocumentTitle } from "@/lib/document-title";
import { meQuery } from "@/lib/queries";
import { DETAIL_SLOT_ID } from "./kit/detail-panel";
import { useFileDropGuard } from "./kit/file-drop";
import { Toaster } from "./kit/toast";
import { UnsavedGuard } from "./kit/unsaved";
import { AppSidebar } from "./layout/app-sidebar";
import { BottomNav } from "./layout/bottom-nav";
import { UpdateNotice } from "./update-notice";
import { VipWatcher } from "./vip-watcher";

/** Kerangka admin: menu samping (laptop) atau bilah bawah (HP), tanpa bilah atas. */
export function AppLayout() {
  useSuspenseQuery(meQuery);
  // Tablet mulai dengan menu ringkas (ikon) supaya tabel dan tombolnya muat; pilihan admin diingat.
  const saved = getCookie("sidebar_state");
  const defaultOpen = saved ? saved !== "false" : window.matchMedia("(min-width: 1024px)").matches;
  useDocumentTitle(adminPageTitle(useLocation().pathname));
  useFileDropGuard();

  return (
    <ThemeProvider>
      <SidebarProvider
        defaultOpen={defaultOpen}
        style={{ "--sidebar-width": "15rem" } as React.CSSProperties}
      >
        <SearchProvider>
          <AppSidebar />
          <SidebarInset className="min-w-0 flex-row bg-ground pb-(--bottom-nav) md:gap-3 md:p-3 md:ps-0 print:p-0">
            <main
              data-page
              className="@container/content flex min-w-0 flex-1 flex-col gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-4 md:min-h-[calc(100svh-1.5rem)] md:gap-4 md:rounded-(--radius-sheet) md:bg-card md:px-4 md:pt-5 md:pb-5 md:has-data-bare:gap-3 md:has-data-bare:bg-transparent md:has-data-bare:p-0 print:p-0"
            >
              <UpdateNotice className="bg-card md:bg-muted" />
              <Outlet />
            </main>
            {/* Diisi `DetailPanel` halaman yang sedang dibuka; tanpa isi tidak memakan tempat. */}
            <div id={DETAIL_SLOT_ID} className="w-100 shrink-0 empty:hidden print:hidden" />
          </SidebarInset>
          <BottomNav />
          <Toaster />
          <UnsavedGuard />
          <VipWatcher />
        </SearchProvider>
      </SidebarProvider>
    </ThemeProvider>
  );
}
