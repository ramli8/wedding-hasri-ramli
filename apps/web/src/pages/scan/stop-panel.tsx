import { type ReactNode, useEffect, useState } from "react";
import { BigButton } from "@/components/device/controls";
import { cn } from "@/lib/utils";
import { isVipView, type Outcome } from "../../lib/scan/actions.js";
import { correctedNow } from "../../lib/scan/clock.js";
import { formatAgo, formatMoment } from "../../lib/scan/format.js";
import { useSyncStatus } from "../../lib/scan/sync.js";
import {
  RESULT_BODY,
  RESULT_DETAIL,
  RESULT_FACT,
  RESULT_NOTE,
  RESULT_PANEL,
  RESULT_TITLE,
  type ScanStatus,
  StatusBand,
} from "./status-band.js";
import { useEscape } from "./use-escape.js";

export type StopOutcome = Extract<Outcome, { status: "already" | "invalid" }>;

export const stopStatus = (outcome: StopOutcome): ScanStatus =>
  outcome.status === "already" ? "already" : outcome.reason;

/**
 * Hasil scan yang butuh perhatian (sudah masuk, kode tidak ditemukan, bukan QR undangan), di tempat
 * yang sama dengan ResultPanel. Bertahan sampai ditutup atau diganti QR berikutnya, dan selalu
 * memberi langkah berikutnya: buku tamu mencatat, bukan menolak tamu di depan.
 */
export function StopPanel({
  outcome,
  onClose,
  onSearch,
  onWalkin,
  className,
}: {
  outcome: StopOutcome;
  onClose: () => void;
  onSearch: () => void;
  /** Membuka lembar "Tamu baru". */
  onWalkin: () => void;
  className?: string;
}) {
  useEscape(onClose);
  return (
    <div
      role="alert"
      aria-label="Hasil scan"
      data-hasil={outcome.status}
      className={cn(RESULT_PANEL, className)}
    >
      <StatusBand status={stopStatus(outcome)} onClose={onClose} />
      <div className={RESULT_BODY}>
        {outcome.status === "already" ? (
          <>
            <AlreadyIn outcome={outcome} />
            <BigButton tone="outline" onClick={onWalkin}>
              Catat tamu lain
            </BigButton>
          </>
        ) : (
          <>
            {outcome.reason === "foreign" ? (
              <p className={RESULT_FACT}>Minta tamu membuka tiketnya</p>
            ) : (
              <UnknownCode code={outcome.code} />
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <BigButton tone="outline" onClick={onWalkin}>
                Tamu baru
              </BigButton>
              <BigButton onClick={onSearch}>Cari nama</BigButton>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Yang ditonjolkan waktunya: baru saja = terbaca dua kali, sudah lama = kodenya dipakai lagi. */
function AlreadyIn({ outcome }: { outcome: Extract<StopOutcome, { status: "already" }> }) {
  const { view, scannedAt, by, pax } = outcome;
  const [now, setNow] = useState(correctedNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(correctedNow()), 10_000);
    return () => clearInterval(timer);
  }, []);
  const at = Date.parse(scannedAt);
  return (
    <div>
      <h2 className={RESULT_TITLE}>{view.guest.displayName}</h2>
      <p className={RESULT_DETAIL}>
        {[isVipView(view) && "VIP", view.group?.name, view.guest.isRombongan && "Rombongan"]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <Facts>
        <p className={RESULT_FACT}>{formatAgo(at, now)}</p>
        <p className={RESULT_NOTE}>{`${formatMoment(at, now)} · ${by} · ${pax} orang`}</p>
      </Facts>
    </div>
  );
}

function UnknownCode({ code }: { code: string }) {
  const { lastSyncAt } = useSyncStatus();
  return (
    <div>
      <p className={RESULT_NOTE}>Kode tidak ada di daftar HP ini</p>
      <p className={cn(RESULT_FACT, "tracking-wide break-all")}>{code}</p>
      {/* Tamu yang ditambahkan admin setelah waktu ini belum dikenal HP yang sedang offline. */}
      {lastSyncAt && (
        <p className={RESULT_NOTE}>Data diperbarui {formatMoment(lastSyncAt).toLowerCase()}</p>
      )}
    </div>
  );
}

const Facts = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 border-t pt-4 compact:mt-2.5 compact:pt-2.5 short:mt-1.5 short:pt-1.5">
    {children}
  </div>
);
