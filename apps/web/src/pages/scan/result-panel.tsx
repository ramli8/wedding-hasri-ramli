import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/device/controls";
import { PeoplePicker } from "@/components/device/headcount";
import { cn } from "@/lib/utils";
import {
  changePax,
  isVipView,
  type Outcome,
  undoCheckin,
  undoRemainingMs,
} from "../../lib/scan/actions.js";
import { formatClock } from "../../lib/scan/format.js";
import {
  RESULT_BODY,
  RESULT_DETAIL,
  RESULT_PANEL,
  RESULT_TITLE,
  StatusBand,
} from "./status-band.js";
import { useEscape } from "./use-escape.js";

export type OkOutcome = Extract<Outcome, { status: "ok" }>;

// Kamera tetap membaca selama panel ini tampil dan tamu berikutnya langsung menggantikannya, jadi
// waktunya longgar. VIP lebih lama supaya penjaga sempat membaca catatan dan menyambut.
const CLOSE_MS = { ok: 4_000, vip: 8_000, edit: 10_000 } as const;
/** Ketukan kedua dari ketuk ganda di layar sebelumnya tidak boleh mengenai "Batalkan check-in". */
const ARM_MS = 350;

/**
 * Tamu berhasil masuk: pita hijau dan namanya, di bawah kamera (HP) atau di kolom kanan (layar
 * lebar). Jumlah orang dan pembatalan bisa langsung diketuk; setiap ketukan memperpanjang waktu
 * tampilnya.
 */
export function ResultPanel({
  outcome,
  editing,
  onClose,
  onPaxChange,
  onUndone,
  onPicking,
  className,
}: {
  outcome: OkOutcome;
  /** Dibuka lagi lewat tombol Ubah, bukan dari scan baru. */
  editing: boolean;
  onClose: () => void;
  onPaxChange: (pax: number) => void;
  onUndone: () => void;
  /** Papan jumlah orang (5+) terbuka: kamera ditahan supaya jumlahnya tidak jatuh ke tamu lain. */
  onPicking: (picking: boolean) => void;
  className?: string;
}) {
  const { view, pax, checkinId } = outcome;
  const vip = isVipView(view);
  const [error, setError] = useState<string | null>(null);
  const [touches, setTouches] = useState(0);
  const [picking, setPicking] = useState(false);
  const busy = useRef(false);
  const openedAt = useRef(performance.now());
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEscape(() => !picking && onClose());

  const closeMs = CLOSE_MS[editing || touches > 0 ? "edit" : vip ? "vip" : "ok"];
  // biome-ignore lint/correctness/useExhaustiveDependencies: setiap ketukan memulai hitungan dari awal
  useEffect(() => {
    if (picking) return;
    const timer = setTimeout(() => closeRef.current(), closeMs);
    return () => clearTimeout(timer);
  }, [closeMs, touches, picking]);

  async function guarded(action: () => Promise<void>) {
    if (busy.current || performance.now() - openedAt.current < ARM_MS) return;
    busy.current = true;
    setTouches((n) => n + 1);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal");
    } finally {
      busy.current = false;
    }
  }

  const note = view.guest.usherNote;
  const detail = [
    view.group?.name,
    view.guest.isRombongan && "Rombongan",
    editing && formatClock(outcome.scannedAt),
  ].filter(Boolean);

  return (
    <section aria-label="Hasil scan" data-hasil="ok" className={cn(RESULT_PANEL, className)}>
      <StatusBand status="ok" onClose={onClose} />
      <div className={RESULT_BODY}>
        <div role="status">
          <h2 className={RESULT_TITLE}>{view.guest.displayName}</h2>
          <p className={RESULT_DETAIL}>{detail.join(" · ")}</p>
          {(vip || note) && (
            <p className="mt-4 flex min-h-14 items-center gap-3 rounded-[14px] bg-primary px-4 py-2 text-[1.3125rem] leading-snug font-semibold text-primary-foreground compact:mt-2.5 compact:min-h-12 compact:text-lg short:mt-1 short:min-h-10 short:py-1">
              {vip && <b className="shrink-0 font-bold">{note ? "VIP" : "Tamu VIP"}</b>}
              {note && (
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="sr-only">Catatan penjaga: </span>
                  {note}
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 compact:gap-2 short:gap-1">
          {error && (
            <p role="alert" className="font-semibold text-destructive-ink">
              {error}
            </p>
          )}
          <PeoplePicker
            value={pax}
            onOpenChange={(open) => {
              setPicking(open);
              setTouches((n) => n + 1);
              onPicking(open);
            }}
            onChange={(next) =>
              void guarded(async () => {
                await changePax(checkinId, next);
                onPaxChange(next);
              })
            }
          />
          <button
            type="button"
            onClick={() =>
              void guarded(async () => {
                await undoCheckin(checkinId);
                onUndone();
              })
            }
            className="press min-h-11 self-center rounded-xl px-5 text-[17px] font-semibold text-muted-foreground active:bg-accent"
          >
            Batalkan check-in
          </button>
        </div>
      </div>
    </section>
  );
}

/** Tamu yang terakhir masuk di pintu ini. Ubah hanya ada selama koreksi masih boleh (2 menit). */
export function LastGuest({
  outcome,
  onEdit,
  className,
}: {
  outcome: OkOutcome;
  onEdit: () => void;
  className?: string;
}) {
  const [editable, setEditable] = useState(() => undoRemainingMs(outcome.scannedAt) > 0);
  useEffect(() => {
    const remaining = undoRemainingMs(outcome.scannedAt);
    setEditable(remaining > 0);
    if (remaining <= 0) return;
    const timer = setTimeout(() => setEditable(false), remaining);
    return () => clearTimeout(timer);
  }, [outcome.scannedAt]);

  return (
    <div className={cn("flex h-18 shrink-0 items-center gap-3 bg-card px-4", className)}>
      <Check
        className="size-7 shrink-0 text-[#2b7a6a] dark:text-[#5fc4ac]"
        strokeWidth={3}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-semibold">{outcome.view.guest.displayName}</p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {outcome.pax} orang · {formatClock(outcome.scannedAt)}
        </p>
      </div>
      {editable && (
        <BigButton
          tone="outline"
          className="min-h-12 text-base"
          aria-label={`Ubah check-in ${outcome.view.guest.displayName}`}
          onClick={onEdit}
        >
          Ubah
        </BigButton>
      )}
    </div>
  );
}
