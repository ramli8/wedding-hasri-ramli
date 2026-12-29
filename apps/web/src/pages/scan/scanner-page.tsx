import { Link, useNavigate } from "@tanstack/react-router";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CameraOff,
  ClipboardCheck,
  LogOut,
  ScanLine,
  Search,
  SwitchCamera,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  AppBar,
  BarMenu,
  BarMenuItem,
  StatusButton,
  ThemeMenuItem,
} from "@/components/device/app-bar";
import { BigButton } from "@/components/device/controls";
import { Alert } from "@/components/kit/alert";
import { ThemeProvider } from "@/context/theme-provider";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { useIsMobile } from "@/hooks/use-mobile";
import { useDocumentTitle } from "@/lib/document-title";
import { cn } from "@/lib/utils";
import { useWakeLock } from "@/lib/wake-lock";
import { applyUpdate, usePwaState } from "../../lib/pwa.js";
import {
  checkIn,
  doorSummary,
  handleScan,
  isVipView,
  type Outcome,
} from "../../lib/scan/actions.js";
import { useCamera } from "../../lib/scan/camera.js";
import { db, getMeta, pendingCount, setMeta } from "../../lib/scan/db.js";
import { type FeedbackKind, feedback, unlockSound } from "../../lib/scan/feedback.js";
import { formatAgo } from "../../lib/scan/format.js";
import { syncEngine, useSyncStatus } from "../../lib/scan/sync.js";
import { PaxPrompt } from "./pax-prompt.js";
import { LastGuest, type OkOutcome, ResultPanel } from "./result-panel.js";
import { SearchPanel } from "./search-panel.js";
import { StopPanel, stopStatus } from "./stop-panel.js";
import { Viewfinder } from "./viewfinder.js";
import { WalkinSheet } from "./walkin-sheet.js";

type Tab = "pindai" | "cari";

/**
 * Setiap nama tampil paling sedikit selama ini sebelum QR berikutnya dibaca; tanpa ini dua HP yang
 * terlihat bersamaan tercatat berurutan begitu cepat sampai nama pertama tidak sempat terlihat.
 */
const MIN_SHOW_MS = 1_000;
/** Peringatan ditahan lebih lama supaya tidak tertimpa sebelum penjaga sempat melihatnya. */
const MIN_STOP_MS = 2_000;

/** Scanner memakai tema (terang/gelap) yang sama dengan panel admin. */
export function ScannerPage() {
  useDocumentTitle("Scanner");
  return (
    <ThemeProvider>
      <Scanner />
    </ThemeProvider>
  );
}

/**
 * Pintu masuk. HP: kamera memenuhi layar, tab bawah Pindai/Cari. Layar lebar: kamera di kiri, cari
 * dan daftar "Baru masuk" di kanan. Tamu yang berhasil masuk tampil di samping atau di bawah kamera
 * yang tetap membaca, begitu juga peringatan (sudah masuk, tidak ditemukan), jadi QR berikutnya bisa
 * langsung didekatkan. Hanya pertanyaan jumlah rombongan yang menahan pembacaan.
 */
