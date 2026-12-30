import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
  type BuwuhCatalogItem,
  type BuwuhData,
  type BuwuhEntry,
  type BuwuhEnvelope,
  type BuwuhGender,
  type BuwuhItem,
  type BuwuhPullResponse,
  type BuwuhSummary,
  type buwuhDeviceEntrySchema,
  type buwuhEnvelopePushSchema,
  DEFAULT_BUWUH_CATALOG,
  envelopeAt,
  formatBuwuhItems,
} from "@wedding/shared";
import { and, asc, desc, eq, gt, inArray, isNull, lte, max, sql } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "../db/client.js";
import { buwuhConfig, buwuhEntries, devices } from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { lockBuwuhRev } from "./checkin-log.js";
import { type DeviceRow, touchDevice } from "./devices.js";
import { safeCell } from "./guest-import.js";
import { buildXlsx, wibTime } from "./xlsx-template.js";

type EntryRow = typeof buwuhEntries.$inferSelect;
type DeviceEntry = z.output<typeof buwuhDeviceEntrySchema>;
type EnvelopePush = z.output<typeof buwuhEnvelopePushSchema>;

const notFound = () => new AppError(404, "NOT_FOUND", "Catatan buwuh tidak ditemukan");

const toEntry = (row: EntryRow, deviceName: string | null): BuwuhEntry => ({
  id: row.id,
  name: row.name,
  address: row.address,
  gender: row.gender,
  items: row.items,
  envelopeAt: row.envelopeAt?.toISOString() ?? null,
  amount: row.amount,
  note: row.note,
  deviceName,
  recordedAt: row.recordedAt.toISOString(),
  editedAt: row.editedAt?.toISOString() ?? null,
});

// --- Daftar barang --------------------------------------------------------------------------------

export async function getBuwuhCatalog(db: Db): Promise<BuwuhCatalogItem[]> {
  const [row] = await db.select().from(buwuhConfig).where(eq(buwuhConfig.id, 1));
  return row ? row.catalog : [...DEFAULT_BUWUH_CATALOG];
}

export async function saveBuwuhCatalog(
  db: Db,
  items: BuwuhCatalogItem[],
): Promise<BuwuhCatalogItem[]> {
  const now = new Date();
  await db
    .insert(buwuhConfig)
    .values({ id: 1, catalog: items, updatedAt: now })
    .onConflictDoUpdate({ target: buwuhConfig.id, set: { catalog: items, updatedAt: now } });
  return items;
}

// --- Penulisan ------------------------------------------------------------------------------------

/** Kolom yang wajib ikut di setiap perubahan, supaya HP meja menarik versi terbarunya. */
export const buwuhTouch = () => ({
  rev: sql<number>`nextval('buwuh_rev_seq')`,
  updatedAt: new Date(),
});

const mark = (id: string, at: string): BuwuhEnvelope => ({ id, at, undone: false });

/** Gabungan tanda amplop per id; tanda yang sudah diurungkan tidak bisa hidup lagi. */
function mergeMarks(
  current: readonly BuwuhEnvelope[],
  incoming: readonly BuwuhEnvelope[],
): BuwuhEnvelope[] {
  const merged = new Map(current.map((m) => [m.id, m]));
  for (const { id, at, undone } of incoming) {
    const known = merged.get(id);
    merged.set(id, known ? { ...known, undone: known.undone || undone } : { id, at, undone });
  }
  return [...merged.values()];
}

/** Kolom amplop dari tanda-tandanya. */
const envelopeColumns = (marks: BuwuhEnvelope[]) => {
  const at = envelopeAt(marks);
  return { envelopeMarks: marks, envelopeAt: at ? new Date(at) : null };
};

/** Catatan harus berisi barang, amplop, atau nominal. */
const isEmpty = (row: { items: BuwuhItem[]; amount: number }, marks: BuwuhEnvelope[]) =>
  row.items.length === 0 && row.amount === 0 && !envelopeAt(marks);

// --- HP meja -------------------------------------------------------------------------------------

/**
 * Isi catatan dari HP. `amount` hanya dikirim untuk catatan yang dibuat aplikasi versi lama, saat uang
 * masih dicatat di meja: uangnya = amplop yang diterima saat dicatat, dengan id tanda = id catatan.
 */
