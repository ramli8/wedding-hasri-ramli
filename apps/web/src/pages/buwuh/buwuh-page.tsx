import { useNavigate } from "@tanstack/react-router";
import { type BuwuhItem, type BuwuhKind, buwuhKind, formatBuwuhItems } from "@wedding/shared";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  Banknote,
  Check,
  CircleAlert,
  History,
  LogOut,
  Package,
  RefreshCw,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppBar,
  BarMenu,
  BarMenuItem,
  StatusButton,
  ThemeMenuItem,
} from "@/components/device/app-bar";
import { BigButton } from "@/components/device/controls";
import { ThemeProvider } from "@/context/theme-provider";
import { useDocumentTitle } from "@/lib/document-title";
import { cn } from "@/lib/utils";
import { useWakeLock } from "@/lib/wake-lock";
import {
  addEntry,
  type BuwuhRow,
  buwuhDb,
  canEdit,
  deleteEntry,
  frequentAddresses,
  getBuwuhMeta,
  getCatalog,
  releaseBuwuh,
  setBuwuhMeta,
  updateEntry,
  visibleEntries,
} from "../../lib/buwuh/db.js";
import { startBuwuhSync, useBuwuhSyncStatus } from "../../lib/buwuh/sync.js";
import { formatRupiah } from "../../lib/format.js";
import { feedback, unlockSound } from "../../lib/scan/feedback.js";
import { formatClock } from "../../lib/scan/format.js";
import { ConfirmDialog } from "./confirm-dialog.js";
import { GoodsGrid, QuantityPanel, QuantitySheet } from "./goods-grid.js";
import { HistoryView } from "./history-view.js";
import { type Money, MoneyPad, MoneyTotal, NO_MONEY } from "./money-pad.js";
import { NameSheet } from "./name-sheet.js";

type View = "catat" | "riwayat";

/** Kabar "tersimpan" menempati tempat yang sedang kosong, jadi boleh lama; ketukan baru menutupnya. */
const FLASH_MS = 8000;

/** `id`: catatan yang baru disimpan, supaya bisa langsung diubah. */
type Flash = { tone: "ok" | "error"; text: string; detail?: string; id?: string };

/**
 * HP meja buwuh, dibuat seperti aplikasi kasir: pilih Uang atau Barang (satu pemberi selalu salah
 * satu), ketuk jumlahnya, Lanjut, isi nama dan alamat, Simpan. Catatan disimpan di HP lebih dulu
 * sehingga meja tetap jalan tanpa internet, lalu dikirim ke server setiap ada sinyal.
 */
export function BuwuhPage() {
  return (
    <ThemeProvider>
      <BuwuhScreen />
    </ThemeProvider>
  );
}