function Scanner() {
  const status = useSyncStatus();
  const auth = useLiveQuery(() => getMeta("auth"), []);
  const event = useLiveQuery(() => getMeta("event"), []);
  const guestCount = useLiveQuery(() => db.guests.count(), [], 0);
  const summary = useLiveQuery(() => doorSummary(8), [], null);
  const sound = useLiveQuery(async () => (await getMeta("sound")) ?? true, [], true);
  const { inset: keyboard } = useKeyboardInset();
  const isMobile = useIsMobile();

  /** Hasil yang butuh perhatian penjaga; `need_pax` menahan pembacaan kamera. */
  const [outcome, setOutcome] = useState<Exclude<Outcome, OkOutcome> | null>(null);
  const [last, setLast] = useState<OkOutcome | null>(null);
  /** Panel tamu terakhir: tampil setelah scan ("baru") atau dibuka lewat Ubah ("ubah"). */
  const [panel, setPanel] = useState<"baru" | "ubah" | null>(null);
  /** Hasil yang baru tampil belum cukup lama terlihat. */
  const [holding, setHolding] = useState(false);
  const [walkinOpen, setWalkinOpen] = useState(false);
  /** Papan jumlah orang di panel hasil sedang terbuka. */
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("pindai");
  /** Naik setiap ada hasil baru. */
  const [shown, setShown] = useState(0);

  useEffect(() => {
    void syncEngine.start();
  }, []);
  useWakeLock();
  useEffect(() => unlockSound(), []);

  const show = useCallback(
    (result: Outcome) => {
      if (result.status !== "need_pax") {
        // Tamu VIP yang berhasil masuk punya bunyi dan getar sendiri.
        const kind: FeedbackKind =
          result.status === "ok" && isVipView(result.view) ? "vip" : result.status;
        feedback(kind, sound);
        setShown((n) => n + 1);
        setHolding(true);
        // Hasil di HP selalu tampil di bawah kamera, juga yang berasal dari pencarian atau tamu baru.
        setTab("pindai");
      }
      if (result.status === "ok") {
        setLast(result);
        setPanel("baru");
        setPicking(false);
        setOutcome(null);
      } else {
        setPanel(null);
        setOutcome(result);
      }
    },
    [sound],
  );

  const run = useCallback(
    async (action: () => Promise<Outcome>) => {
      setProblem(null);
      try {
        show(await action());
      } catch (err) {
        setProblem(err instanceof Error ? err.message : "Gagal memproses");
      }
    },
    [show],
  );

  // Di HP kamera berhenti membaca saat tab Cari terbuka; di layar lebar keduanya tampil bersamaan.
  const camera = useCamera(
    (raw) => run(() => handleScan(raw, "qr")),
    outcome?.status === "need_pax" ||
      holding ||
      walkinOpen ||
      (panel !== null && picking) ||
      (isMobile && tab === "cari"),
  );
  const stopped = outcome && outcome.status !== "need_pax" ? outcome : null;
  const holdMs = stopped ? MIN_STOP_MS : MIN_SHOW_MS;
  // biome-ignore lint/correctness/useExhaustiveDependencies: dihitung ulang untuk setiap hasil
  useEffect(() => {
    const timer = setTimeout(() => setHolding(false), holdMs);
    return () => clearTimeout(timer);
  }, [shown, holdMs]);
  // Setelah hasil pencarian ditutup di HP, kembali ke tab Pindai untuk tamu berikutnya.
  const returnToScan = useRef(false);
  const closeOutcome = useCallback(() => {
    setOutcome(null);
    // Ditutup penjaga berarti sudah dibaca: QR berikutnya tidak perlu menunggu.
    setHolding(false);
    if (returnToScan.current) setTab("pindai");
    returnToScan.current = false;
  }, []);

  // Izin kamera yang sudah diberikan: nyalakan otomatis agar penjaga tidak perlu mengetuk lagi.
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya dijalankan sekali saat halaman dibuka
  useEffect(() => {
    void navigator.permissions
      ?.query({ name: "camera" as PermissionName })
      .then((permission) => {
        if (permission.state === "granted") void camera.start();
      })
      .catch(() => {});
  }, []);

  /** Papan ketik HP hanya muncul bila kolomnya difokuskan di dalam ketukan yang sama. */
  const openTab = (next: Tab) => {
    returnToScan.current = false;
    flushSync(() => {
      setOutcome(null);
      setPanel(null);
      setTab(next);
    });
    if (next === "cari") document.getElementById("cari-tamu")?.focus();
  };

  // Di layar lebar tamu terakhir sudah tampil di atas daftar ini, dengan tombol Ubah.
  const recent = (summary?.recent ?? []).filter(
    (item) => isMobile || item.checkinId !== last?.checkinId,
  );
  const showScan = !isMobile || tab === "pindai";
  const showSearch = !isMobile || tab === "cari";
  const lastGuest = last && <LastGuest outcome={last} onEdit={() => setPanel("ubah")} />;
  const panelPlace = isMobile ? "max-h-[78%] min-h-[62%] shrink-0" : "absolute inset-0 z-10";
  const resultPanel = stopped ? (
    <StopPanel
      key={shown}
      outcome={stopped}
      onClose={closeOutcome}
      onSearch={() => openTab("cari")}
      onWalkin={() => {
        closeOutcome();
        setWalkinOpen(true);
      }}
      className={panelPlace}
    />
  ) : last && panel ? (
    <ResultPanel
      key={`${last.checkinId}-${panel}`}
      outcome={last}
      editing={panel === "ubah"}
      onClose={() => setPanel(null)}
      onPaxChange={(pax) => setLast({ ...last, pax })}
      onPicking={setPicking}
      onUndone={() => {
        setPanel(null);
        setLast(null);
      }}
      className={panelPlace}
    />
  ) : null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ground text-foreground">
      <AppBar
        title="Pintu masuk"
        subtitle={[auth?.deviceName, event?.name].filter(Boolean).join(" · ")}
      >
        <SyncStatus />
        <ScannerMenu camera={camera} sound={sound} onProblem={setProblem} />
      </AppBar>

      {/* Pertanyaan jumlah rombongan menutupi semua di bawah bilah atas. */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <Notices problem={problem} />

        <main className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)]">
          {/* Blok kamera tidak pernah dilepas dari halaman, hanya disembunyikan saat tab Cari terbuka:
              stream kamera menempel pada elemen <video> ini, dan elemen baru akan tampil hitam. */}
          <section
            aria-label="Kamera"
            className={cn("min-h-0 flex-1 md:h-full", !showScan && "hidden")}
          >
            <Viewfinder
              camera={camera}
              disabled={status.revoked}
              checkedIn={summary?.checkedIn ?? 0}
              guestCount={guestCount}
              result={stopped ? stopStatus(stopped) : panel === "baru" ? "ok" : undefined}
              shown={shown}
            />
          </section>
          {isMobile && showScan && (resultPanel || lastGuest)}
          {showSearch && (
            <div
              className="relative flex min-h-0 flex-1 flex-col"
              style={{ paddingBottom: keyboard }}
            >
              <SearchPanel
                disabled={status.revoked}
                focusKey={`${outcome === null && !walkinOpen}-${last?.checkinId}-${panel}`}
                recent={recent}
                onPick={(guest) => {
                  returnToScan.current = true;
                  void run(() => checkIn(guest, "search"));
                }}
                onCode={(code) => {
                  returnToScan.current = true;
                  void run(() => handleScan(code, "code"));
                }}
                onTyping={() => {
                  setPanel(null);
                  setOutcome(null);
                }}
                onWalkin={() => setWalkinOpen(true)}
              >
                {!isMobile && last && (
                  <div className="shrink-0 overflow-hidden rounded-2xl">{lastGuest}</div>
                )}
              </SearchPanel>
              {!isMobile && resultPanel}
            </div>
          )}
        </main>

        {/* Bilah tab bawah (HP): Pindai atau Cari. */}
        <nav
          aria-label="Mode"
          className={cn(
            "grid shrink-0 grid-cols-2 gap-1.5 border-t bg-card px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden",
            (resultPanel || keyboard > 0) && "hidden",
          )}
        >
          {(
            [
              ["pindai", "Pindai QR", ScanLine],
              ["cari", "Cari tamu", Search],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => openTab(value)}
              aria-pressed={tab === value}
              className={cn(
                "press flex h-14 items-center justify-center gap-2 rounded-[14px] text-[17px] font-semibold",
                tab === value ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              <Icon className="size-[22px]" aria-hidden />
              {label}
            </button>
          ))}
        </nav>

        {outcome?.status === "need_pax" && (
          <PaxPrompt
            view={outcome.view}
            onCancel={closeOutcome}
            onConfirm={async (pax) => show(await checkIn(outcome.view.guest, outcome.method, pax))}
          />
        )}
      </div>

      <WalkinSheet open={walkinOpen} onClose={() => setWalkinOpen(false)} onDone={show} />
    </div>
  );
}