function deviceContent(entry: DeviceEntry) {
  if (entry.deleted) return null;
  const { name, address, gender, items } = entry;
  const amount = entry.amount ?? null;
  let marks = entry.envelopes ?? [];
  if (amount && !marks.some((m) => m.id === entry.id)) {
    marks = [...marks, mark(entry.id, entry.recordedAt)];
  }
  return { fields: { name, address, gender, items }, amount, marks };
}

/**
 * Menerima catatan dan tanda amplop dari HP meja (aturan gabungnya di atas tabel `buwuh_entries`).
 * - Isi dan hapus: hanya dari HP pencatatnya, versi lebih baru, dan belum diubah admin. Hapus juga
 *   ditolak setelah nominalnya diisi admin.
 * - Tanda amplop: dari HP mana pun, kapan pun. Mengurungkan diabaikan bila nominalnya sudah diisi
 *   atau catatannya jadi kosong.
 * Kiriman yang ditolak tetap "diterima" (HP berhenti mengirim ulang) dan `rev`-nya dinaikkan supaya
 * HP itu menarik isi yang benar.
 */
export async function pushBuwuh(
  db: Db,
  device: DeviceRow,
  req: {
    entries: DeviceEntry[];
    envelopes: EnvelopePush[];
    pending: number;
    appVersion?: string | undefined;
  },
) {
  return db.transaction(async (tx) => {
    const now = new Date();
    const ids = [
      ...new Set([...req.entries.map((e) => e.id), ...req.envelopes.map((e) => e.entryId)]),
    ];
    if (ids.length > 0) await lockBuwuhRev(tx);
    const rows = new Map(
      (ids.length
        ? await tx.select().from(buwuhEntries).where(inArray(buwuhEntries.id, ids)).for("update")
        : []
      ).map((row) => [row.id, row]),
    );
    const save = async (id: string, set: Partial<typeof buwuhEntries.$inferInsert>) => {
      const [row] = await tx
        .update(buwuhEntries)
        .set({ ...set, ...buwuhTouch() })
        .where(eq(buwuhEntries.id, id))
        .returning();
      if (row) rows.set(id, row);
    };

    /** False bila catatannya belum ada di server; HP mengirimnya lagi nanti. */
    const applyMark = async (entryId: string, incoming: BuwuhEnvelope): Promise<boolean> => {
      const current = rows.get(entryId);
      if (!current) return false;
      const known = current.envelopeMarks.find((m) => m.id === incoming.id);
      if (known && (known.undone || !incoming.undone)) return true;
      const marks = mergeMarks(current.envelopeMarks, [incoming]);
      if (
        incoming.undone &&
        !envelopeAt(marks) &&
        (current.amount > 0 || isEmpty(current, marks))
      ) {
        await save(entryId, {});
        return true;
      }
      await save(entryId, {
        ...envelopeColumns(marks),
        // HP lain menerima amplop untuk catatan yang sementara itu dihapus HP pencatatnya.
        ...(!incoming.undone && current.deviceId !== device.id && !current.editedAt && current.name
          ? { deletedAt: null }
          : {}),
      });
      return true;
    };

    const accepted: { id: string; version: number }[] = [];
    for (const entry of req.entries) {
      accepted.push({ id: entry.id, version: entry.version });
      const current = rows.get(entry.id);
      const content = deviceContent(entry);

      if (!current) {
        // Hapus sebelum sempat terkirim: simpan sebagai baris terhapus agar kiriman isi versi lama
        // yang datang belakangan tidak memunculkannya.
        const [row] = await tx
          .insert(buwuhEntries)
          .values({
            id: entry.id,
            ...(content?.fields ?? { name: "", items: [] }),
            amount: content?.amount ?? 0,
            ...envelopeColumns(content?.marks ?? []),
            deviceId: device.id,
            version: entry.version,
            recordedAt: new Date(entry.recordedAt),
            deletedAt: entry.deleted ? now : null,
          })
          .returning();
        if (row) rows.set(entry.id, row);
        continue;
      }
      const owned =
        current.deviceId === device.id &&
        current.editedAt === null &&
        !(entry.deleted && current.amountAt !== null);
      if (entry.version <= current.version || !owned) {
        for (const incoming of content?.marks ?? []) await applyMark(entry.id, incoming);
        // Kiriman ditolak: HP ini harus menarik isi yang benar.
        if (entry.version > current.version) await save(entry.id, {});
        continue;
      }
      if (!content) {
        await save(entry.id, { version: entry.version, deletedAt: now });
        continue;
      }
      const legacy = content.amount !== null && current.amountAt === null;
      const amount = legacy ? (content.amount ?? 0) : current.amount;
      let marks = mergeMarks(
        legacy ? current.envelopeMarks.filter((m) => m.id !== entry.id) : current.envelopeMarks,
        content.marks,
      );
      // Barangnya dibuang sementara amplopnya sudah diurungkan HP lain: amplop dari HP ini berlaku.
      if (isEmpty({ items: content.fields.items, amount }, marks)) {
        const at = envelopeAt(content.marks) ?? entry.recordedAt;
        marks = [...marks, mark(randomUUID(), at)];
      }
      await save(entry.id, {
        ...content.fields,
        amount,
        ...envelopeColumns(marks),
        version: entry.version,
        deletedAt: null,
      });
    }

    const envelopes: string[] = [];
    for (const { entryId, ...incoming } of req.envelopes) {
      if (await applyMark(entryId, incoming)) envelopes.push(incoming.id);
    }

    await tx
      .update(devices)
      .set({
        lastSeenAt: now,
        lastSyncAt: now,
        pendingOutbox: Math.max(0, req.pending - req.entries.length - req.envelopes.length),
        ...(req.appVersion ? { appVersion: req.appVersion } : {}),
      })
      .where(eq(devices.id, device.id));

    return { accepted, envelopes };
  });
}

