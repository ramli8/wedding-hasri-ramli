import { SearchIcon, X } from "lucide-react";
import { useRef } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Kotak cari kapsul dengan ikon kaca pembesar dan tombol pengosong. */
export function SearchInput({
  value,
  onChange,
  onClose,
  onEnter,
  placeholder,
  autoFocus,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Tombol silang juga menutup kotaknya (lihat `HeaderSearch`), jadi selalu tampil. */
  onClose?: () => void;
  onEnter?: () => void;
  placeholder: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute inset-s-4 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={input}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        onKeyDown={(event) => {
          if (event.key === "Escape" && onClose) onClose();
          if (event.key === "Enter") onEnter?.();
        }}
        onChange={(event) => onChange(event.target.value)}
        className="h-10.5 rounded-full ps-11 pe-11 max-md:bg-card in-data-[slot=dialog-content]:bg-muted"
      />
      {(value || onClose) && (
        <button
          type="button"
          aria-label={onClose ? "Tutup pencarian" : "Kosongkan pencarian"}
          onClick={() => {
            if (onClose) return onClose();
            onChange("");
            input.current?.focus();
          }}
          className="absolute inset-e-0 top-0 grid h-full w-11 place-items-center rounded-full text-muted-foreground"
        >
          <X aria-hidden className="size-4.5" />
        </button>
      )}
    </div>
  );
}
