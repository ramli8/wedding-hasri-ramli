import {
  Check,
  type LucideIcon,
  Pencil,
  ScanLine,
  Search,
  TriangleAlert,
  UserPlus,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/device/controls";
import { RoundButton } from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { isVipView, type Outcome } from "../../lib/scan/actions.js";
import { correctedNow } from "../../lib/scan/clock.js";
import { formatAgo, formatMoment } from "../../lib/scan/format.js";
import { useSyncStatus } from "../../lib/scan/sync.js";
import { useEscape } from "./use-escape.js";

export type OkOutcome = Extract<Outcome, { status: "ok" }>;
export type StopOutcome = Extract<Outcome, { status: "already" | "invalid" }>;

/**
 * Warna per hasil, sama di tampilan terang dan gelap: tanda bulat di kartu, garis tepi kamera, dan
 * kilatnya. Hijaunya kebiruan dan merahnya jingga supaya tetap berbeda di mata buta warna merah-hijau;
 * ikon dan kata selalu menyertainya. VIP dibedakan oleh kartunya yang cokelat (krem di mode gelap).
 */
export const RESULT = {
  ok: {
    text: "Silakan masuk",
    Icon: Check,
    badge: "bg-ok text-white",
    ring: "border-ok",
    flash: "bg-ok",
  },
  vip: {
    text: "Silakan masuk",
    Icon: Check,
    badge: "bg-vip text-result-ink dark:bg-result-ink dark:text-white",
    ring: "border-primary",
    flash: "bg-vip",
  },
  already: {
    text: "Sudah masuk",
    Icon: TriangleAlert,
    badge: "bg-twice text-result-ink",
    ring: "border-twice",
    flash: "bg-twice",
  },
  unknown: {
    text: "Tidak ditemukan",
    Icon: Search,
    badge: "bg-unknown text-white",
    ring: "border-unknown",
    flash: "bg-unknown",
  },
  foreign: {
    text: "Bukan QR undangan",
    Icon: ScanLine,
    badge: "bg-unknown text-white",
    ring: "border-unknown",
    flash: "bg-unknown",
  },
} as const satisfies Record<
  string,
  { text: string; Icon: LucideIcon; badge: string; ring: string; flash: string }
>;
export type ResultKind = keyof typeof RESULT;

export const resultKind = (outcome: OkOutcome | StopOutcome): ResultKind => {
  if (outcome.status === "ok") return isVipView(outcome.view) ? "vip" : "ok";
  return outcome.status === "already" ? "already" : outcome.reason;
};

// Kamera tetap membaca selama lembar ini tampil dan tamu berikutnya langsung menggantikannya, jadi
// waktunya longgar. VIP lebih lama supaya penjaga sempat membaca catatan dan menyambut.
const CLOSE_MS = { ok: 4_000, vip: 8_000 } as const;

const NAME =
  "leading-[1.12] font-bold tracking-[-0.032em] text-balance wrap-anywhere text-[2.625rem] md:text-[3.25rem] compact:text-[2rem] short:text-3xl";
const DETAIL =
  "pt-1.5 text-[1.1875rem] font-medium text-muted-foreground wrap-anywhere md:text-[1.375rem] compact:pt-1 compact:text-lg";

/** Kerangka kartu hasil: status di atas, isi di tengah, tindakan di dekat jempol. */
function Sheet({
  kind,
  alert,
  onClose,
  className,
  actions,
  children,
}: {
  kind: ResultKind;
  /** Bertahan sampai ditutup; hasil lain menutup sendiri. */
  alert?: boolean;
  onClose: () => void;
  className?: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  const { text, Icon, badge } = RESULT[kind];
  useEscape(onClose);
  return (
    <section
      role={alert ? "alert" : "status"}
      aria-label="Hasil scan"
      data-hasil={alert ? (kind === "already" ? "already" : "invalid") : "ok"}
      className={cn(
        "flex flex-col overflow-y-auto rounded-[2.25rem] p-5 duration-150 animate-in fade-in md:p-9 compact:p-4",
        kind === "vip" ? "bg-primary text-primary-foreground" : "on-card",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-3">
        <p className="flex min-w-0 flex-1 items-center gap-3 text-[1.4375rem] leading-tight font-bold tracking-[-0.02em] text-balance md:text-3xl compact:text-[1.375rem]">
          <span
            className={cn(
              "grid size-13 shrink-0 place-items-center rounded-full md:size-16 compact:size-12",
              badge,
            )}
          >
            <Icon className="size-7.5 compact:size-6.5" strokeWidth={3} aria-hidden />
          </span>
          {text}
        </p>
        {alert && <RoundButton icon={X} label="Tutup" onClick={onClose} />}
      </div>
      {children}
      <div className="flex shrink-0 flex-col gap-3 pt-4 compact:pt-2">{actions}</div>
    </section>
  );
}

/** Tamu berhasil masuk. Tombol jumlah orang membuka layar jumlah, tempat check-in juga dibatalkan. */
export function OkSheet({
  outcome,
  onClose,
  onEdit,
  className,
}: {
  outcome: OkOutcome;
  onClose: () => void;
  onEdit: () => void;
  className?: string;
}) {
  const { view, pax } = outcome;
  const vip = isVipView(view);
  const note = view.guest.usherNote;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const timer = setTimeout(() => close.current(), CLOSE_MS[vip || note ? "vip" : "ok"]);
    return () => clearTimeout(timer);
  }, [vip, note]);

  return (
    <Sheet
      kind={vip ? "vip" : "ok"}
      onClose={onClose}
      className={className}
      actions={
        <BigButton
          tone={vip ? "onPrimary" : "outline"}
          icon={Pencil}
          onClick={onEdit}
          aria-label={`${pax} orang, ubah`}
        >
          {pax} orang
        </BigButton>
      }
    >
      {vip ? (
        <div className="my-auto py-3 ps-1 compact:py-2">
          <p
            aria-hidden
            className="-ms-1 text-[6rem] leading-none font-bold tracking-[-0.04em] text-vip md:text-[8.5rem] dark:text-primary-foreground compact:text-6xl short:text-5xl"
          >
            VIP
          </p>
          <h2 className="pt-2 text-[2rem] leading-[1.15] font-bold tracking-[-0.03em] text-balance wrap-anywhere md:text-[2.5rem] compact:pt-0.5 compact:text-[1.625rem]">
            <span className="sr-only">VIP </span>
            {view.guest.displayName}
          </h2>
          <p className="pt-1 text-xl leading-snug font-medium opacity-80 wrap-anywhere md:text-2xl compact:text-lg">
            {note ?? view.group?.name}
          </p>
        </div>
      ) : (
        <div className="my-auto py-3 ps-1 compact:py-2">
          <h2 className={NAME}>{view.guest.displayName}</h2>
          <p className={DETAIL}>{view.group?.name}</p>
          {note && <p className="pt-3 text-xl font-semibold wrap-anywhere">{note}</p>}
        </div>
      )}
    </Sheet>
  );
}

/**
 * Hasil yang butuh perhatian (sudah masuk, kode tidak ditemukan, bukan QR undangan). Bertahan sampai
 * ditutup atau diganti QR berikutnya, dan selalu memberi langkah berikutnya: buku tamu mencatat, bukan
 * menolak tamu di depan.
 */
export function StopSheet({
  outcome,
  onClose,
  onSearch,
  onWalkin,
  className,
}: {
  outcome: StopOutcome;
  onClose: () => void;
  onSearch: () => void;
  onWalkin: () => void;
  className?: string;
}) {
  const already = outcome.status === "already";
  return (
    <Sheet
      alert
      kind={resultKind(outcome)}
      onClose={onClose}
      className={className}
      actions={
        already ? (
          <BigButton tone="outline" onClick={onWalkin}>
            Catat tamu lain
          </BigButton>
        ) : (
          <TwoActions onSearch={onSearch} onWalkin={onWalkin} />
        )
      }
    >
      <div className="my-auto py-3 ps-1 compact:py-2">
        {already ? (
          <AlreadyIn outcome={outcome} />
        ) : outcome.reason === "foreign" ? (
          <h2 className={cn(NAME, "text-4xl md:text-5xl")}>Minta tamu membuka tiketnya</h2>
        ) : (
          <UnknownCode code={outcome.code} />
        )}
      </div>
    </Sheet>
  );
}

/** Yang ditonjolkan waktunya: baru saja = terbaca dua kali, sudah lama = kodenya dipakai lagi. */
function AlreadyIn({ outcome }: { outcome: Extract<StopOutcome, { status: "already" }> }) {
  const [now, setNow] = useState(correctedNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(correctedNow()), 10_000);
    return () => clearInterval(timer);
  }, []);
  const { by } = outcome;
  return (
    <>
      <h2 className={NAME}>{outcome.view.guest.displayName}</h2>
      <p className={cn(DETAIL, "first-letter:uppercase")}>
        {formatAgo(Date.parse(outcome.scannedAt), now)} {by === "admin" ? "oleh admin" : `di ${by}`}
      </p>
    </>
  );
}

