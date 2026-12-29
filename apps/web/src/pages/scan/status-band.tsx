import { Check, type LucideIcon, ScanLine, Search, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Status hasil scan. Warnanya sama di tampilan terang dan gelap. Hijaunya kebiruan dan merahnya jingga
 * supaya tetap berbeda di mata buta warna merah-hijau; ikon dan kata selalu menyertai warnanya.
 */
export const SCAN_STATUS = {
  ok: {
    text: "Silakan masuk",
    Icon: Check,
    band: "bg-[#2b7a6a] text-white",
    corner: "*:border-[#5fc4ac]",
  },
  already: {
    text: "Sudah masuk",
    Icon: TriangleAlert,
    band: "bg-[#e5a823] text-[#2e2018]",
    corner: "*:border-[#e5a823]",
  },
  unknown: {
    text: "Tidak ditemukan",
    Icon: Search,
    band: "bg-[#ad3111] text-white",
    corner: "*:border-[#f0734a]",
  },
  foreign: {
    text: "Bukan QR undangan",
    Icon: ScanLine,
    band: "bg-[#ad3111] text-white",
    corner: "*:border-[#f0734a]",
  },
} as const satisfies Record<
  string,
  { text: string; Icon: LucideIcon; band: string; corner: string }
>;

export type ScanStatus = keyof typeof SCAN_STATUS;

/** Kerangka panel hasil: ukuran tulisan di dalamnya mengikuti lebar panel (satuan cqw). */
export const RESULT_PANEL =
  "flex flex-col overflow-y-auto bg-card text-card-foreground duration-150 [container-type:inline-size] animate-in fade-in";

/** Isi di bawah pita: di HP tindakannya di dekat jempol, di layar lebar langsung di bawah nama. */
export const RESULT_BODY =
  "flex flex-1 flex-col justify-between gap-4 px-5 pt-4.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:justify-start md:gap-8 compact:gap-3 compact:pt-3 short:gap-2 short:pt-2 short:pb-2";

/** Nama tamu atau hal terpenting di panel. */
export const RESULT_TITLE =
  "text-[clamp(2.375rem,10.6cqw,3.5rem)] leading-[1.08] font-bold tracking-tight [overflow-wrap:anywhere] compact:text-[2rem] short:text-[1.75rem]";
export const RESULT_DETAIL =
  "mt-1 text-[clamp(1.1875rem,4.75cqw,1.5rem)] text-muted-foreground compact:mt-0 compact:text-base";
/** Baris kedua yang harus terbaca sekilas (waktu scan pertama, kode, langkah berikutnya). */
export const RESULT_FACT =
  "text-[clamp(2rem,9cqw,3rem)] leading-[1.1] font-bold tracking-tight [overflow-wrap:anywhere] compact:text-[1.75rem] short:text-2xl";
export const RESULT_NOTE =
  "text-[clamp(1.0625rem,4.3cqw,1.3125rem)] text-muted-foreground compact:text-[0.9375rem]";

/** Pita status di puncak panel hasil. Tombol tutupnya setinggi pita. */
export function StatusBand({ status, onClose }: { status: ScanStatus; onClose: () => void }) {
  const { text, Icon, band } = SCAN_STATUS[status];
  return (
    <div
      className={cn(
        "sticky top-0 z-10 flex min-h-[clamp(5.25rem,22cqw,7rem)] shrink-0 items-stretch ps-4.5 compact:min-h-16 short:min-h-12",
        band,
      )}
    >
      <p
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 leading-tight font-bold short:text-xl",
          text.length > 15
            ? "text-[clamp(1.4375rem,7cqw,2.375rem)] compact:text-[1.4375rem]"
            : "text-[clamp(1.75rem,8.2cqw,2.75rem)] compact:text-[1.6875rem]",
        )}
      >
        <Icon className="size-[1.25em] shrink-0" strokeWidth={3} aria-hidden />
        {text}
      </p>
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="press grid w-15 shrink-0 place-items-center"
      >
        <X className="size-6" aria-hidden />
      </button>
    </div>
  );
}
