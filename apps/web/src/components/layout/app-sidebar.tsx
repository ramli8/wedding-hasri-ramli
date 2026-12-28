import { useQuery } from "@tanstack/react-query";
import { ChevronsUpDown } from "lucide-react";
import { SiteLogo } from "@/components/site-logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { weddingDateLabel } from "@/lib/datetime";
import { eventsQuery, seoQuery } from "@/lib/queries";
import { NavGroup } from "./nav-group";
import { NavUser } from "./nav-user";
import { navGroups } from "./sidebar-data";

/** TeamSwitcher shadcn-admin: hanya satu "tim" (pernikahan ini), dropdown tetap ada seperti aslinya. */
function TeamSwitcher() {
  const { isMobile } = useSidebar();
  const date = weddingDateLabel(useQuery(eventsQuery).data ?? []);
  const logo = useQuery(seoQuery).data?.logo?.id;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <SiteLogo version={logo} className="size-8 rounded-lg text-xs" />
              <div className="grid flex-1 text-start text-sm leading-tight">
                <span className="truncate font-semibold">Hasri &amp; Ramli</span>
                {date && <span className="truncate text-xs">{date}</span>}
              </div>
              <ChevronsUpDown className="ms-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Pernikahan
            </DropdownMenuLabel>
            <DropdownMenuItem className="gap-2 p-2">
              <SiteLogo version={logo} className="size-6 rounded-sm text-[9px]" />
              Hasri &amp; Ramli
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({ user }: { user: { name: string; email: string } }) {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <TeamSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <NavGroup key={group.title} {...group} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
