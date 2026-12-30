import { useLocation, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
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
 * Kerangka tiap halaman Pengaturan: tab bagiannya di atas, isinya di bawah.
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
          action && "sticky top-0 z-20 -mx-4 -my-1 px-4 py-1 max-md:bg-ground md:-mx-4 md:bg-card",
        )}
      >
        <PageHeader title="Pengaturan" actions={action} />
      </div>
      <TabBar
        label="Bagian pengaturan"
        value={current}
        onChange={(to) => void navigate({ to })}
        items={[...PAGES]}
      />
      <div className="grid min-w-0 gap-3 md:max-w-2xl md:gap-6">{children}</div>
    </>
  );
}
