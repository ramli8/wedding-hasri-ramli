import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { DirectionProvider } from "@/context/direction-provider";
import { LayoutProvider } from "@/context/layout-provider";
import { SearchProvider } from "@/context/search-provider";
import { ThemeProvider } from "@/context/theme-provider";
import { getCookie } from "@/lib/cookies";
import { adminPageTitle, useDocumentTitle } from "@/lib/document-title";
import { meQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ConfigDrawer } from "./config-drawer";
import { Toaster } from "./kit/toast";
import { AppSidebar } from "./layout/app-sidebar";
import { Header } from "./layout/header";
import { Main } from "./layout/main";
import { ProfileDropdown } from "./profile-dropdown";
import { Search } from "./search";
import { ThemeSwitch } from "./theme-switch";
import { VipWatcher } from "./vip-watcher";

/** Kerangka AuthenticatedLayout shadcn-admin: providers + SidebarProvider + AppSidebar + SidebarInset (Header, Main). */
export function AppLayout() {
  const { data } = useSuspenseQuery(meQuery);
  const user = { name: data?.admin.name ?? "?", email: data?.admin.email ?? "" };
  // Tablet mulai dengan menu ringkas (ikon) supaya tabel dan tombolnya muat; pilihan admin diingat.
  const saved = getCookie("sidebar_state");
  const defaultOpen = saved ? saved !== "false" : window.matchMedia("(min-width: 1024px)").matches;
  useDocumentTitle(adminPageTitle(useLocation().pathname));

  return (
    <DirectionProvider>
      <ThemeProvider>
        <LayoutProvider>
          <SearchProvider>
            <SidebarProvider defaultOpen={defaultOpen}>
              <AppSidebar user={user} />
              <SidebarInset
                className={cn(
                  "@container/content",
                  "print:m-0 print:rounded-none print:shadow-none",
                )}
              >
                <Header fixed className="print:hidden">
                  <Search className="me-auto" />
                  <ThemeSwitch />
                  <ConfigDrawer />
                  <ProfileDropdown user={user} />
                </Header>
                <Main className="flex flex-1 flex-col gap-4 sm:gap-6 print:p-0">
                  <Outlet />
                </Main>
              </SidebarInset>
              <Toaster />
              <VipWatcher />
            </SidebarProvider>
          </SearchProvider>
        </LayoutProvider>
      </ThemeProvider>
    </DirectionProvider>
  );
}
