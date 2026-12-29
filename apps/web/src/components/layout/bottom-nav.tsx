import { Link, useLocation } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { isActive, mainNav, type NavLink } from "./sidebar-data";

const MENU: NavLink = { title: "Menu", url: "/admin/menu", icon: Menu };

/**
 * Bilah bawah di HP: empat halaman utama dan Menu, yang menyala untuk semua halaman lainnya.
 * Halaman yang punya bilah tombol sendiri di dasar layar memasang `data-no-bottom-nav`
 * (lihat styles.css).
 */
export function BottomNav() {
  const { pathname } = useLocation();
  const elsewhere = !mainNav.some((link) => isActive(pathname, link));
  return (
    <nav
      aria-label="Menu utama"
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-40 grid h-(--bottom-nav) grid-cols-5 gap-1 border-t bg-background px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] md:hidden print:hidden"
    >
      {[...mainNav, MENU].map((link) => {
        const active = link === MENU ? elsewhere : isActive(pathname, link);
        return (
          <Link
            key={link.url}
            to={link.url as "/admin"}
            activeOptions={{ exact: link.url === "/admin" }}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground active:bg-accent [&_svg]:size-5",
              active && "bg-accent font-semibold text-accent-foreground",
            )}
          >
            <link.icon aria-hidden />
            {link.title}
          </Link>
        );
      })}
    </nav>
  );
}