// --- Bilah atas -----------------------------------------------------------------------------------

/** Status kiriman ringkas; diketuk = kirim sekarang. */
function SyncStatus() {
  const status = useSyncStatus();
  const pending = useLiveQuery(() => pendingCount(), [], 0);
  const queue = pending > 0 ? `${pending} antre` : "";
  const label = status.revoked
    ? "Dicabut"
    : status.online
      ? queue || "Terkirim"
      : ["Offline", queue].filter(Boolean).join(" · ");
  return (
    <StatusButton
      tone={status.revoked ? "error" : status.online && !queue ? "ok" : "warn"}
      label={label}
      title={status.lastSyncAt ? `Sinkron ${formatAgo(status.lastSyncAt)}` : undefined}
      onClick={() => void syncEngine.syncNow()}
    />
  );
}

function ScannerMenu({
  camera,
  sound,
  onProblem,
}: {
  camera: ReturnType<typeof useCamera>;
  sound: boolean;
  onProblem: (problem: string | null) => void;
}) {
  const navigate = useNavigate();
  const running = camera.state === "running";
  return (
    <BarMenu>
      <BarMenuItem icon={sound ? Volume2 : VolumeX} onSelect={() => void setMeta("sound", !sound)}>
        {sound ? "Suara menyala" : "Suara mati"}
      </BarMenuItem>
      {running && camera.canSwitch && (
        <BarMenuItem
          icon={SwitchCamera}
          onSelect={() => void camera.switchCamera().then((failure) => onProblem(failure))}
        >
          {camera.facing === "user" ? "Pakai kamera belakang" : "Pakai kamera depan"}
        </BarMenuItem>
      )}
      {running && (
        <BarMenuItem icon={CameraOff} onSelect={camera.stop}>
          Matikan kamera
        </BarMenuItem>
      )}
      <ThemeMenuItem />
      <BarMenuItem icon={ClipboardCheck} onSelect={() => void navigate({ to: "/scan/siap" })}>
        Uji kesiapan
      </BarMenuItem>
      <BarMenuItem icon={LogOut} danger onSelect={() => void navigate({ to: "/scan/pasang" })}>
        Lepas perangkat
      </BarMenuItem>
    </BarMenu>
  );
}