function UnknownCode({ code }: { code: string }) {
  const { lastSyncAt } = useSyncStatus();
  return (
    <>
      <h2 className={cn(NAME, "break-all")}>{code}</h2>
      {/* Tamu yang ditambahkan admin setelah waktu ini belum dikenal HP yang sedang offline. */}
      {lastSyncAt && (
        <p className={DETAIL}>
          Data HP ini diperbarui {formatMoment(lastSyncAt).replace(/^Pukul /, "")}
        </p>
      )}
    </>
  );
}

/** Cari nama dan Tambah tamu berdampingan: di layar siap dan saat kode tidak ditemukan. */
export function TwoActions({
  onSearch,
  onWalkin,
  disabled,
}: {
  onSearch: () => void;
  onWalkin: () => void;
  disabled?: boolean;
}) {
  const shape =
    "min-h-17 gap-2 px-1.5 text-lg whitespace-nowrap compact:min-h-14 compact:text-[1.0625rem]";
  return (
    <div className="grid grid-cols-2 gap-3 short:max-md:grid-cols-1">
      <BigButton icon={Search} disabled={disabled} onClick={onSearch} className={shape}>
        Cari nama
      </BigButton>
      <BigButton
        tone="outline"
        icon={UserPlus}
        disabled={disabled}
        onClick={onWalkin}
        className={shape}
      >
        Tambah tamu
      </BigButton>
    </div>
  );
}
