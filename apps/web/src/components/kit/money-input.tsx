import { type ComponentProps, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { parseAmount } from "../../lib/format.js";

const grouped = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/**
 * Isian rupiah: menampilkan pemisah ribuan saat diketik ("1.500.000"), papan angka di HP, dan
 * awalan "Rp". Nilainya bilangan bulat atau null bila kosong.
 */
export function MoneyInput({
  value,
  onValueChange,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : grouped.format(value));
  /** Kursor setelah pemisah ribuan ditulis ulang: banyaknya angka di kanannya tetap. */
  const caret = useRef<{ input: HTMLInputElement; after: number } | null>(null);
  useLayoutEffect(() => {
    if (!caret.current) return;
    const { input, after } = caret.current;
    caret.current = null;
    let position = input.value.length;
    for (let left = after; left > 0 && position > 0; position -= 1)
      if (/\d/.test(input.value[position - 1] ?? "")) left -= 1;
    input.setSelectionRange(position, position);
  });

  const change = (raw: string) => {
    const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    const next = digits ? Number(digits) : null;
    setText(next === null ? "" : grouped.format(next));
    onValueChange(next);
  };

  // Nilai diganti dari luar (mis. diisi otomatis): tampilkan ulang.
  useEffect(() => {
    setText((current) => {
      const parsed = parseAmount(current);
      return parsed === value ? current : value === null ? "" : grouped.format(value);
    });
  }, [value]);

  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base text-muted-foreground">
        Rp
      </span>
      <Input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(e) => {
          const input = e.target;
          const end = input.selectionStart ?? input.value.length;
          caret.current = { input, after: input.value.slice(end).replace(/\D/g, "").length };
          change(input.value);
        }}
        // "Rp1.500.000,00" dari aplikasi bank: dua angka di belakang koma adalah sen.
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text").trim();
          if (!/\d[.,]\d{1,2}$/.test(pasted)) return;
          e.preventDefault();
          const input = e.currentTarget;
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          const rupiah = pasted.replace(/[.,]\d{1,2}$/, "");
          const next = input.value.slice(0, start) + rupiah + input.value.slice(end);
          const { maxLength } = input;
          if (maxLength < 0 || next.length <= maxLength) change(next);
        }}
        className={cn("ps-11 tabular-nums", className)}
      />
    </div>
  );
}
