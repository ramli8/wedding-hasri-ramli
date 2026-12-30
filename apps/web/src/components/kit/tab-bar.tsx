import { type KeyboardEvent, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type TabItem<T extends string> = { value: T; label: string; count?: number };

/**
 * Tab kapsul dengan jumlah isinya. Di laptop satu wadah kapsul (digeser ke samping bila tidak
 * muat); di HP kapsul lepas yang turun baris, supaya semua pilihan langsung terlihat.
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
        "relative flex gap-0.5 [scrollbar-width:none] max-md:flex-wrap max-md:gap-1 md:w-fit md:max-w-full md:overflow-x-auto md:rounded-full md:bg-muted md:p-1",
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
              "flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.9375rem] max-md:gap-1 max-md:px-2.5 max-md:text-[0.90625rem] font-semibold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset max-md:bg-card in-data-[slot=dialog-content]:bg-muted md:h-9.5",
              active ? "bg-primary! text-primary-foreground" : "md:hover:bg-track",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className={cn("font-medium tabular-nums", !active && "text-muted-foreground")}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