const PULL_PAGE = 500;

/**
 * Catatan semua HP yang berubah sejak `sinceRev`, tanpa nominal. `rev` terbesar dibaca lebih dulu dan
 * barisnya dibatasi pada angka itu (lihat lockBuwuhRev), jadi tidak ada yang terlewat.
 */
export async function pullBuwuh(
  db: Db,
  device: DeviceRow,
  sinceRev: number,
): Promise<BuwuhPullResponse> {
  const [top] = await db.select({ rev: max(buwuhEntries.rev) }).from(buwuhEntries);
  const last = top?.rev ?? 0;
  // Database dipulihkan dari cadangan yang lebih lama: mulai lagi dari awal.
  const since = sinceRev > last ? 0 : sinceRev;
  const rows = await db
    .select()
    .from(buwuhEntries)
    .where(and(gt(buwuhEntries.rev, since), lte(buwuhEntries.rev, last)))
    .orderBy(asc(buwuhEntries.rev))
    .limit(PULL_PAGE + 1);
  const page = rows.slice(0, PULL_PAGE);
  const more = rows.length > PULL_PAGE;
  return {
    entries: page.map((row) =>
      row.deletedAt
        ? { id: row.id, deleted: true }
        : {
            id: row.id,
            deleted: false,
            name: row.name,
            address: row.address,
            gender: row.gender,
            items: row.items,
            envelopes: row.envelopeMarks,
            version: row.version,
            recordedAt: row.recordedAt.toISOString(),
            own: row.deviceId === device.id,
          },
    ),
    rev: more ? (page.at(-1)?.rev ?? last) : last,
    more,
  };
}

/** Pengaturan untuk HP meja (daftar barang); sekaligus menandai perangkat masih hidup. */
export async function getBuwuhDeviceConfig(db: Db, device: DeviceRow) {
  await touchDevice(db, device.id);
  return { catalog: await getBuwuhCatalog(db) };
}

// --- Admin ---------------------------------------------------------------------------------------

async function activeEntries(db: Db): Promise<BuwuhEntry[]> {
  const rows = await db
    .select({ entry: buwuhEntries, deviceName: devices.name })
    .from(buwuhEntries)
    .leftJoin(devices, eq(devices.id, buwuhEntries.deviceId))
    .where(isNull(buwuhEntries.deletedAt))
    .orderBy(desc(buwuhEntries.recordedAt), desc(buwuhEntries.id));
  return rows.map(({ entry, deviceName }) => toEntry(entry, deviceName));
}

