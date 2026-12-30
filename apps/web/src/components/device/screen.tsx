import { ArrowLeft, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { cn } from "@/lib/utils";

/** Latar tombol dan pilihan abu di layar hari-H; ikut alasnya (`on-ground`, `on-card`). */
export const SOFT = "bg-soft";

const SURFACE = {
  white: "bg-background dark:bg-ground",
  ground: "on-ground",
} as const;

/**
 * Satu layar penuh alat hari-H: kepala di atas, isi yang boleh digulir, dan tombol di dasar. Tingginya
 * mengikuti area yang terlihat, jadi tombolnya selalu tepat di atas papan ketik.
 */
export function DeviceScreen({
  surface = "white",
  className,
  style,
  ...props
}: ComponentProps<"div"> & { surface?: keyof typeof SURFACE }) {
  const { inset } = useKeyboardInset();
  return (
    <div
      style={{ ...style, bottom: inset }}
      className={cn(
        "fixed inset-x-0 top-0 z-20 flex flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] font-sans text-foreground compact:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        SURFACE[surface],
        className,
      )}
      {...props}
    />
  );
}

/** Kolom isi: selebar HP di tengah layar lebar. */
export const COLUMN = "mx-auto w-full max-w-md";

/** Tiga kolom kepala: sisi kiri dan kanan sama lebar, jadi judulnya tepat di tengah. */
export const HEAD =
  "grid h-12 shrink-0 grid-cols-[minmax(3rem,1fr)_minmax(0,auto)_minmax(3rem,1fr)] items-center gap-3";

export function RoundButton({
  icon: Icon,
  label,
  className,
  ...props
}: ComponentProps<"button"> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn("press grid size-12 shrink-0 place-items-center rounded-full", SOFT, className)}
      {...props}
    >
      <Icon className="size-[1.375rem]" aria-hidden />
    </button>
  );
}

/** Kepala layar: tombol kembali, judul di tengah, lalu tombol lain di kanan. */
export function ScreenHead({
  title,
  onBack,
  children,
}: {
  title?: string;
  onBack?: () => void;
  children?: ReactNode;
}) {
  return (
    <header className={cn(COLUMN, HEAD)}>
      {onBack ? <RoundButton icon={ArrowLeft} label="Kembali" onClick={onBack} /> : <span />}
      <h1 className="min-w-0 truncate text-center text-[1.1875rem] font-semibold">{title}</h1>
      <span className="flex gap-2 justify-self-end">{children}</span>
    </header>
  );
}

/** Kartu besar bersudut bulat di atas latar abu. */
export const DEVICE_CARD = "on-card rounded-[2.25rem]";
