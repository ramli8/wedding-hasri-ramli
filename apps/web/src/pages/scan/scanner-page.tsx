import { Link, useNavigate } from "@tanstack/react-router";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CameraOff,
  ClipboardCheck,
  Flashlight,
  LogOut,
  Pencil,
  RefreshCw,
  SwitchCamera,
  Volume2,
  VolumeX,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BarMenu, BarMenuItem, ThemeMenuItem } from "@/components/device/bar-menu";
import { BigButton } from "@/components/device/controls";
import { HEAD } from "@/components/device/screen";
import { SyncNote } from "@/components/device/sync-note";
import { ThemeProvider } from "@/context/theme-provider";
import { useIsMobile } from "@/hooks/use-mobile";
import { useDocumentTitle } from "@/lib/document-title";
import { useWakeLock } from "@/lib/wake-lock";
import { useBackClose } from "../../lib/back-close.js";
import { deviceErrorText, isStorageLost } from "../../lib/device-error.js";
import { applyUpdate, markInUse, usePwaState } from "../../lib/pwa.js";
import { reloadOnce } from "../../lib/reload-once.js";
import {
  changePax,
  checkIn,
  doorSummary,
  handleScan,
  isVipView,
  type Outcome,
  type RecentCheckin,
  undoCheckin,
  undoRemainingMs,
} from "../../lib/scan/actions.js";
import { useCamera } from "../../lib/scan/camera.js";
import { db, getMeta, pendingCount, setMeta } from "../../lib/scan/db.js";
import { type FeedbackKind, feedback, unlockSound } from "../../lib/scan/feedback.js";
import { syncEngine, useSyncStatus } from "../../lib/scan/sync.js";
import { RecentRow } from "./guest-row.js";
import { HeadcountScreen } from "./headcount-screen.js";
import {
  type OkOutcome,
  OkSheet,
  resultKind,
  type StopOutcome,
  StopSheet,
  TwoActions,
} from "./result-sheet.js";
import { SearchScreen } from "./search-screen.js";
import { Viewfinder } from "./viewfinder.js";
import { type WalkinDraft, WalkinScreen } from "./walkin-screen.js";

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

type Mode = "siap" | "cari" | "tambah";
const NO_DRAFT: WalkinDraft = { name: "", groupId: null };

/**
 * Pintu masuk. HP: kamera dengan tombol di bawahnya. Layar lebar: kamera di kiri, kartunya di kanan.
 * Hasil scan berupa kartu yang menggantikan tombol itu sementara kamera tetap membaca, jadi QR berikutnya bisa langsung
 * didekatkan. Hanya pertanyaan jumlah orang yang menahan pembacaan (di HP juga cari dan tambah tamu,
 * yang menutupi kamera).
 */
