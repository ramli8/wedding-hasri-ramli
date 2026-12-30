import { MAX_PAX } from "@wedding/shared";
import { X } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { BigButton } from "@/components/device/controls";
import { COLUMN, DEVICE_CARD, DeviceScreen, RoundButton } from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { deviceErrorText } from "../../lib/device-error.js";
import { type GuestView, isVipView } from "../../lib/scan/actions.js";
import { useEscape } from "./use-escape.js";

const QUESTION = "Berapa orang yang datang?";
const NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1);
/** Ketukan kedua dari ketuk ganda di layar sebelumnya tidak boleh mengenai angka atau pembatalan. */
const ARM_MS = 350;

/**
 * Jumlah orang, satu ketukan langsung mencatat. Dipakai untuk tamu rombongan sebelum masuk, dan untuk
 * mengubah jumlah atau membatalkan check-in yang baru dicatat (2 menit).
 */
export function HeadcountScreen({
  view,
  value,
  onPick,
  onUndo,
  onClose,
  className,
}: {
  view: GuestView;
  /** Jumlah yang sudah tercatat; tidak ada = belum dicatat masuk. */
  value?: number;
  onPick: (pax: number) => Promise<void>;
  onUndo?: () => Promise<void>;
  onClose: () => void;
  className?: string;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const openedAt = useRef(performance.now());
  useEscape(() => !busy.current && onClose());
  const typed = Number(text);
  const { guest, group } = view;

  async function guarded(action: () => Promise<void>) {
    if (busy.current || performance.now() - openedAt.current < ARM_MS) return;
    busy.current = true;
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(deviceErrorText(err, "Belum tersimpan. Ketuk lagi."));
    } finally {
      busy.current = false;
    }
  }

  const link = "press min-h-15 flex-1 text-lg font-semibold compact:min-h-12";
  return (
    <DeviceScreen
      role="alertdialog"
      aria-label={value === undefined ? "Jumlah orang rombongan" : "Ubah jumlah orang"}
      data-hasil={value === undefined ? "need_pax" : "ubah"}
      surface="ground"
      className={className}
    >
      <div className={cn(COLUMN, "flex h-12 shrink-0 justify-end")}>
        <RoundButton icon={X} label="Tutup" onClick={onClose} />
      </div>
      <div className={cn(COLUMN, "shrink-0 px-1 pt-1")}>
        <h2 className="text-[2.375rem] leading-[1.15] font-bold tracking-[-0.03em] text-balance wrap-anywhere compact:text-[1.75rem]">
          {guest.displayName}
        </h2>
        <p className="pt-1 text-[1.1875rem] font-medium text-muted-foreground compact:text-base">
          {QUESTION}
        </p>
        {value === undefined && (isVipView(view) || guest.usherNote) && (
          <p className="pt-1 text-[1.1875rem] font-semibold wrap-anywhere compact:text-base">
            {[isVipView(view) && "VIP", guest.usherNote ?? group?.name].filter(Boolean).join(", ")}
          </p>
        )}
        {error && (
          <p role="alert" className="pt-2 text-lg font-semibold text-destructive-ink">
            {error}
          </p>
        )}
      </div>

      {typing ? (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (typed >= 1 && typed <= MAX_PAX) void guarded(() => onPick(typed));
          }}
          className={cn(COLUMN, "flex min-h-0 flex-1 flex-col gap-3 pt-5")}
        >
          <input
            // biome-ignore lint/a11y/noAutofocus: dibuka khusus untuk mengetik jumlahnya
            autoFocus
            aria-label={QUESTION}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={text}
            onChange={(event) => setText(event.target.value.replace(/\D/g, ""))}
            className={cn(
              DEVICE_CARD,
              "h-36 w-full text-center text-[4.125rem] font-bold tabular-nums outline-none compact:h-24 compact:text-5xl",
            )}
          />
          <BigButton type="submit" disabled={typed < 1 || typed > MAX_PAX}>
            {value === undefined ? "Catat masuk" : "Simpan"}
          </BigButton>
        </form>
      ) : (
        <div
          className={cn(
            COLUMN,
            DEVICE_CARD,
            "mt-5 grid min-h-0 max-h-[32rem] flex-1 grid-cols-3 p-3 compact:mt-3 compact:p-1.5 short:grid-cols-6",
          )}
        >
          {NUMBERS.map((number) => (
            <button
              key={number}
              type="button"
              aria-label={`${number} orang`}
              aria-pressed={number === value}
              onClick={() => void guarded(() => onPick(number))}
              className="press grid min-h-11 place-items-center text-4xl font-semibold tabular-nums"
            >
              <span
                className={cn(
                  "grid size-18 place-items-center rounded-full compact:size-13",
                  number === value && "bg-primary text-primary-foreground",
                )}
              >
                {number}
              </span>
            </button>
          ))}
        </div>
      )}

      <footer className={cn(COLUMN, "flex shrink-0 gap-2 pt-2")}>
        <button
          type="button"
          onClick={() => {
            setText("");
            setTyping(!typing);
          }}
          className={link}
        >
          {typing ? "1 sampai 12" : "Lebih dari 12"}
        </button>
        {onUndo && (
          <button type="button" onClick={() => void guarded(onUndo)} className={link}>
            Batalkan check-in
          </button>
        )}
      </footer>
    </DeviceScreen>
  );
}
