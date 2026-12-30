import { rm } from "node:fs/promises";
import { join } from "node:path";
import { eq, inArray, lt, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { isForeignKeyViolation, isUniqueViolation } from "../db/errors.js";
import {
  boothPhotoDeletions,
  buwuhEntries,
  guests,
  type UndoSnapshot,
  undoEntries,
  undoMedia,
} from "../db/schema.js";
import type { AppDeps } from "../http/env.js";
import { AppError } from "../http/errors.js";
import { buwuhTouch } from "./buwuh.js";
import { type Executor, lockBuwuhRev, lockGuestRev } from "./checkin-log.js";
import { guestTouch, restoreGuest, syncGuestEvents } from "./guests.js";
import { discardMedia, MEDIA_USERS } from "./media.js";
import { MUSIC_DIR } from "./music.js";
import { voicePath } from "./voice.js";

/**
 * Tombol "Urungkan" di notifikasi hapus. Sebelum sebuah data dihapus, barisnya (beserta baris anak
 * yang ikut terhapus dan rujukan yang dilepas) disalin ke `undo_entries`; mengurungkan = menulisnya
 * kembali dengan id yang sama. Relasinya dibaca dari katalog Postgres, jadi tabel atau kolom baru
 * ikut tanpa kode tambahan. Berkas foto, suara, dan musik ditahan selama salinannya masih ada, lalu
 * dibuang permanen setelah UNDO_TTL_MS.
 */
export const UNDO_TTL_MS = 2 * 60 * 1000;

type Row = Record<string, unknown>;

/** Tabel yang tidak kehilangan barisnya saat dihapus, dan kolom yang berubah karenanya. */
const SOFT_COLUMNS: Record<string, string[]> = {
  guests: ["deleted_at"],
  vendors: ["deleted_at", "is_selected"],
  buwuh_entries: ["deleted_at", "edited_at", "admin_id"],
  invitation_cover: ["music_file", "music_name"],
};

const ident = (name: string) => sql.identifier(name);
/** Baris JSON menjadi baris bertipe tabelnya, sehingga tanggal, uuid, dan jsonb kembali persis. */
const records = (table: string, rows: Row[]) =>
  sql`jsonb_populate_recordset(null::${ident(table)}, ${JSON.stringify(rows)}::jsonb)`;

async function rowsWhere(tx: Executor, table: string, column: string, values: unknown[]) {
  if (values.length === 0) return [];
  const found = await tx.execute<{ row: Row }>(sql`
    select to_jsonb(t) as row from ${ident(table)} t
    where t.${ident(column)}::text in (select jsonb_array_elements_text(${JSON.stringify(values.map(String))}::jsonb))
  `);
  return Array.from(found, (r) => r.row);
}

/** Kunci baris: id, atau nama kolom dan nilainya untuk tabel berkunci gabungan (mis. rsvps). */
type RowKey = string | number | Record<string, string>;

async function rowByColumns(tx: Executor, table: string, key: Record<string, string>) {
  const same = sql.join(
    Object.entries(key).map(([name, value]) => sql`t.${ident(name)}::text = ${value}`),
    sql` and `,
  );
  const found = await tx.execute<{ row: Row }>(
    sql`select to_jsonb(t) as row from ${ident(table)} t where ${same}`,
  );
  return Array.from(found, (r) => r.row);
}

async function capture(tx: Executor, table: string, id: RowKey) {
  const root =
    typeof id === "object"
      ? await rowByColumns(tx, table, id)
      : await rowsWhere(tx, table, "id", [id]);
  const [row] = root;
  if (!row) return null;
  const softColumns = SOFT_COLUMNS[table];
  if (softColumns) {
    const soft = { table, columns: softColumns, row };
    return { rows: [], links: [], soft } satisfies UndoSnapshot;
  }

  const snapshot: UndoSnapshot = { rows: [{ table, rows: root }], links: [] };
  // Turun per tingkat: anak yang cascade ikut disalin, selain itu cukup rujukannya.
  for (let i = 0; i < snapshot.rows.length; i++) {
    const parent = snapshot.rows[i] as UndoSnapshot["rows"][number];
    const ids = parent.rows.flatMap((r) => (r.id === undefined ? [] : [r.id]));
    if (ids.length === 0) continue;
    const children = await tx.execute<{ table: string; column: string; cascade: boolean }>(sql`
      select k.relname as "table", a.attname as "column", c.confdeltype = 'c' as "cascade"
      from pg_constraint c
      join pg_class k on k.oid = c.conrelid
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f' and c.confrelid = ${parent.table}::regclass
      order by k.relname, a.attname
    `);
    for (const child of children) {
      const rows = await rowsWhere(tx, child.table, child.column, ids);
      if (rows.length === 0) continue;
      if (child.cascade) {
        snapshot.rows.push({ table: child.table, rows });
        continue;
      }
      const key = await primaryKey(tx, child.table);
      snapshot.links.push({
        table: child.table,
        column: child.column,
        key,
        rows: rows.map((r) => Object.fromEntries([...key, child.column].map((k) => [k, r[k]]))),
      });
    }
  }
  if (table === "guest_groups") {
    const members = snapshot.links.find((l) => l.table === "guests")?.rows.map((r) => r.id) ?? [];
    snapshot.guestEvents = await rowsWhere(tx, "guest_events", "guest_id", members);
  }
  return snapshot;
}

async function primaryKey(tx: Executor, table: string): Promise<string[]> {
  const rows = await tx.execute<{ name: string }>(sql`
    select a.attname as name from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
    where i.indrelid = ${table}::regclass and i.indisprimary
  `);
  return Array.from(rows, (r) => r.name);
}

/**
 * Menjalankan penghapusan dan mencatat salinannya dalam satu transaksi. `undoId` null bila datanya
 * tidak ada (penghapusnya sendiri yang melempar 404). Penghapus memakai `tx` yang diberikan;
 * `discardMedia` di dalamnya melewati gambar yang masih ditahan `undo_media`.
 */
export async function withUndo<T>(
  { db, config }: Pick<AppDeps, "db" | "config">,
  table: string,
  id: RowKey,
  remove: (tx: Db) => Promise<T>,
): Promise<{ undoId: string | null; result: T }> {
  const done = await db.transaction(async (tx) => {
    // Sama dengan urutan kunci di deleteGroup: kunci rev tamu dulu, baru baris kelompoknya.
    if (table === "guest_groups") await lockGuestRev(tx);
    const snapshot = await capture(tx, table, id);
    let undoId: string | null = null;
    if (snapshot) {
      const [entry] = await tx
        .insert(undoEntries)
        .values({ snapshot, createdAt: new Date() })
        .returning({ id: undoEntries.id });
      undoId = entry?.id ?? null;
      const mediaIds = mediaIn(snapshot);
      if (undoId && mediaIds.length > 0) {
        const entryId = undoId;
        await tx.insert(undoMedia).values(mediaIds.map((mediaId) => ({ entryId, mediaId })));
      }
    }
    return { undoId, result: await remove(tx as unknown as Db) };
  });
  if (done.undoId) scheduleUndoPurge(db, config.mediaDir);
  return done;
}

const mediaIn = (snapshot: UndoSnapshot): string[] => [
  ...new Set(
    MEDIA_USERS.flatMap(({ table, column }) =>
      snapshot.rows
        .filter((part) => part.table === table)
        .flatMap((part) => part.rows.map((row) => row[column]))
        .filter((value): value is string => typeof value === "string"),
    ),
  ),
];

/** Mengembalikan data yang baru dihapus. Salinannya habis dipakai, jadi hanya berlaku sekali. */
export async function undoDelete(db: Db, id: string): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const [entry] = await tx
        .delete(undoEntries)
        .where(eq(undoEntries.id, id))
        .returning({ snapshot: undoEntries.snapshot });
      if (!entry) {
        throw new AppError(404, "NOT_FOUND", "Sudah terlalu lama; tidak bisa diurungkan lagi");
      }
      await restore(tx as unknown as Db, entry.snapshot);
    });
  } catch (err) {
    // Induknya ikut dihapus, atau nama yang sama sudah dipakai data baru.
    if (isForeignKeyViolation(err) || isUniqueViolation(err)) {
      throw new AppError(
        409,
        "CONFLICT",
        "Tidak bisa diurungkan karena data lain sudah berubah sejak dihapus",
      );
    }
    throw err;
  }
}