function Scanner() {
  const status = useSyncStatus();
  const guestCount = useLiveQuery(() => db.guests.count(), [], 0);
  const summary = useLiveQuery(() => doorSummary(8), [], null);
  const sound = useLiveQuery(async () => (await getMeta("sound")) ?? true, [], true);
  const isMobile = useIsMobile();

  const [mode, setMode] = useState<Mode>("siap");
  /** Hasil yang butuh perhatian penjaga; `need_pax` menahan pembacaan kamera. */
  const [outcome, setOutcome] = useState<Exclude<Outcome, OkOutcome> | null>(null);
  /** Tamu yang terakhir masuk, dan apakah hasilnya sedang tampil. */
  const [last, setLast] = useState<OkOutcome | null>(null);
  const [showing, setShowing] = useState(false);
  /** Layar jumlah orang untuk `last` sedang terbuka. */
  const [editing, setEditing] = useState(false);
  /** Hasil yang baru tampil belum cukup lama terlihat. */
  const [holding, setHolding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [draft, setDraft] = useState(NO_DRAFT);
  /** Naik setiap ada hasil baru. */
  const [shown, setShown] = useState(0);

  useEffect(() => {
    void syncEngine.start();
  }, []);
  useWakeLock();
  useEffect(() => unlockSound(), []);

  const show = useCallback(
    (result: Outcome) => {
      setMode("siap");
      setEditing(false);
      if (result.status !== "need_pax") {
        // Tamu VIP yang berhasil masuk punya bunyi dan getar sendiri.
        const kind: FeedbackKind =
          result.status === "ok" && isVipView(result.view) ? "vip" : result.status;
        feedback(kind, sound);
        setShown((n) => n + 1);
        setHolding(true);
      }
      if (result.status === "ok") {
        setLast(result);
        setShowing(true);
        setOutcome(null);
      } else {
        setShowing(false);
        setOutcome(result);
      }
    },
    [sound],
  );

  const run = useCallback(
    async (action: () => Promise<Outcome>) => {
      markInUse();
      setProblem(null);
      try {
        show(await action());
        return true;
      } catch (err) {
        if (isStorageLost(err) && reloadOnce()) return false;
        setProblem(deviceErrorText(err, "Belum tersimpan. Pindai lagi."));
        // Pesannya ada di atas kamera, yang di HP tertutup layar cari dan tambah tamu.
        setMode("siap");
        return false;
      }
    },
    [show],
  );

  const asking = outcome?.status === "need_pax" ? outcome : null;
  const stopped: StopOutcome | null = outcome && outcome.status !== "need_pax" ? outcome : null;
  const camera = useCamera(
    (raw) => run(() => handleScan(raw, "qr")),
    asking !== null || editing || holding || mode === "tambah" || (isMobile && mode === "cari"),
  );
  const holdMs = stopped ? MIN_STOP_MS : MIN_SHOW_MS;
  // biome-ignore lint/correctness/useExhaustiveDependencies: dihitung ulang untuk setiap hasil
  useEffect(() => {
    const timer = setTimeout(() => setHolding(false), holdMs);
    return () => clearTimeout(timer);
  }, [shown, holdMs]);
  const { dismissLast } = camera;
  const closeOutcome = useCallback(() => {
    setOutcome(null);
    // Ditutup penjaga berarti sudah dibaca: QR berikutnya tidak perlu menunggu.
    setHolding(false);
    dismissLast();
  }, [dismissLast]);

  /** Kembali dari cari atau tambah tamu: QR yang tadi terbaca boleh dibaca lagi. */
  const closeScreen = () => {
    setMode("siap");
    dismissLast();
  };

  useBackClose(mode !== "siap" || asking !== null || editing || stopped !== null, () => {
    if (mode !== "siap") closeScreen();
    else if (editing) setEditing(false);
    else closeOutcome();
  });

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
  const open = (next: Mode, text = "") =>
    flushSync(() => {
      setProblem(null);
      setOutcome(null);
      setShowing(false);
      setTyped(text);
      if (next === "tambah" && text) setDraft({ ...NO_DRAFT, name: text });
      setMode(next);
    });

  // Laptop dan scanner USB: mengetik kapan saja langsung membuka pencarian.
  const canType = mode === "siap" && !asking && !editing && !status.revoked;
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (!canType) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.length !== 1 || event.key === " ") return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (document.querySelector("[role=menu], [role=dialog]")) return;
      event.preventDefault();
      openRef.current("cari", event.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canType]);

  function edit(item: RecentCheckin) {
    const { guest, group, checkinId, pax, scannedAt } = item;
    setLast({ status: "ok", view: { guest, group }, checkinId, pax, scannedAt, method: "search" });
    setShowing(false);
    setEditing(true);
  }

  const recent = summary?.recent ?? [];
  const recentRows = recent.length > 0 && (
    <section aria-label="Baru masuk">
      <ul>
        {recent.map((item) => (
          <RecentRow key={item.checkinId} item={item} onEdit={() => edit(item)} />
        ))}
      </ul>
    </section>
  );
  const editable = recent.find((item) => item.mine && undoRemainingMs(item.scannedAt) > 0);
  const counted = (
    <>
      {summary?.checkedIn ?? 0} dari {guestCount} tamu{isMobile && " masuk"}
    </>
  );
  const kind = stopped ? resultKind(stopped) : last && showing ? resultKind(last) : undefined;
  // Di layar lebar semua layar tambahan menempati kolom kanan.
  const place = "md:absolute md:rounded-[2.25rem] md:p-9";
  // HP mendatar: hasilnya di samping kamera; bertumpuk, gambar kameranya tinggal segaris.
  const sheet =
    "h-[54%] shrink-0 short:max-md:h-full short:max-md:w-1/2 md:absolute md:inset-0 md:h-auto";

  return (
    <main className="on-ground fixed inset-0 flex flex-col gap-3 overflow-hidden short:flex-row px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] font-sans text-foreground md:grid md:grid-cols-[minmax(0,5fr)_minmax(22rem,3fr)] md:gap-5 md:p-5">
      <div className="flex min-h-0 flex-1 flex-col gap-3 md:h-full">
        <header className={HEAD}>
          <span />
          <DoorStatus />
          <span className="justify-self-end">
            <ScannerMenu
              camera={camera}
              sound={sound}
              onProblem={setProblem}
              last={editable}
              onEdit={edit}
            />
          </span>
        </header>
        {/* Blok kamera tidak pernah dilepas dari halaman: stream kamera menempel pada elemen <video>
            ini, dan elemen baru akan tampil hitam. */}
        <section aria-label="Kamera" className="min-h-0 flex-1">
          <Viewfinder camera={camera} disabled={status.revoked} result={kind} shown={shown}>
            <Notices problem={problem} />
          </Viewfinder>
        </section>
      </div>

      <div className="contents md:relative md:block md:min-h-0">
        {stopped ? (
          <StopSheet
            key={shown}
            outcome={stopped}
            onClose={closeOutcome}
            onSearch={() => open("cari")}
            onWalkin={() => open("tambah")}
            className={sheet}
          />
        ) : last && showing ? (
          <OkSheet
            key={`${last.checkinId}-${last.pax}`}
            outcome={last}
            onClose={() => setShowing(false)}
            onEdit={() => setEditing(true)}
            className={sheet}
          />
        ) : (
          <div className="flex shrink-0 flex-col gap-4 pt-1 md:on-card md:h-full md:gap-7 md:rounded-[2.25rem] md:p-9 compact:gap-3 compact:pt-0 short:max-md:w-1/2 short:max-md:justify-center">
            <h1 className="text-center text-[1.0625rem] font-medium text-muted-foreground tabular-nums md:text-start md:text-3xl md:font-bold md:tracking-[-0.02em] md:text-foreground">
              {counted}
            </h1>
            <TwoActions
              disabled={status.revoked}
              onSearch={() => open("cari")}
              onWalkin={() => open("tambah")}
            />
            <div className="hidden min-h-0 flex-1 overflow-y-auto md:block">
              {!isMobile && recentRows}
            </div>
          </div>
        )}

        {mode === "cari" && (
          <SearchScreen
            initial={typed}
            className={place}
            onPick={(guest) => void run(() => checkIn(guest, "search"))}
            onCode={(code) => void run(() => handleScan(code, "code"))}
            onWalkin={(name) => open("tambah", name)}
            onClose={closeScreen}
          >
            {recentRows}
          </SearchScreen>
        )}
        {mode === "tambah" && (
          <WalkinScreen
            draft={draft}
            onDraft={setDraft}
            className={place}
            onPick={async (guest) => {
              if (await run(() => checkIn(guest, "search"))) setDraft(NO_DRAFT);
            }}
            onDone={(result) => {
              setDraft(NO_DRAFT);
              show(result);
            }}
            onClose={closeScreen}
          />
        )}
        {asking && (
          <HeadcountScreen
            view={asking.view}
            className={place}
            onClose={closeOutcome}
            onPick={async (pax) => show(await checkIn(asking.view.guest, asking.method, pax))}
          />
        )}
        {editing && last && (
          <HeadcountScreen
            view={last.view}
            value={last.pax}
            className={place}
            onClose={() => setEditing(false)}
            onPick={async (pax) => {
              if (pax !== last.pax) await changePax(last.checkinId, pax);
              setLast({ ...last, pax });
              setEditing(false);
              setShowing(true);
            }}
            onUndo={async () => {
              await undoCheckin(last.checkinId);
              setEditing(false);
              setShowing(false);
              setLast(null);
            }}
          />
        )}
      </div>
    </main>
  );
}

