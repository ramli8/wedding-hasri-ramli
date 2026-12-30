import {
  type BuwuhCatalogItem,
  type BuwuhDeviceEntry,
  type BuwuhEnvelope,
  type BuwuhEnvelopePush,
  type BuwuhGender,
  type BuwuhItem,
  type BuwuhPullResponse,
  type BuwuhPushResponse,
  DEFAULT_BUWUH_CATALOG,
  uuid7,
} from "@wedding/shared";
import Dexie, { type Table } from "dexie";

/**
 * Penyimpanan lokal HP meja buwuh, terpisah dari `wedding-scan` (tidak ikut kontrak sinkron
 * check-in dan pembekuan H-30). Setiap catatan disimpan di sini lebih dulu, baru dikirim saat
 * online; catatan tidak pernah dihapus dari HP selama belum terkirim. Catatan HP meja lain ikut
 * ditarik ke sini supaya namanya bisa dicari dan amplopnya ditandai.
 */
export type BuwuhRow = {
  id: string;
  name: string;
  address: string | null;
  /** Null = dicatat sebelum meja dibagi perempuan dan laki-laki. */
  gender: BuwuhGender | null;
  items: BuwuhItem[];
  /** Tanda amplop diterima; `sent` = sudah diterima server. */
  envelopes: (BuwuhEnvelope & { sent: boolean })[];
  /** Hanya catatan dari aplikasi versi lama, saat uang masih dicatat di meja. */
  amount?: number;
  /** ISO, jam perangkat saat catatan pertama dibuat. */
  recordedAt: string;
  /** Naik setiap kali isinya diubah atau dihapus di HP ini. */
  version: number;
  /** Versi terakhir yang sudah diterima server; 0 = belum pernah terkirim. */
  syncedVersion: number;
  /** Pernah dicoba dikirim: server mungkin sudah menerimanya walau jawabannya tidak sampai. */
  tried?: boolean;
  deleted: boolean;
  /** Dicatat di HP ini, jadi isinya boleh diubah di sini. */
  own: boolean;
  /** Pesan penolakan server untuk catatan ini (mis. isian tidak sah), untuk petugas. */
  syncError?: string;
};

export type BuwuhAuth = { token: string; deviceId: string; deviceName: string };

export type BuwuhMetaMap = {
  auth: BuwuhAuth;
  /** Daftar barang dari server, disimpan agar tetap ada tanpa internet. */
  catalog: BuwuhCatalogItem[];
  /** Alasan server menolak token (dicabut, atau bukan jenis meja buwuh); null bila diterima. */
  authError: string | null;
  /** Kapan terakhir berhasil sinkron (ms). */
  lastSyncAt: number;
  /** Penanda tarikan catatan dari server (`rev`); 0 = tarik semuanya. */
  pullRev: number;
};

type MetaRow = { key: string; value: unknown };

function upgradeRow(row: BuwuhRow) {
  row.gender = null;
  row.own = true;
  row.envelopes = row.amount
    ? [
        {
          id: row.id,
          at: row.recordedAt,
          undone: false,
          sent: row.version <= row.syncedVersion,
        },
      ]
    : [];
}

class BuwuhDb extends Dexie {
  entries!: Table<BuwuhRow, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super("wedding-buwuh");
    // Perubahan skema harus lewat version(n+1).upgrade() yang membawa `entries` apa adanya.
    this.version(1).stores({ entries: "id, recordedAt", meta: "key" });
    // Uang yang dulu dicatat di meja menjadi amplop yang diterima saat itu; id tandanya = id catatan,
    // sama dengan yang dibuat server. Pilihan meja uang/barang tidak dipakai lagi.
    this.version(2)
      .stores({ entries: "id, recordedAt", meta: "key" })
      .upgrade(async (tx) => {
        await tx.table<BuwuhRow>("entries").toCollection().modify(upgradeRow);
        await tx.table("meta").delete("mode");
      });
  }
}

export const buwuhDb = new BuwuhDb();

export async function getBuwuhMeta<K extends keyof BuwuhMetaMap>(
  key: K,
): Promise<BuwuhMetaMap[K] | undefined> {
  return (await buwuhDb.meta.get(key))?.value as BuwuhMetaMap[K] | undefined;
}

export async function setBuwuhMeta<K extends keyof BuwuhMetaMap>(
  key: K,
  value: BuwuhMetaMap[K],
): Promise<void> {
  await buwuhDb.meta.put({ key, value });
}

export async function getCatalog(): Promise<BuwuhCatalogItem[]> {
  return (await getBuwuhMeta("catalog")) ?? [...DEFAULT_BUWUH_CATALOG];
}

export type BuwuhDraft = Pick<BuwuhRow, "name" | "address" | "gender" | "items">;

const newEnvelope = (now: number) => ({
  id: uuid7(now),
  at: new Date(now).toISOString(),
  undone: false,
  sent: false,
});

