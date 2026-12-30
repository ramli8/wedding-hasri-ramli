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
      className="fixed inset-x-0 bottom-0 z-40 bg-linear-to-t from-ground from-55% to-transparent px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden print:hidden"
    >
      <div className="grid h-16 grid-cols-5 gap-0.5 rounded-full bg-card p-1 shadow-[0_6px_20px_rgb(35_20_8/0.12)] dark:bg-popover">
        {[...mainNav, MENU].map((link) => {
          const active = link === MENU ? elsewhere : isActive(pathname, link);
          return (
            <Link
              key={link.url}
              to={link.url as "/admin"}
              activeOptions={{ exact: link.url === "/admin" }}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-[0.71875rem] font-semibold text-muted-foreground active:bg-accent [&_svg]:size-5.5",
                active && "bg-muted text-foreground",
              )}
            >
              <link.icon aria-hidden />
              {link.title}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