/** Nama pintu dan, bila ada, yang belum terkirim. */
function DoorStatus() {
  const status = useSyncStatus();
  const auth = useLiveQuery(() => getMeta("auth"), []);
  const pending = useLiveQuery(() => pendingCount(), [], 0);
  return (
    <div className="grid min-w-0 text-center leading-tight">
      <p className="truncate text-[1.1875rem] font-semibold">{auth?.deviceName}</p>
      <SyncNote
        online={status.online}
        pending={pending}
        className="text-[0.9375rem] leading-tight text-muted-foreground"
      />
    </div>
  );
}

function ScannerMenu({
  camera,
  sound,
  onProblem,
  last,
  onEdit,
}: {
  camera: ReturnType<typeof useCamera>;
  sound: boolean;
  onProblem: (problem: string | null) => void;
  /** Tamu terakhir di HP ini yang masih boleh diubah. */
  last: RecentCheckin | undefined;
  onEdit: (item: RecentCheckin) => void;
}) {
  const navigate = useNavigate();
  const event = useLiveQuery(() => getMeta("event"), []);
  const running = camera.state === "running";
  return (
    <BarMenu title={event?.name}>
      {last && undoRemainingMs(last.scannedAt) > 0 && (
        <BarMenuItem icon={Pencil} onSelect={() => onEdit(last)}>
          <span className="truncate">Ubah {last.guest.displayName}</span>
        </BarMenuItem>
      )}
      {running && camera.torch.supported && (
        <BarMenuItem icon={Flashlight} onSelect={() => void camera.toggleTorch()}>
          {camera.torch.on ? "Matikan senter" : "Nyalakan senter"}
        </BarMenuItem>
      )}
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
      <BarMenuItem icon={RefreshCw} onSelect={() => void syncEngine.syncNow()}>
        Sinkronkan
      </BarMenuItem>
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

/** Pemberitahuan di atas gambar kamera. */
function Notices({ problem }: { problem: string | null }) {
  const status = useSyncStatus();
  const pwa = usePwaState();
  const rejected = useLiveQuery(() => db.rejected.count(), [], 0);
  const link = "flex min-h-11 items-center font-semibold underline underline-offset-4";
  return (
    <div className="absolute inset-x-4 top-4 mx-auto grid max-w-md gap-2">
      {status.revoked && (
        <Notice>
          Perangkat ini sudah dicabut admin
          <Link to="/scan/pasang" className={link}>
            Masukkan kode baru
          </Link>
        </Notice>
      )}
      {status.outdated && !status.revoked && (
        <Notice>Aplikasi perlu diperbarui agar bisa sinkron. Check-in tetap tersimpan.</Notice>
      )}
      {pwa.needRefresh && (
        <Notice>
          <span className="flex items-center justify-between gap-3">
            Versi baru tersedia
            <BigButton
              className="min-h-11 px-5 text-base compact:min-h-11"
              onClick={() => void applyUpdate()}
            >
              Perbarui
            </BigButton>
          </span>
        </Notice>
      )}
      {rejected > 0 && (
        <Notice>
          {rejected} perubahan ditolak server
          <Link to="/scan/siap" className={link}>
            Lihat
          </Link>
        </Notice>
      )}
      {problem && <Notice>{problem}</Notice>}
    </div>
  );
}

const Notice = ({ children }: { children: ReactNode }) => (
  <div
    role="alert"
    className="rounded-[1.25rem] bg-background px-5 py-3 text-base font-medium text-foreground shadow-pop"
  >
    {children}
  </div>
);