/**
 * Rekap: jumlah pemberi, amplop, total uang, dan total per barang. Nama dan satuan disamakan tanpa beda huruf besar/kecil;
 * ejaan yang ditampilkan diambil dari catatan paling awal.
 */
export function summarize(entries: BuwuhEntry[]): BuwuhSummary {
  const goods = new Map<string, { name: string; unit: string; quantity: number; givers: number }>();
  let amountTotal = 0;
  let envelopes = 0;
  let envelopesOpened = 0;
  for (const entry of [...entries].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))) {
    amountTotal += entry.amount;
    if (entry.envelopeAt || entry.amount > 0) envelopes += 1;
    if (entry.amount > 0) envelopesOpened += 1;
    const seen = new Set<string>();
    for (const item of entry.items) {
      const key = `${item.name.trim().toLowerCase()}|${item.unit.trim().toLowerCase()}`;
      const total = goods.get(key) ?? { name: item.name, unit: item.unit, quantity: 0, givers: 0 };
      total.quantity = Math.round((total.quantity + item.quantity) * 100) / 100;
      if (!seen.has(key)) total.givers += 1;
      seen.add(key);
      goods.set(key, total);
    }
  }
  return {
    count: entries.length,
    envelopes,
    envelopesOpened,
    amountTotal,
    goods: [...goods.values()].sort(
      (a, b) => b.givers - a.givers || a.name.localeCompare(b.name, "id"),
    ),
  };
}

export async function listBuwuh(db: Db) {
  const items = await activeEntries(db);
  return { items, summary: summarize(items) };
}

async function getEntry(db: Db, id: string): Promise<BuwuhEntry> {
  const [row] = await db
    .select({ entry: buwuhEntries, deviceName: devices.name })
    .from(buwuhEntries)
    .leftJoin(devices, eq(devices.id, buwuhEntries.deviceId))
    .where(and(eq(buwuhEntries.id, id), isNull(buwuhEntries.deletedAt)));
  if (!row) throw notFound();
  return toEntry(row.entry, row.deviceName);
}

/** Barang, amplop, dan nominal hasil isian admin. Nominal lebih dari 0 berarti amplopnya ada. */
function adminColumns(
  input: { amount?: number | null | undefined; envelope?: boolean | undefined; items: BuwuhItem[] },
  current: Pick<EntryRow, "amount" | "amountAt" | "envelopeMarks"> | null,
) {
  const now = new Date();
  const amount = input.amount === undefined ? (current?.amount ?? 0) : (input.amount ?? 0);
  let marks = current?.envelopeMarks ?? [];
  if (input.envelope === false && amount === 0) {
    marks = marks.map((m) => ({ ...m, undone: true }));
  } else if ((input.envelope || amount > 0) && !envelopeAt(marks)) {
    marks = [...marks, mark(randomUUID(), now.toISOString())];
  }
  if (isEmpty({ ...input, amount }, marks)) {
    throw new AppError(400, "VALIDATION_ERROR", "Pilih barang atau amplop");
  }
  const amountChanged = amount !== (current?.amount ?? 0);
  return {
    amount,
    // Nominal dikosongkan lagi = seperti belum pernah dibuka.
    amountAt: amount === 0 ? null : amountChanged ? now : (current?.amountAt ?? now),
    ...envelopeColumns(marks),
  };
}

/** Catatan yang ditulis admin (mis. dari buku tulis); tidak terkait HP meja. */
export async function createBuwuh(db: Db, adminId: string, input: BuwuhData) {
  const id = randomUUID();
  const now = new Date();
  await db.transaction(async (tx) => {
    await lockBuwuhRev(tx);
    await tx.insert(buwuhEntries).values({
      id,
      ...pick(input),
      ...adminColumns(input, null),
      note: input.note,
      adminId,
      recordedAt: now,
      editedAt: now,
    });
  });
  return getEntry(db, id);
}

