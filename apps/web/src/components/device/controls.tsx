import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Isian besar di scanner, meja buwuh, dan halaman masuk. */
export const BIG_INPUT =
  "h-14 w-full rounded-[14px] border-[1.5px] border-input bg-card px-4 text-lg outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive";

const TONE = {
  primary: "bg-primary text-primary-foreground active:bg-primary/85",
  outline: "border-[1.5px] border-input bg-card text-foreground active:bg-accent",
  danger: "border-[1.5px] border-input bg-card text-destructive-ink active:bg-destructive-soft",
} as const;

/** Tombol besar untuk jempol: tinggi 56px, tulisan 18px. */
export function BigButton({
  tone = "primary",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & { tone?: keyof typeof TONE }) {
  return (
    <button
      type={type}
      className={cn(
        "press inline-flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-[14px] px-4 text-lg font-semibold disabled:opacity-40",
        TONE[tone],
        className,
      )}
      {...props}
    />
  );
}

/** Pilihan kecil yang bisa dinyalakan (kelompok tamu, alamat pemberi). */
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
        "press h-11 max-w-full truncate rounded-xl border-[1.5px] px-4 text-base font-semibold",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-card text-foreground",
        className,
      )}
      {...props}
    />
  );
}