/** Menyimpan catatan baru (dengan atau tanpa amplop) dan mengembalikan id-nya. */
export async function addEntry(
  draft: BuwuhDraft,
  { envelope = false, now = Date.now() }: { envelope?: boolean; now?: number } = {},
): Promise<string> {
  const id = uuid7(now);
  await buwuhDb.entries.add({
    id,
    ...draft,
    envelopes: envelope ? [newEnvelope(now)] : [],
    recordedAt: new Date(now).toISOString(),
    version: 1,
    syncedVersion: 0,
    deleted: false,
    own: true,
  });
  return id;
}

export async function updateEntry(id: string, draft: BuwuhDraft): Promise<void> {
  await buwuhDb.entries
    .where("id")
    .equals(id)
    .modify((row) => {
      Object.assign(row, draft);
      row.version += 1;
      row.syncError = undefined;
    });
}

/**
 * Menghapus catatan. Catatan yang belum pernah dikirim langsung dibuang; selebihnya ditandai
 * terhapus dan tetap dikirim agar server ikut menghapusnya.
 */
export async function deleteEntry(id: string): Promise<void> {
  await buwuhDb.transaction("rw", buwuhDb.entries, async () => {
    const row = await buwuhDb.entries.get(id);
    if (!row) return;
    if (row.syncedVersion === 0 && !row.tried) {
      await buwuhDb.entries.delete(id);
      return;
    }
    await buwuhDb.entries.update(id, {
      deleted: true,
      version: row.version + 1,
      syncError: undefined,
    });
  });
}

/**
 * Petugas boleh mengubah atau menghapus catatan HP-nya sendiri hanya sebentar setelah mencatat (salah
 * ketik, salah barang). Sesudahnya perbaikan lewat admin. Catatan yang ditolak server selalu boleh
 * diperbaiki supaya bisa terkirim. Tanda amplop tidak kena batas ini.
 */
export const BUWUH_EDIT_WINDOW_MS = 10 * 60 * 1000;

export function editableUntil(row: Pick<BuwuhRow, "recordedAt">): number {
  return new Date(row.recordedAt).getTime() + BUWUH_EDIT_WINDOW_MS;
}

export function canEdit(
  row: Pick<BuwuhRow, "recordedAt" | "syncError" | "own">,
  now = Date.now(),
): boolean {
  return row.own && (!!row.syncError || now < editableUntil(row));
}

const contentPending = (row: BuwuhRow) => row.version > row.syncedVersion;
const isPending = (row: BuwuhRow) =>
  contentPending(row) || (!row.deleted && row.envelopes.some((mark) => !mark.sent));

/** Catatan yang perlu dikirim (baru, diubah, dihapus, atau amplopnya), yang paling lama lebih dulu. */
export async function pendingEntries(): Promise<BuwuhRow[]> {
  return (await buwuhDb.entries.orderBy("recordedAt").toArray()).filter(isPending);
}

export function countPending(): Promise<number> {
  return buwuhDb.entries.filter(isPending).count();
}

export type BuwuhPush = { entries: BuwuhDeviceEntry[]; envelopes: BuwuhEnvelopePush[] };

/** Bentuk kiriman ke server: isi catatan bila berubah, selain itu cukup tanda amplopnya. */
export function toPush(rows: BuwuhRow[]): BuwuhPush {
  return {
    entries: rows.filter(contentPending).map(toDeviceEntry),
    envelopes: rows
      .filter((row) => !contentPending(row))
      .flatMap((row) =>
        row.envelopes
          .filter((mark) => !mark.sent)
          .map(({ id, at, undone }) => ({ entryId: row.id, id, at, undone })),
      ),
  };
}

function toDeviceEntry(row: BuwuhRow): BuwuhDeviceEntry {
  const { id, version, recordedAt } = row;
  if (row.deleted) return { id, version, recordedAt, deleted: true };
  return {
    id,
    version,
    recordedAt,
    deleted: false,
    name: row.name,
    address: row.address,
    gender: row.gender,
    items: row.items,
    envelopes: row.envelopes.map(({ id: markId, at, undone }) => ({ id: markId, at, undone })),
    ...(row.amount === undefined ? {} : { amount: row.amount }),
  };
}

/** Dicatat sebelum mengirim, supaya hapus sesudahnya ikut dikirim walau jawabannya tidak sampai. */
export async function markTried(rows: BuwuhRow[]): Promise<void> {
  const ids = rows.filter((row) => row.syncedVersion === 0 && !row.tried).map((row) => row.id);
  if (ids.length > 0) await buwuhDb.entries.where("id").anyOf(ids).modify({ tried: true });
}

/** Tanda yang diurungkan setelah terkirim harus dikirim lagi, jadi keadaannya ikut dibandingkan. */
const markKey = (mark: { id: string; undone?: boolean }) => `${mark.id}:${!!mark.undone}`;

