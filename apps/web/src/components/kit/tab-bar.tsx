import { type KeyboardEvent, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type TabItem<T extends string> = { value: T; label: string; count?: number };

/**
 * Tab dengan jumlah isinya; yang aktif bergaris bawah. Satu baris yang digeser ke samping bila
 * tidak muat; di HP sampai ke tepi layar.
 */
export function TabBar<T extends string>({
  label,
  items,
  value,
  onChange,
  className,
}: {
  label: string;
  items: (TabItem<T> | false)[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const shown = items.filter((item) => item !== false);

  // Tab yang dibuka dari tautan (mis. Beranda) bisa berada di luar layar HP.
  useEffect(() => {
    const el = box.current;
    const active = el?.querySelector<HTMLElement>(`[data-value="${value}"]`);
    if (!el || !active) return;
    const left = active.offsetLeft - 16;
    const right = active.offsetLeft + active.offsetWidth + 16;
    if (left < el.scrollLeft) el.scrollLeft = left;
    else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth;
  }, [value]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const index = shown.findIndex((item) => item.value === value);
    const next = shown[(index + step + shown.length) % shown.length];
    if (!next) return;
    event.preventDefault();
    onChange(next.value);
    box.current?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };

  return (
    <div
      ref={box}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "relative flex gap-6 overflow-x-auto [scrollbar-width:none] max-md:-mx-4 max-md:border-b max-md:px-4",
        className,
      )}
    >
      {shown.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            data-value={item.value}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cn(
              "flex h-11 shrink-0 items-center gap-1.5 border-b-2 border-transparent text-[0.9375rem] whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline focus-visible:underline-offset-4",
              active && "border-primary font-semibold text-foreground",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="font-normal tabular-nums">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
