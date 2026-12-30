import { useNavigate } from "@tanstack/react-router";
import type { BuwuhGender } from "@wedding/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { LogOut, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BarMenu, BarMenuItem, ThemeMenuItem } from "@/components/device/bar-menu";
import { ThemeProvider } from "@/context/theme-provider";
import { useBackClose } from "@/lib/back-close";
import { useDocumentTitle } from "@/lib/document-title";
import { useWakeLock } from "@/lib/wake-lock";
import {
  addEntry,
  type BuwuhRow,
  canEdit,
  deleteEntry,
  getBuwuhMeta,
  getCatalog,
  releaseBuwuh,
  updateEntry,
  visibleEntries,
} from "../../lib/buwuh/db.js";
import { startBuwuhSync } from "../../lib/buwuh/sync.js";
import { deviceErrorText } from "../../lib/device-error.js";
import { feedback, unlockSound } from "../../lib/scan/feedback.js";
import { ConfirmDialog } from "./confirm-dialog.js";
import { type Done, DoneScreen } from "./done-screen.js";
import { type Draft, EntryScreen } from "./entry-screen.js";
import { GoodsScreen } from "./goods.js";
import { GiverScreen, HistoryScreen } from "./history-screen.js";
import { MenuScreen } from "./menu-screen.js";

/**
 * HP meja buwuh. Perempuan: nama dan alamat, lalu barangnya; amplopnya dicatat di admin. Laki-laki:
 * nama dan alamat, lalu amplop. Setelah menyimpan tetap di menu yang sama. Semua disimpan di HP lebih
 * dulu, jadi meja tetap jalan tanpa internet.
 */
export function BuwuhPage() {
  return (
    <ThemeProvider>
      <BuwuhScreen />
    </ThemeProvider>
  );
}

type Screen = "menu" | "catat" | "barang" | "selesai" | "riwayat" | "orang";

const blank = (gender: BuwuhGender): Draft => ({
  id: null,
  gender,
  name: "",
  address: "",
  items: [],
  envelopeOnly: gender === "laki-laki",
});

