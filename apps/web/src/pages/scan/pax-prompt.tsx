import { useState } from "react";
import { HeadcountPad } from "@/components/device/headcount";
import { Alert } from "@/components/kit/alert";
import { type GuestView, isVipView } from "../../lib/scan/actions.js";
import { useEscape } from "./use-escape.js";

/**
 * Tamu rombongan: penjaga memilih jumlah orang yang datang, satu ketukan langsung mencatat. Salah
 * ketuk masih bisa diubah selama 2 menit. Di atas 12 orang jumlahnya diketik.
 */
export function PaxPrompt({
  view,
  onConfirm,
  onCancel,
}: {
  view: GuestView;
  onConfirm: (pax: number) => Promise<void>;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEscape(() => !busy && onCancel());

  async function confirm(pax: number) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(pax);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat");
      setBusy(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-label="Jumlah orang rombongan"
      data-hasil="need_pax"
      className="absolute inset-0 z-40 overflow-y-auto bg-ground text-foreground duration-150 animate-in fade-in"
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-4 p-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] md:justify-center short:grid short:max-w-4xl short:grid-cols-2 short:gap-6">
        <div>
          <h2 className="text-3xl leading-tight font-bold tracking-tight [overflow-wrap:anywhere]">
            {view.guest.displayName}
          </h2>
          <p className="mt-0.5 text-[17px] text-muted-foreground">
            {[isVipView(view) && "VIP", "Rombongan", view.group?.name].filter(Boolean).join(" · ")}
          </p>
          {view.guest.usherNote && (
            <div className="mt-3 rounded-2xl bg-card px-4 py-3">
              <p className="text-sm font-medium text-muted-foreground">Catatan penjaga</p>
              <p className="text-xl font-semibold">{view.guest.usherNote}</p>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-3 md:flex-none">
          <HeadcountPad
            busy={busy}
            submitLabel="Catat masuk"
            showQuestion
            onPick={(pax) => void confirm(pax)}
            onCancel={onCancel}
          />
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      </div>
    </div>
  );
}
