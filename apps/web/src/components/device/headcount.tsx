import { MAX_PAX } from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { BottomSheet } from "@/components/device/bottom-sheet";
import { BIG_INPUT, BigButton } from "@/components/device/controls";
import { cn } from "@/lib/utils";

const QUESTION = "Berapa orang yang datang?";
const NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1);
const QUICK = [1, 2, 3, 4] as const;

/** Papan 1 sampai 12, satu ketukan langsung memilih. Di atas 12 orang jumlahnya diketik. */
export function HeadcountPad({
  busy = false,
  submitLabel,
  showQuestion = false,
  onPick,
  onCancel,
}: {
  busy?: boolean;
  /** Tombol setelah mengetik jumlahnya. */
  submitLabel: string;
  /** Tulis pertanyaannya di atas papan (di dalam lembar, pertanyaannya sudah jadi judul). */
  showQuestion?: boolean;
  onPick: (pax: number) => void;
  onCancel?: () => void;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const typed = Math.trunc(Number(text));
  const valid = typed >= 1 && typed <= MAX_PAX;

  return (
    <>
      {typing ? (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (valid) onPick(typed);
          }}
          className="flex flex-col gap-3"
        >
          <label
            htmlFor="jumlah-rombongan"
            className={showQuestion ? "text-lg font-semibold" : "sr-only"}
          >
            {QUESTION}
          </label>
          <input
            id="jumlah-rombongan"
            // biome-ignore lint/a11y/noAutofocus: dibuka khusus untuk mengetik jumlahnya
            autoFocus
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={text}
            onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
            className={cn(BIG_INPUT, "h-20 text-center text-4xl font-bold tabular-nums")}
          />
          <BigButton type="submit" disabled={busy || !valid}>
            {submitLabel}
          </BigButton>
        </form>
      ) : (
        <>
          {showQuestion && <p className="text-lg font-semibold">{QUESTION}</p>}
          <div className="grid max-h-[26.5rem] flex-1 auto-rows-[minmax(3.5rem,1fr)] grid-cols-3 gap-2.5 md:min-h-96 short:min-h-0 short:auto-rows-[3rem] short:grid-cols-4">
            {NUMBERS.map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`${value} orang`}
                disabled={busy}
                onClick={() => onPick(value)}
                className="press rounded-2xl border-[1.5px] border-input bg-card text-[2rem] font-bold tabular-nums active:border-primary active:bg-primary active:text-primary-foreground short:text-2xl"
              >
                {value}
              </button>
            ))}
          </div>
        </>
      )}
      <div className={cn("grid gap-3", onCancel && "compact:grid-cols-2")}>
        <BigButton tone="outline" onClick={() => setTyping(!typing)} disabled={busy}>
          {typing ? "1 sampai 12" : "Lebih dari 12"}
        </BigButton>
        {onCancel && (
          <BigButton tone="outline" onClick={onCancel} disabled={busy}>
            Batal
          </BigButton>
        )}
      </div>
    </>
  );
}

/**
 * Jumlah orang dalam satu ketukan: 1 sampai 4, atau 5+ yang membuka papan angka. Setelah dipilih
 * lewat papan, tombol terakhir menampilkan jumlahnya.
 */
export function PeoplePicker({
  value,
  onChange,
  onOpenChange,
}: {
  value: number;
  onChange: (value: number) => void;
  /** Papan angka terbuka atau tertutup; dipakai scanner untuk menahan pembacaan kamera. */
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const toggle = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const many = value > QUICK.length;
  const button = (selected: boolean) =>
    cn(
      "press h-15 min-w-0 rounded-[14px] border-[1.5px] text-[1.625rem] font-bold tabular-nums compact:h-14 compact:text-2xl short:h-12",
      selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
    );

  return (
    <fieldset className="m-0 w-full min-w-0 border-0 p-0 text-start">
      <legend className="mb-1.5 text-base font-semibold">Jumlah orang</legend>
      <div className="grid grid-cols-5 gap-2">
        {QUICK.map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} orang`}
            aria-pressed={n === value}
            onClick={() => n !== value && onChange(n)}
            className={button(n === value)}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          aria-label={many ? `${value} orang, ketuk untuk ubah` : "5 orang atau lebih"}
          aria-pressed={many}
          onClick={() => toggle(true)}
          className={button(many)}
        >
          {many ? value : "5+"}
        </button>
      </div>
      <BottomSheet open={open} onClose={() => toggle(false)} title={QUESTION}>
        <HeadcountPad
          submitLabel="Pilih"
          onPick={(pax) => {
            toggle(false);
            if (pax !== value) onChange(pax);
          }}
        />
      </BottomSheet>
    </fieldset>
  );
}
