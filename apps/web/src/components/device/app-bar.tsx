import {
  Check,
  CircleAlert,
  CloudUpload,
  EllipsisVertical,
  type LucideIcon,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/context/theme-provider";
import { cn } from "@/lib/utils";

/**
 * Bilah atas alat hari-H (scanner pintu dan meja buwuh): nama halaman dan perangkat di kiri, status
 * kiriman dan menu di kanan. Hal yang jarang dipakai masuk ke menu supaya layarnya tetap lega.
 */
export function AppBar({
  title,
  subtitle,
  start,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Tombol di depan judul (mis. kembali). */
  start?: ReactNode;
  children: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 shrink-0 bg-bar pt-[env(safe-area-inset-top)] text-bar-foreground">
      <div className={cn("flex h-16 items-center gap-2 pe-1", start ? "ps-1" : "ps-4")}>
        {start}
        <div className="min-w-0 flex-1 leading-tight">
          <h1 className="truncate text-lg font-semibold">{title}</h1>
          {subtitle && <p className="truncate text-[13px] text-bar-muted">{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}

const STATUS_ICON = { ok: Check, warn: CloudUpload, error: CircleAlert } as const;

/** Status kiriman ke server; diketuk = kirim sekarang. */
export function StatusButton({
  tone,
  label,
  syncing,
  title,
  onClick,
}: {
  tone: keyof typeof STATUS_ICON;
  label: string;
  syncing?: boolean;
  title?: string;
  onClick: () => void;
}) {
  const Icon = syncing ? RefreshCw : STATUS_ICON[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-2 text-sm font-medium whitespace-nowrap"
    >
      <Icon className={cn("size-4 shrink-0", syncing && "animate-spin")} aria-hidden />
      {label}
    </button>
  );
}

export function BarMenu({ children }: { children: ReactNode }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Menu"
          className="press grid size-11 shrink-0 place-items-center rounded-xl"
        >
          <EllipsisVertical className="size-6" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5 shadow-xl">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function BarMenuItem({
  icon: Icon,
  danger,
  onSelect,
  children,
}: {
  icon: LucideIcon;
  danger?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenuItem
      variant={danger ? "destructive" : "default"}
      onSelect={onSelect}
      className="h-13 gap-3.5 rounded-xl px-3 text-base font-medium"
    >
      <Icon className="size-5" />
      {children}
    </DropdownMenuItem>
  );
}

export function ThemeMenuItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <BarMenuItem icon={dark ? Sun : Moon} onSelect={() => setTheme(dark ? "light" : "dark")}>
      {dark ? "Tampilan terang" : "Tampilan gelap"}
    </BarMenuItem>
  );
}