function BuwuhScreen() {
  useDocumentTitle("Meja buwuh");
  const [view, setView] = useState<View>("catat");
  const [money, setMoney] = useState<Money>(NO_MONEY);
  const [items, setItems] = useState<BuwuhItem[]>([]);
  /** Barang yang jumlahnya sedang diatur dari papan angka. */
  const [selected, setSelected] = useState<string | null>(null);
  const [quantityOf, setQuantityOf] = useState<BuwuhItem | "baru" | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [editing, setEditing] = useState<BuwuhRow | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  /** Layar asal sebelum mengubah catatan: Riwayat, atau Catat bila lewat kabar "tersimpan". */
  const [editFrom, setEditFrom] = useState<View>("riwayat");
  const syncRef = useRef<ReturnType<typeof startBuwuhSync> | null>(null);

  useEffect(() => {
    const sync = startBuwuhSync();
    syncRef.current = sync;
    return () => sync.stop();
  }, []);
  const syncNow = () => syncRef.current?.now();
  useWakeLock();
  useEffect(() => unlockSound(), []);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  // undefined = masih dibaca, null = belum dipilih.
  const mode = useLiveQuery(async () => (await getBuwuhMeta("mode")) ?? null, [], undefined);
  const rows = useLiveQuery(() => visibleEntries(), [], [] as BuwuhRow[]);
  const catalog = useLiveQuery(() => getCatalog(), [], null);
  // Alamat pilihan dari admin; selama admin belum mengisinya, alamat yang sering dicatat di HP ini.
  const adminAddresses = useLiveQuery(async () => (await getBuwuhMeta("addresses")) ?? [], [], []);
  const addresses = useMemo(
    () => (adminAddresses.length > 0 ? adminAddresses : frequentAddresses(rows)),
    [adminAddresses, rows],
  );

  // Catatan lama dibuka sesuai jenisnya sendiri; catatan baru mengikuti jenis meja.
  const kind: BuwuhKind = editing ? buwuhKind(editing) : (mode ?? "uang");
  const { amount } = money;
  const ready = kind === "uang" ? amount > 0 : items.length > 0;
  const summary = kind === "uang" ? formatRupiah(amount) : formatBuwuhItems(items);

  // Nama yang sudah dicatat di HP ini: bisa orang lain, bisa juga tercatat dua kali.
  const typedName = name.trim().toLowerCase();
  const twin =
    typedName &&
    rows.find((row) => row.id !== editing?.id && row.name.trim().toLowerCase() === typedName);
  const known = twin
    ? [
        twin.address,
        twin.amount > 0 ? formatRupiah(twin.amount) : formatBuwuhItems(twin.items),
        formatClock(twin.recordedAt),
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  function clear() {
    setMoney(NO_MONEY);
    setItems([]);
    setSelected(null);
  }

  function reset() {
    clear();
    setName("");
    setAddress("");
    setEditing(null);
  }

  function startEdit(row: BuwuhRow | undefined) {
    if (!row || !canEdit(row)) return;
    setEditFrom(view);
    setFlash(null);
    setEditing(row);
    setMoney({ amount: row.amount, taps: [] });
    setItems(row.items);
    setSelected(row.items[0]?.name ?? null);
    setName(row.name);
    setAddress(row.address ?? "");
    setView("catat");
  }

  async function save() {
    setBusy(true);
    try {
      const draft = {
        name: name.trim(),
        address: address.trim() || null,
        amount: kind === "uang" ? amount : 0,
        items:
          kind === "barang"
            ? items.map((item) => ({ ...item, name: item.name.trim(), unit: item.unit.trim() }))
            : [],
      };
      if (editing) await updateEntry(editing.id, draft);
      const id = editing?.id ?? (await addEntry(draft));
      feedback("ok", true);
      setFlash({
        tone: "ok",
        text: `${draft.name} tersimpan`,
        detail: [summary, draft.address].filter(Boolean).join(" · "),
        id,
      });
      setSheetOpen(false);
      reset();
      syncNow();
      if (editing) setView(editFrom);
    } catch (err) {
      setFlash({ text: err instanceof Error ? err.message : "Gagal menyimpan", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (mode === undefined) return <div className="min-h-svh bg-ground" />;
  if (mode === null) return <ModePicker onPick={(value) => void setBuwuhMeta("mode", value)} />;

  const saved = flash?.tone === "ok" && !ready && !editing;
  const flashCard = flash && (
    <FlashCard
      flash={flash}
      onEdit={
        view === "catat" && flash.id
          ? () => startEdit(rows.find((row) => row.id === flash.id))
          : undefined
      }
    />
  );

  return (
    <div className="flex min-h-svh flex-col bg-ground text-foreground">
      <TopBar
        mode={mode}
        view={view}
        count={rows.length}
        onHistory={() => setView("riwayat")}
        onBack={() => setView("catat")}
        onSync={syncNow}
      />

      {(flash?.tone === "error" || view === "riwayat") && flashCard && (
        <div className="mx-auto w-full max-w-lg px-4 pt-4">{flashCard}</div>
      )}

      {view === "riwayat" ? (
        <main className="mx-auto w-full max-w-lg flex-1">
          <HistoryView rows={rows} onPick={startEdit} />
        </main>
      ) : (
        <>
          <main className="mx-auto flex w-full max-w-lg short:max-w-3xl flex-1 flex-col gap-2.5 px-4 pt-4 pb-2.5">
            {editing && (
              <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-warning-soft py-1.5 ps-4 pe-2 text-base text-warning-ink">
                <span className="min-w-0 flex-1 truncate">
                  Mengubah catatan <b>{editing.name}</b>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setView(editFrom);
                  }}
                  className="h-11 shrink-0 px-2 font-bold underline underline-offset-2"
                >
                  Batal
                </button>
              </div>
            )}

            {kind === "uang" ? (
              <>
                {saved ? flashCard : <MoneyTotal money={money} onChange={setMoney} />}
                <MoneyPad money={money} onChange={setMoney} />
              </>
            ) : (
              catalog && (
                <GoodsGrid
                  catalog={catalog}
                  items={items}
                  selected={selected}
                  onSelect={setSelected}
                  onChange={setItems}
                  onOther={() => setQuantityOf("baru")}
                />
              )
            )}
          </main>

          {/* Menempel di dasar layar: papan jumlah barang dan tombol utama selalu terjangkau jempol. */}
          <footer
            className={cn(
              "sticky bottom-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] compact:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
              kind === "barang" ? "border-t bg-card pt-1" : "bg-ground pt-1.5",
            )}
          >
            <div className="mx-auto flex max-w-lg short:max-w-3xl flex-col gap-2.5">
              {kind === "barang" && (
                <QuantityPanel
                  items={items}
                  selected={selected}
                  onChange={setItems}
                  onEdit={setQuantityOf}
                />
              )}
              {kind === "barang" && saved ? (
                flashCard
              ) : (
                <div className="flex gap-2.5">
                  <BigButton
                    tone="outline"
                    className="min-h-16 compact:min-h-14"
                    disabled={!ready}
                    onClick={clear}
                  >
                    Kosongkan
                  </BigButton>
                  <BigButton
                    className="min-h-16 flex-1 compact:min-h-14"
                    disabled={!ready}
                    onClick={() => setSheetOpen(true)}
                  >
                    {editing ? "Lanjut" : "Lanjut: isi nama"}
                  </BigButton>
                </div>
              )}
            </div>
          </footer>
        </>
      )}

      <QuantitySheet
        editing={quantityOf}
        items={items}
        onClose={() => setQuantityOf(null)}
        onChange={setItems}
        onSelect={setSelected}
      />

      <NameSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        summary={summary}
        known={known}
        name={name}
        address={address}
        onNameChange={setName}
        onAddressChange={setAddress}
        addresses={addresses}
        editing={editing !== null}
        busy={busy}
        onSave={() => void save()}
        onDelete={editing ? () => setDeleting(true) : undefined}
      />

      {editing && (
        <ConfirmDialog
          open={deleting}
          title="Hapus catatan ini?"
          description={`${editing.name}: ${editing.amount > 0 ? formatRupiah(editing.amount) : formatBuwuhItems(editing.items)}`}
          action="Hapus"
          destructive
          onCancel={() => setDeleting(false)}
          onConfirm={async () => {
            await deleteEntry(editing.id);
            setDeleting(false);
            setSheetOpen(false);
            setFlash({ tone: "ok", text: `${editing.name} dihapus` });
            reset();
            syncNow();
            setView("riwayat");
          }}
        />
      )}
    </div>
  );
}

function TopBar({
  mode,
  view,
  count,
  onHistory,
  onBack,
  onSync,
}: {
  mode: BuwuhKind;
  view: View;
  count: number;
  onHistory: () => void;
  onBack: () => void;
  onSync: () => void;
}) {
  const navigate = useNavigate();
  const status = useBuwuhSyncStatus();
  const deviceName = useLiveQuery(async () => (await getBuwuhMeta("auth"))?.deviceName, []);
  const pending = useLiveQuery(
    () => buwuhDb.entries.filter((row) => row.version > row.syncedVersion).count(),
    [],
    0,
  );
  const [releasing, setReleasing] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);

  const queue = pending > 0 ? `${pending} antre` : "";
  const label = status.authError
    ? "Ditolak"
    : status.online
      ? queue || "Terkirim"
      : ["Offline", queue].filter(Boolean).join(" · ");
  const other = mode === "uang" ? "barang" : "uang";

  return (
    <>
      <AppBar
        title={view === "riwayat" ? "Riwayat" : `Meja ${mode}`}
        subtitle={view === "riwayat" ? undefined : deviceName}
        start={
          view === "riwayat" && (
            <button
              type="button"
              aria-label="Kembali ke catat"
              onClick={onBack}
              className="press grid size-11 shrink-0 place-items-center rounded-xl"
            >
              <ArrowLeft className="size-6" aria-hidden />
            </button>
          )
        }
      >
        {view === "catat" && (
          <button
            type="button"
            aria-label={`Riwayat, ${count} catatan`}
            onClick={onHistory}
            className="press flex h-11 shrink-0 items-center gap-2 rounded-xl border border-white/30 px-3 font-semibold tabular-nums"
          >
            <History className="size-5" aria-hidden />
            {count}
          </button>
        )}
        <StatusButton
          tone={status.authError ? "error" : status.online && !queue ? "ok" : "warn"}
          label={label}
          syncing={status.syncing}
          title="Kirim sekarang"
          onClick={onSync}
        />
        <BarMenu>
          <BarMenuItem
            icon={mode === "uang" ? Package : Banknote}
            onSelect={() => setSwitching(true)}
          >
            Ganti ke meja {other}
          </BarMenuItem>
          <BarMenuItem icon={RefreshCw} onSelect={onSync}>
            Kirim sekarang
          </BarMenuItem>
          <ThemeMenuItem />
          <BarMenuItem
            icon={LogOut}
            danger
            onSelect={() => {
              setReleaseError(null);
              setReleasing(true);
            }}
          >
            Lepas HP ini
          </BarMenuItem>
        </BarMenu>
      </AppBar>

      {status.authError && (
        <p className="mx-4 mt-4 flex gap-2 rounded-2xl bg-destructive-soft px-4 py-3 text-base text-destructive-ink">
          <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>
            {status.authError} Catatan tetap tersimpan di HP ini dan terkirim setelah HP dipasangkan
            ulang.
          </span>
        </p>
      )}

      <ConfirmDialog
        open={switching}
        title={`Ganti ke meja ${other}?`}
        description="Catatan yang sudah ada tetap tersimpan. Pemberi baru akan dicatat sebagai jenis yang baru."
        action="Ganti"
        onCancel={() => setSwitching(false)}
        onConfirm={async () => {
          await setBuwuhMeta("mode", other);
          setSwitching(false);
        }}
      />
      <ConfirmDialog
        open={releasing}
        title="Lepas HP ini?"
        description="Semua catatan dan pengaturan meja di HP ini dihapus. Catatan yang sudah terkirim tetap ada di admin."
        action="Lepas"
        destructive
        error={releaseError}
        onCancel={() => setReleasing(false)}
        onConfirm={async () => {
          try {
            await releaseBuwuh();
            await navigate({ to: "/buwuh/pasang" });
          } catch (err) {
            setReleaseError(err instanceof Error ? err.message : "Gagal melepas HP");
          }
        }}
      />
    </>
  );
}

/** Kabar singkat setelah menyimpan, menghapus, atau gagal menyimpan. */
function FlashCard({ flash, onEdit }: { flash: Flash; onEdit?: () => void }) {
  const ok = flash.tone === "ok";
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-20 shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2",
        ok ? "bg-success-soft" : "bg-destructive-soft text-destructive-ink",
      )}
    >
      {ok ? (
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success text-white">
          <Check className="size-5" strokeWidth={3} aria-hidden />
        </span>
      ) : (
        <CircleAlert className="size-6 shrink-0" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-semibold">{flash.text}</span>
        {flash.detail && (
          <span className="block truncate text-sm text-muted-foreground">{flash.detail}</span>
        )}
      </span>
      {onEdit && (
        <BigButton tone="outline" className="min-h-12 text-base" onClick={onEdit}>
          Ubah
        </BigButton>
      )}
    </div>
  );
}

/**
 * Layar pertama di HP baru: penjaga uang dan penjaga barang dibedakan, jadi HP memilih sekali
 * mencatat apa. Pilihan disimpan di HP (bisa diganti dari menu).
 */
function ModePicker({ onPick }: { onPick: (mode: BuwuhKind) => void }) {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-lg flex-col gap-4 bg-ground px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground">
      <h1 className="text-[1.75rem] font-bold tracking-tight">HP ini mencatat apa?</h1>
      {(["uang", "barang"] as const).map((value) => {
        const Icon = value === "uang" ? Banknote : Package;
        return (
          <button
            key={value}
            type="button"
            onClick={() => onPick(value)}
            className={cn(
              "press flex min-h-48 flex-1 flex-col items-center justify-center gap-2 rounded-3xl",
              value === "uang"
                ? "bg-primary text-primary-foreground"
                : "border-[1.5px] border-input bg-card",
            )}
          >
            <Icon className="size-16" strokeWidth={1.6} aria-hidden />
            <span className="text-[2.125rem] font-bold">
              {value === "uang" ? "Uang" : "Barang"}
            </span>
            <span className="text-base opacity-75">
              {value === "uang" ? "amplop" : "gula, beras, mi, bihun"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
