import { Link, useLocation } from "@tanstack/react-router";
import { LogOut, SearchIcon } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/kit/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useSearch } from "@/context/search-provider";
import { footerNav, isActive, mainNav, type NavLink, navGroups } from "./sidebar-data";
import { useSignOut } from "./sign-out";

/**
 * Tinggi baris, tulisan, dan ikon mengikuti tinggi layar (`--menu-*` di styles.css). Menunya
 * menyatu dengan latar halaman; yang sedang dibuka menjadi kapsul putih.
 */
const ROW =
  "h-(--menu-row) gap-2.75 rounded-full px-3.5 py-0 text-(length:--menu-text) font-medium group-data-[collapsible=icon]:h-(--menu-row)! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! [&>svg]:size-(--menu-icon) data-[active=true]:bg-sidebar-primary data-[active=true]:font-semibold data-[active=true]:text-sidebar-primary-foreground data-[active=true]:hover:bg-sidebar-primary data-[active=true]:hover:text-sidebar-primary-foreground";
/** Saat menu diciutkan tulisannya tinggal untuk pembaca layar; namanya muncul sebagai tooltip. */
const TEXT = "group-data-[collapsible=icon]:sr-only";
/** Tepi isi 12px; saat diciutkan 8px supaya ikonnya tepat di tengah. */
const EDGE = "px-3 group-data-[collapsible=icon]:px-2";

/**
 * Menu samping (mulai 768px; di HP digantikan bilah bawah dan halaman Menu). Semua halaman selalu
 * terlihat dan semua barisnya berikon.
 */
export function AppSidebar() {
  const { pathname } = useLocation();
  const { setOpen } = useSearch();
  const { ask, dialog } = useSignOut();
  // Di layar yang sangat pendek menu halaman ini bisa berada di bawah lipatan.
  // biome-ignore lint/correctness/useExhaustiveDependencies: digulir setiap pindah halaman
  useEffect(() => {
    document
      .querySelector('[data-slot="sidebar-content"] [data-active="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  const item = (link: NavLink) => {
    const active = isActive(pathname, link);
    return (
      <SidebarMenuItem key={link.url}>
        <SidebarMenuButton asChild isActive={active} tooltip={link.title} className={ROW}>
          <Link
            to={link.url as "/admin"}
            // Tanpa ini Beranda (/admin) dianggap aktif di semua halaman admin.
            activeOptions={{ exact: link.url === "/admin" }}
            aria-current={active ? "page" : undefined}
          >
            <link.icon aria-hidden />
            <span className={TEXT}>{link.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="icon" className="print:hidden">
      <SidebarHeader className={`pt-3 pb-1.5 ${EDGE}`}>
        <div className="flex h-10 items-center ps-3 group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:ps-0">
          <span
            className={`me-auto font-script text-[1.8125rem] leading-none whitespace-nowrap text-foreground ${TEXT}`}
          >
            Hasri &amp; Ramli
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cari"
            title="Cari (Ctrl K)"
            aria-keyshortcuts="Meta+K Control+K"
            onClick={() => setOpen(true)}
            className="size-9 hover:bg-sidebar-accent"
          >
            <SearchIcon aria-hidden />
          </Button>
          <SidebarTrigger className="size-9 rounded-full hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
        </div>
      </SidebarHeader>
      <SidebarContent
        className={`gap-0 [scrollbar-color:var(--sidebar-border)_transparent] [scrollbar-width:thin] group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:[scrollbar-width:none] ${EDGE}`}
      >
        <SidebarMenu className="gap-0">{mainNav.map(item)}</SidebarMenu>
        {navGroups.map((group) => {
          const id = `menu-${group.title.toLowerCase().replaceAll(" ", "-")}`;
          return (
            <section
              key={group.title}
              aria-labelledby={id}
              className="group-data-[collapsible=icon]:mt-1 group-data-[collapsible=icon]:border-t group-data-[collapsible=icon]:border-sidebar-border group-data-[collapsible=icon]:pt-1"
            >
              <h2
                id={id}
                className="flex h-[calc(var(--menu-row)*0.8)] items-end px-3.5 pb-1 text-[0.8125rem] leading-none text-muted-foreground group-data-[collapsible=icon]:sr-only"
              >
                {group.title}
              </h2>
              <SidebarMenu className="gap-0">{group.items.map(item)}</SidebarMenu>
            </section>
          );
        })}
      </SidebarContent>
      <SidebarFooter className={`pt-1 pb-3 ${EDGE}`}>
        <SidebarMenu className="gap-0">
          {footerNav.map(item)}
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Keluar" onClick={ask} className={ROW}>
              <LogOut aria-hidden />
              <span className={TEXT}>Keluar</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
      {dialog}
    </Sidebar>
  );
}