/** Mengubah satu catatan aktif di bawah kunci `rev`. */
async function change(
  db: Db,
  id: string,
  next: (row: EntryRow) => Partial<typeof buwuhEntries.$inferInsert>,
) {
  await db.transaction(async (tx) => {
    await lockBuwuhRev(tx);
    const [row] = await tx
      .select()
      .from(buwuhEntries)
      .where(and(eq(buwuhEntries.id, id), isNull(buwuhEntries.deletedAt)))
      .for("update");
    if (!row) throw notFound();
    await tx
      .update(buwuhEntries)
      .set({ ...next(row), ...buwuhTouch() })
      .where(eq(buwuhEntries.id, id));
  });
}

/**
 * Formulir admin. Isi dari meja (nama, alamat, jenis kelamin, barang) baru terkunci dari HP bila memang
 * diubah; mengisi amplop atau catatan saja tidak mengunci apa pun.
 */
export async function updateBuwuh(db: Db, adminId: string, id: string, input: BuwuhData) {
  await change(db, id, (row) => {
    const content = pick(input);
    const same = isDeepStrictEqual(content, pick(row));
    return {
      ...content,
      ...adminColumns(input, row),
      note: input.note,
      adminId,
      ...(same ? {} : { editedAt: new Date() }),
    };
  });
  return getEntry(db, id);
}

/**
 * Isi satu amplop. Tidak menyentuh isi lain, jadi aman walau HP meja masih mengubah catatannya.
 * Pembawa barang yang nominalnya dikosongkan lagi berarti tidak memberi amplop.
 */
export async function setBuwuhAmount(db: Db, adminId: string, id: string, amount: number) {
  await change(db, id, ({ items, ...row }) => {
    const envelope = amount === 0 && items.length > 0 ? false : undefined;
    return { ...adminColumns({ amount, items, envelope }, row), adminId };
  });
  return getEntry(db, id);
}

export async function deleteBuwuh(db: Db, adminId: string, id: string) {
  await change(db, id, () => {
    const now = new Date();
    return { adminId, deletedAt: now, editedAt: now };
  });
}

/** Isi yang dicatat di meja. */
const pick = ({
  name,
  address,
  gender,
  items,
}: Pick<EntryRow, "name" | "address" | "gender" | "items">) => ({
  name,
  address,
  gender,
  items,
});

const GENDER_LABEL: Record<BuwuhGender, string> = {
  perempuan: "Perempuan",
  "laki-laki": "Laki-laki",
};

/** Excel dua lembar: Buwuh (satu baris per pemberi) dan Rekap barang. */
export async function exportBuwuhXlsx(db: Db): Promise<Uint8Array> {
  const items = await activeEntries(db);
  const { goods, amountTotal, envelopes, envelopesOpened } = summarize(items);
  return buildXlsx([
    {
      name: "Buwuh",
      columns: [
        { header: "waktu", width: 17 },
        { header: "nama", width: 28 },
        { header: "alamat", width: 32 },
        { header: "jenis kelamin", width: 14 },
        { header: "barang", width: 40 },
        { header: "amplop", width: 17 },
        { header: "nominal", width: 14, type: "number" },
        { header: "catatan", width: 28 },
        { header: "meja", width: 16 },
      ],
      rows: [...items]
        .reverse()
        .map((entry) => [
          wibTime(entry.recordedAt),
          safeCell(entry.name),
          safeCell(entry.address ?? ""),
          entry.gender ? GENDER_LABEL[entry.gender] : "",
          safeCell(formatBuwuhItems(entry.items)),
          entry.envelopeAt ? wibTime(entry.envelopeAt) : "",
          entry.amount || null,
          safeCell(entry.note ?? ""),
          safeCell(entry.deviceName ?? (entry.editedAt ? "admin" : "")),
        ]),
    },
    {
      name: "Rekap",
      columns: [
        { header: "barang", width: 24 },
        { header: "jumlah", width: 12, type: "number" },
        { header: "satuan", width: 12 },
        { header: "pemberi", width: 10, type: "number" },
      ],
      rows: [
        ["Uang (Rp)", amountTotal, "", envelopesOpened],
        ["Amplop belum dibuka", envelopes - envelopesOpened, "amplop", envelopes - envelopesOpened],
        ...goods.map((g) => [safeCell(g.name), g.quantity, safeCell(g.unit), g.givers]),
      ],
    },
  ]);
}
