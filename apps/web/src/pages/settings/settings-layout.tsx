import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SHEET } from "@/components/kit/panel";
import { TabBar } from "@/components/kit/tab-bar";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";

const PAGES = [
  { value: "/admin/pengaturan", label: "Situs" },
  { value: "/admin/pengaturan/pesan", label: "Pesan WhatsApp" },
  { value: "/admin/pengaturan/akun", label: "Akun" },
  { value: "/admin/pengaturan/cadangan", label: "Cadangan" },
] as const;

/**
 * Kerangka tiap halaman Pengaturan: daftar bagian di kiri (tab di HP) dan lembar isinya di kanan.
 * `action` (Simpan) ikut terlihat selama isinya digulir.
 */
export function SettingsPage({ action, children }: { action?: ReactNode; children: ReactNode }) {
  const pathname = useLocation().pathname.replace(/\/$/, "");
  const navigate = useNavigate();
  const current = PAGES.find((page) => page.value === pathname)?.value ?? PAGES[0].value;
  return (
    <>
      <div
        className={cn(
          action && "sticky top-0 z-20 -mx-4 -my-1 bg-ground px-4 py-1 md:-mx-6 md:px-6",
        )}
      >
        <PageHeader title="Pengaturan" actions={action} />
      </div>
      <TabBar
        label="Bagian pengaturan"
        value={current}
        onChange={(to) => void navigate({ to })}
        items={[...PAGES]}
        className="@4xl/content:hidden"
      />
      <div className="grid items-start gap-4 @4xl/content:grid-cols-[12.5rem_minmax(0,1fr)]">
        <nav
          aria-label="Bagian pengaturan"
          className={cn(SHEET, "sticky top-18 grid gap-0.5 p-2 @max-4xl/content:hidden")}
        >
          {PAGES.map((page) => (
            <Link
              key={page.value}
              to={page.value}
              aria-current={page.value === current ? "page" : undefined}
              className={cn(
                "flex h-9 items-center rounded-lg px-3 text-[0.9375rem] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                page.value === current &&
                  "bg-accent font-semibold text-accent-foreground hover:bg-accent",
              )}
            >
              {page.label}
            </Link>
          ))}
        </nav>
        <div className="grid min-w-0 gap-4">{children}</div>
      </div>
    </>
  );
}