async function restore(tx: Db, snapshot: UndoSnapshot) {
  const { soft } = snapshot;
  if (soft?.table === "guests") {
    await restoreGuest(tx, String(soft.row.id));
    return;
  }
  if (soft) {
    if (soft.table === "buwuh_entries") await lockBuwuhRev(tx);
    const set = sql.join(
      soft.columns.map((name) => sql`${ident(name)} = r.${ident(name)}`),
      sql`, `,
    );
    await tx.execute(sql`
      update ${ident(soft.table)} t set ${set} from ${records(soft.table, [soft.row])} r
      where t.id = r.id
    `);
    // HP meja harus menarik lagi catatan yang kembali.
    if (soft.table === "buwuh_entries") {
      await tx
        .update(buwuhEntries)
        .set(buwuhTouch())
        .where(eq(buwuhEntries.id, String(soft.row.id)));
    }
    return;
  }

  for (const { table, rows } of snapshot.rows) {
    await tx.execute(sql`insert into ${ident(table)} select * from ${records(table, rows)}`);
    if (table === "booth_photos") {
      // Tanda "dihapus" membuat halaman foto menjawab 410 dan menolak unggahan ulang.
      const ids = rows.map((row) => String(row.id));
      await tx.delete(boothPhotoDeletions).where(inArray(boothPhotoDeletions.id, ids));
    }
  }
  for (const { table, column, key, rows } of snapshot.links) {
    if (table === "guests" && column === "group_id") {
      await returnGuests(tx, rows, snapshot.guestEvents ?? []);
      continue;
    }
    const same = sql.join(
      key.map((name) => sql`t.${ident(name)} = r.${ident(name)}`),
      sql` and `,
    );
    // Hanya yang memang terlepas: bila sementara itu sudah diarahkan ke data lain, biarkan.
    await tx.execute(sql`
      update ${ident(table)} t set ${ident(column)} = r.${ident(column)}
      from ${records(table, rows)} r where ${same} and t.${ident(column)} is null
    `);
  }
}

