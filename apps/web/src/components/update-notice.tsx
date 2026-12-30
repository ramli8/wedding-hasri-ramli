import { cn } from "@/lib/utils";
import { applyUpdate, usePwaState } from "../lib/pwa.js";
import { BigButton } from "./device/controls";

/** "Versi baru tersedia" dengan tombolnya; kosong bila aplikasinya sudah yang terbaru. */
export function UpdateNotice({ className }: { className?: string }) {
  const { needRefresh } = usePwaState();
  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className={cn(
        "flex shrink-0 items-center justify-between gap-3 rounded-full py-2 ps-6 pe-2 text-base font-semibold print:hidden",
        className,
      )}
    >
      Versi baru tersedia
      <BigButton
        className="min-h-12 px-5 text-base compact:min-h-11"
        onClick={() => void applyUpdate()}
      >
        Perbarui
      </BigButton>
    </div>
  );
}