function BuwuhScreen() {
  useDocumentTitle("Meja buwuh");
  const [screen, setScreen] = useState<Screen>("menu");
  const [draft, setDraft] = useState<Draft>(() => blank("perempuan"));
  const [done, setDone] = useState<Done | null>(null);
  /** Pemberi yang dibuka dari Riwayat. */
  const [opened, setOpened] = useState<string | null>(null);
  const [query, setQuery] = useState<string | null>(null);
  /** Naik di setiap pemberi baru: layar namanya mulai dari awal dan papan ketik terbuka lagi. */
  const [round, setRound] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const syncRef = useRef<ReturnType<typeof startBuwuhSync> | null>(null);

  useEffect(() => {
    const sync = startBuwuhSync();
    syncRef.current = sync;
    return () => sync.stop();
  }, []);
  const syncNow = () => syncRef.current?.now();
  useWakeLock();
  useEffect(() => unlockSound(), []);

  const rows = useLiveQuery(() => visibleEntries(), [], [] as BuwuhRow[]);
  const catalog = useLiveQuery(() => getCatalog(), [], []);
  /** Layar yang dibuka lagi setelah menyimpan. */
  const origin = opened ? "riwayat" : "catat";
  const giver = rows.find((row) => row.id === opened);

  const patch = (next: Partial<Draft>) => {
    setError(null);
    setDraft((current) => ({ ...current, ...next }));
  };

  /** Menjalankan satu penyimpanan; bila gagal petugas tetap di layar yang sama. */
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      syncNow();
    } catch (err) {
      setError(deviceErrorText(err, "Belum tersimpan. Ketuk lagi."));
    } finally {
      setBusy(false);
    }
  }

  function finish(next: Done) {
    feedback("ok", true);
    setDone(next);
    setScreen("selesai");
  }

  const fields = () => ({
    name: draft.name.trim(),
    address: draft.address.trim() || null,
    gender: draft.gender,
    items: draft.envelopeOnly ? [] : draft.items,
  });

  const save = () =>
    run(async () => {
      const content = fields();
      if (draft.id) await updateEntry(draft.id, content);
      const id = draft.id ?? (await addEntry(content, { envelope: draft.envelopeOnly }));
      finish({ kind: draft.envelopeOnly && !draft.id ? "amplop" : "barang", id, ...content });
    });

  function edit(row: BuwuhRow) {
    const gender = row.gender ?? (row.items.length > 0 ? "perempuan" : "laki-laki");
    setDraft({
      id: row.id,
      gender,
      name: row.name,
      address: row.address ?? "",
      items: row.items,
      envelopeOnly: row.items.length === 0,
    });
    setError(null);
    setScreen("catat");
  }

  /** Kembali ke layar asal dengan isian kosong: pemberi berikutnya. */
  const next = useCallback(() => {
    setDone(null);
    setDraft((current) => blank(current.gender));
    setRound((current) => current + 1);
    setScreen(origin);
    setOpened(null);
  }, [origin]);

  function goBack() {
    if (deleting) setDeleting(false);
    else if (screen === "selesai") next();
    else if (screen === "barang") {
      setError(null);
      setScreen("catat");
    } else if (screen === "orang") {
      setOpened(null);
      setScreen("riwayat");
    } else if (screen === "catat" && draft.id) next();
    else setScreen("menu");
  }
  useBackClose(screen !== "menu", goBack);

  if (screen === "menu") {
    return (
      <MenuScreen
        rows={rows}
        onPick={(gender) => {
          // Papan ketik HP hanya muncul bila kolomnya difokuskan di dalam ketukan yang sama.
          flushSync(() => {
            setDraft(blank(gender));
            setScreen("catat");
          });
        }}
        onHistory={() => {
          setQuery(null);
          setScreen("riwayat");
        }}
      />
    );
  }

  if (screen === "selesai" && done) {
    return <DoneScreen done={done} onNext={next} />;
  }

  if (screen === "riwayat") {
    return (
      <HistoryScreen
        rows={rows}
        query={query}
        onQuery={setQuery}
        onBack={goBack}
        onOpen={(row) => {
          setOpened(row.id);
          setScreen("orang");
        }}
        menu={<HistoryMenu onSync={syncNow} />}
      />
    );
  }

  if (screen === "orang" && giver) {
    return (
      <>
        <GiverScreen
          row={giver}
          onBack={goBack}
          onEdit={() => canEdit(giver) && edit(giver)}
          onDelete={() => {
            setError(null);
            setDeleting(true);
          }}
        />
        <ConfirmDialog
          open={deleting}
          title={`Hapus ${giver.name}?`}
          action="Hapus"
          destructive
          error={error}
          onCancel={() => setDeleting(false)}
          onConfirm={() =>
            run(async () => {
              await deleteEntry(giver.id);
              setDeleting(false);
              setOpened(null);
              setScreen("riwayat");
            })
          }
        />
      </>
    );
  }

  if (screen === "barang") {
    return (
      <GoodsScreen
        name={draft.name.trim()}
        address={draft.address.trim()}
        catalog={catalog}
        items={draft.items}
        error={error}
        busy={busy}
        onChange={(items) => patch({ items })}
        onBack={goBack}
        onSave={() => void save()}
      />
    );
  }

  return (
    <EntryScreen
      key={round}
      draft={draft}
      error={error}
      busy={busy}
      onChange={patch}
      onBack={goBack}
      onNext={() => (draft.envelopeOnly ? void save() : setScreen("barang"))}
    />
  );
}

function HistoryMenu({ onSync }: { onSync: () => void }) {
  const navigate = useNavigate();
  const deviceName = useLiveQuery(async () => (await getBuwuhMeta("auth"))?.deviceName, []);
  const [releasing, setReleasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <BarMenu title={deviceName}>
        <BarMenuItem icon={RefreshCw} onSelect={onSync}>
          Kirim sekarang
        </BarMenuItem>
        <ThemeMenuItem />
        <BarMenuItem
          icon={LogOut}
          danger
          onSelect={() => {
            setError(null);
            setReleasing(true);
          }}
        >
          Lepas HP ini
        </BarMenuItem>
      </BarMenu>
      <ConfirmDialog
        open={releasing}
        title="Lepas HP ini?"
        action="Lepas"
        destructive
        error={error}
        onCancel={() => setReleasing(false)}
        onConfirm={async () => {
          try {
            await releaseBuwuh();
            await navigate({ to: "/buwuh/pasang" });
          } catch (err) {
            setError(err instanceof Error ? err.message : "Gagal melepas HP");
          }
        }}
      />
    </>
  );
}
