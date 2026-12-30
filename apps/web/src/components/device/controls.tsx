import { type LucideIcon, Search } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { SOFT } from "./screen";

/** Isian besar di scanner, meja buwuh, dan halaman masuk. */
export const BIG_INPUT = cn(
  SOFT,
  "h-14 w-full rounded-full border-2 border-transparent px-6 text-lg outline-none placeholder:text-muted-foreground focus:border-primary aria-invalid:border-destructive",
);

const TONE = {
  primary: "bg-primary text-primary-foreground",
  outline: `${SOFT} text-foreground`,
  danger: `${SOFT} text-destructive-ink`,
  /** Di atas kartu cokelat (krem di mode gelap). */
  onPrimary: "bg-primary-foreground/14 text-primary-foreground",
} as const;

/** Tombol kapsul besar untuk jempol. */
export function BigButton({
  tone = "primary",
  type = "button",
  icon: Icon,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { tone?: keyof typeof TONE; icon?: LucideIcon }) {
  return (
    <button
      type={type}
      className={cn(
        "press inline-flex min-h-16 shrink-0 items-center justify-center gap-2.5 rounded-full px-6 text-[1.1875rem] font-semibold disabled:opacity-30 compact:min-h-14",
        TONE[tone],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="size-5 shrink-0" aria-hidden />}
      {children}
    </button>
  );
}

/** Pilihan yang bisa dinyalakan (kelompok tamu, alamat pemberi, satuan). */
export function ChoiceChip({
  selected,
  className,
  ...props
}: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "press h-13 max-w-full truncate rounded-full px-5 text-[1.0625rem] font-semibold compact:h-12",
        selected ? "bg-primary text-primary-foreground" : SOFT,
        className,
      )}
      {...props}
    />
  );
}

/**
 * Kotak isian besar dengan labelnya di dalam, untuk layar yang punya lebih dari satu isian: labelnya
 * tetap terbaca setelah terisi, dan kotak yang sedang diketik bergaris tepi.
 */
export function LabeledInput({
  label,
  className,
  ...props
}: { label: string } & ComponentProps<"input">) {
  return (
    <label
      className={cn(
        SOFT,
        "grid cursor-text rounded-[1.25rem] border-2 border-transparent px-5 pt-2.5 pb-2 focus-within:border-primary compact:pt-1.5 compact:pb-1",
        className,
      )}
    >
      <span className="text-[0.9375rem] font-medium text-muted-foreground">{label}</span>
      <input
        {...props}
        className="h-10 w-full min-w-0 bg-transparent text-2xl font-semibold tracking-[-0.01em] outline-none compact:h-8 compact:text-xl"
      />
    </label>
  );
}

/** Isian pencarian berbentuk kapsul. */
export function SearchField({ className, ...props }: ComponentProps<"input">) {
  return (
    <label
      className={cn(
        SOFT,
        "flex h-16 min-w-0 flex-1 cursor-text items-center gap-3 rounded-full border-2 border-transparent px-5 focus-within:border-primary compact:h-14",
        className,
      )}
    >
      <Search className="size-5.5 shrink-0 text-muted-foreground" aria-hidden />
      <input
        type="search"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        {...props}
        className="h-full w-full min-w-0 bg-transparent text-2xl font-semibold tracking-[-0.01em] outline-none placeholder:text-muted-foreground compact:text-xl [&::-webkit-search-cancel-button]:hidden"
      />
    </label>
  );
}