/** Menandai kiriman yang sudah diterima server (yang ditulis sementara itu tetap antre). */
export async function markSynced(sent: BuwuhPush, received: BuwuhPushResponse): Promise<void> {
  const versions = new Map(received.accepted.map(({ id, version }) => [id, version]));
  const marks = new Set([
    ...sent.envelopes.filter((mark) => received.envelopes.includes(mark.id)).map(markKey),
    // Tanda amplop di dalam catatan yang diterima ikut diterima.
    ...sent.entries.flatMap((entry) =>
      entry.deleted || !versions.has(entry.id) ? [] : (entry.envelopes ?? []).map(markKey),
    ),
  ]);
  await buwuhDb.entries.filter(isPending).modify((row) => {
    const version = versions.get(row.id);
    if (version !== undefined) {
      row.syncedVersion = Math.max(row.syncedVersion, version);
      row.syncError = undefined;
    }
    for (const mark of row.envelopes) if (marks.has(markKey(mark))) mark.sent = true;
  });
}

/**
 * Menggabungkan catatan dari server. Isi dan tanda amplop yang masih antre di HP ini tidak ditimpa;
 * selebihnya server yang benar (mis. dibetulkan admin, atau dihapus HP lain).
 */
export async function applyPulled({ entries, rev }: BuwuhPullResponse): Promise<void> {
  await buwuhDb.transaction("rw", [buwuhDb.entries, buwuhDb.meta], async () => {
    const rows = await buwuhDb.entries.bulkGet(entries.map((entry) => entry.id));
    const save: BuwuhRow[] = [];
    const remove: string[] = [];
    entries.forEach((entry, index) => {
      const row = rows[index];
      if (entry.deleted) {
        if (row && !isPending(row)) remove.push(row.id);
        return;
      }
      const { id, name, address, gender, items, recordedAt, own } = entry;
      const unsent = row?.envelopes.filter((mark) => !mark.sent) ?? [];
      const envelopes = [
        ...entry.envelopes
          .filter((mark) => !unsent.some((local) => local.id === mark.id))
          .map((mark) => ({ ...mark, sent: true })),
        ...unsent,
      ];
      if (row && contentPending(row)) {
        save.push({ ...row, envelopes, own });
        return;
      }
      const version = Math.max(row?.version ?? 0, entry.version);
      save.push({
        id,
        name,
        address,
        gender,
        items,
        envelopes,
        ...(row?.amount === undefined ? {} : { amount: row.amount }),
        recordedAt,
        version,
        syncedVersion: version,
        deleted: false,
        own,
      });
    });
    await buwuhDb.entries.bulkPut(save);
    await buwuhDb.entries.bulkDelete(remove);
    // Penanda server mundur: database dipulihkan dari cadangan. Catatan HP ini yang tidak ada di
    // sana dikirim lagi; server mengenali id-nya, jadi tidak pernah tercatat dua kali.
    if (rev < ((await getBuwuhMeta("pullRev")) ?? 0)) {
      const known = new Set(entries.map((entry) => entry.id));
      await buwuhDb.entries
        .filter((row) => row.own && !row.deleted && !known.has(row.id))
        .modify((row) => {
          row.syncedVersion = 0;
          for (const mark of row.envelopes) mark.sent = false;
        });
    }
    await setBuwuhMeta("pullRev", rev);
  });
}

/** Semua pemberi (tanpa yang dihapus), terbaru lebih dulu. */
export async function visibleEntries(): Promise<BuwuhRow[]> {
  return (await buwuhDb.entries.orderBy("recordedAt").reverse().toArray()).filter(
    (row) => !row.deleted,
  );
}

/**
 * Menyimpan token baru setelah pairing. Catatan TIDAK dihapus: yang belum terkirim (mis. karena
 * perangkat lama dicabut) akan dikirim dengan token baru. Kirim ulang aman karena id dibuat
 * perangkat. Ubahan atas catatan yang dulu terkirim lewat token lama diabaikan server (catatan itu
 * milik perangkat lama); perbaikannya lewat admin. Semua catatan ditarik ulang.
 */
export async function pairBuwuh(auth: BuwuhAuth): Promise<void> {
  await buwuhDb.transaction("rw", buwuhDb.meta, async () => {
    await setBuwuhMeta("auth", auth);
    await setBuwuhMeta("authError", null);
    await setBuwuhMeta("pullRev", 0);
  });
}

export class PendingEntriesError extends Error {
  constructor(readonly pending: number) {
    super(`Masih ada ${pending} catatan yang belum terkirim. Sambungkan internet dulu.`);
  }
}

/**
 * Melepas HP meja: menghapus semua catatan dan pengaturan di HP ini. Ditolak bila masih ada catatan
 * yang belum terkirim; dicek di dalam transaksi yang sama agar tidak bisa terlewat.
 */
export async function releaseBuwuh(): Promise<void> {
  await buwuhDb.transaction("rw", [buwuhDb.entries, buwuhDb.meta], async () => {
    const pending = await countPending();
    if (pending > 0) throw new PendingEntriesError(pending);
    await buwuhDb.entries.clear();
    await buwuhDb.meta.clear();
  });
}
