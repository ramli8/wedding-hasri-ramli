import { Minus, Plus } from "lucide-react";

const BUTTON =
  "grid h-full w-11 place-items-center outline-none focus-visible:bg-accent disabled:opacity-35";

/** Angka kecil yang ditambah dan dikurangi satu per satu. */
export function Stepper({
  label,
  value,
  onChange,
  min = 1,
  max = 99,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  return (
    <fieldset
      aria-label={label}
      disabled={disabled}
      className="flex h-11 items-center rounded-lg border border-input bg-card"
    >
      <button
        type="button"
        aria-label={`Kurangi ${label.toLowerCase()}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={BUTTON}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <output className="min-w-8 text-center text-base font-semibold tabular-nums">{value}</output>
      <button
        type="button"
        aria-label={`Tambah ${label.toLowerCase()}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={BUTTON}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </fieldset>
  );
}
