import { cn } from "@/lib/utils";

/** Pilihan satu dari beberapa yang langsung terlihat semuanya, mis. Hadir / Ragu / Tidak hadir. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset
      aria-label={label}
      disabled={disabled}
      className="flex min-w-0 gap-1 rounded-lg border border-input bg-card p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-md px-2 text-sm font-medium transition-colors md:h-9",
            option.value === value ? "bg-primary text-primary-foreground" : "hover:bg-accent",
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
