import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SearchProvider } from "@/context/search-provider";
import { ThemeProvider } from "@/context/theme-provider";
import { getCookie } from "@/lib/cookies";
import { adminPageTitle, useDocumentTitle } from "@/lib/document-title";
import { meQuery } from "@/lib/queries";
import { useFileDropGuard } from "./kit/file-drop";
import { Toaster } from "./kit/toast";
import { UnsavedGuard } from "./kit/unsaved";
import { AppSidebar } from "./layout/app-sidebar";
import { BottomNav } from "./layout/bottom-nav";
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
        style={{ "--sidebar-width": "13.75rem" } as React.CSSProperties}
      >
        <SearchProvider>
          <AppSidebar />
          <SidebarInset className="@container/content min-w-0 bg-ground pb-(--bottom-nav)">
            <main className="flex flex-1 flex-col gap-4 px-4 pt-[calc(0.875rem+env(safe-area-inset-top))] pb-6 md:gap-5 md:px-6 md:pt-4.5 print:p-0 @7xl/content:mx-auto @7xl/content:w-full @7xl/content:max-w-7xl">
              <Outlet />
            </main>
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