// --- Pemberitahuan --------------------------------------------------------------------------------

function Notices({ problem }: { problem: string | null }) {
  const status = useSyncStatus();
  const pwa = usePwaState();
  const rejected = useLiveQuery(() => db.rejected.count(), [], 0);
  if (!status.revoked && !status.outdated && !pwa.needRefresh && rejected === 0 && !problem) {
    return null;
  }
  return (
    <div className="flex max-h-[40dvh] shrink-0 flex-col gap-2 overflow-y-auto p-3">
      {status.revoked && (
        <Alert tone="error">
          Perangkat ini sudah dicabut oleh admin. Scan dinonaktifkan.{" "}
          <Link to="/scan/pasang" className="font-medium underline">
            Masukkan kode baru
          </Link>
        </Alert>
      )}
      {status.outdated && !status.revoked && (
        <Alert tone="error">
          Aplikasi perlu diperbarui agar bisa sinkron. Scan tetap berjalan dan datanya aman
          tersimpan di perangkat.
        </Alert>
      )}
      {pwa.needRefresh && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3 ps-4">
          <p className="text-base">Versi baru aplikasi tersedia.</p>
          <BigButton className="min-h-12 text-base" onClick={() => void applyUpdate()}>
            Perbarui
          </BigButton>
        </div>
      )}
      {rejected > 0 && (
        <Alert>
          {rejected} perubahan ditolak server (mis. lewat batas koreksi). Lihat di Uji kesiapan.
        </Alert>
      )}
      {problem && <Alert tone="error">{problem}</Alert>}
    </div>
  );
}