/** Kelompok yang dihapus sambil memindahkan tamunya: tamunya kembali, undangannya ikut. */
async function returnGuests(tx: Db, rows: Row[], invited: Row[]) {
  const [first] = rows;
  if (!first) return;
  const ids = rows.map((row) => String(row.id));
  await lockGuestRev(tx);
  await tx
    .update(guests)
    .set({ groupId: String(first.group_id), ...guestTouch() })
    .where(inArray(guests.id, ids));
  // Undangan lama dulu (beserta status terkirim dan diingatkan), baru disamakan dengan kelompoknya.
  await tx.execute(sql`
    insert into guest_events select * from ${records("guest_events", invited)}
    on conflict do nothing
  `);
  await syncGuestEvents(tx, ids);
}

/** Membuang salinan yang kedaluwarsa beserta berkasnya. Setelah ini data benar-benar hilang. */
export async function purgeUndo(db: Db, dir: string, now = Date.now()): Promise<number> {
  const expired = await db.transaction(async (tx) => {
    const entries = await tx
      .select({ id: undoEntries.id, snapshot: undoEntries.snapshot })
      .from(undoEntries)
      .where(lt(undoEntries.createdAt, new Date(now - UNDO_TTL_MS)))
      .for("update", { skipLocked: true });
    if (entries.length > 0) {
      await tx.delete(undoEntries).where(
        inArray(
          undoEntries.id,
          entries.map((entry) => entry.id),
        ),
      );
    }
    return entries;
  });
  for (const { snapshot } of expired) {
    for (const mediaId of mediaIn(snapshot)) await discardMedia(db, dir, mediaId);
    for (const { table, rows } of snapshot.rows) {
      if (table !== "voice_messages") continue;
      for (const row of rows) {
        await rm(voicePath(dir, String(row.id), String(row.mime_type)), { force: true });
      }
    }
    const music = snapshot.soft?.row.music_file;
    if (typeof music === "string") await rm(join(dir, MUSIC_DIR, music), { force: true });
  }
  return expired.length;
}

/** Tanpa penjadwal: tiap penghapusan memasang pembersihnya sendiri (juga dipanggil saat API mulai). */
export function scheduleUndoPurge(db: Db, dir: string) {
  setTimeout(() => {
    // Gagal (mis. database sedang mati) tidak apa: pembersih berkala di index.ts mengulanginya.
    purgeUndo(db, dir).catch(() => {});
  }, UNDO_TTL_MS + 1_000).unref();
}
