import { mkdir, statfs } from "node:fs/promises";
import { join } from "node:path";
import {
  GUEST_UPLOAD_MAX,
  type GuestUpload,
  type GuestUploadList,
  type GuestUploadResponse,
  type MediaFormat,
  type MyUploadsResponse,
  mediaFile,
  mediaUrl,
} from "@wedding/shared";
import { asc, count, desc, eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { guestGroups, guests, guestUploads, media } from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { zipFilesStream } from "./export.js";
import { toRef } from "./invitation.js";
import { discardMedia, saveOriginalJpeg } from "./media.js";

/**
 * Sisa ruang disk yang selalu dijaga. Database memakai disk yang sama, jadi disk yang penuh oleh
 * foto tamu akan menghentikan check-in.
 */
const MIN_FREE_BYTES = 2 * 1024 ** 3;
/** Format ZIP tanpa zip64 rusak di atas 4 GB; tiap berkas ZIP dijaga jauh di bawahnya. */
const ZIP_PART_BYTES = 2 * 1024 ** 3;

const full = () =>
  new AppError(
    409,
    "CONFLICT",
    `Anda sudah mengirim ${GUEST_UPLOAD_MAX} foto. Terima kasih banyak!`,
  );

async function countUploads(db: Pick<Db, "select">, guestId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(guestUploads)
    .where(eq(guestUploads.guestId, guestId));
  return row?.n ?? 0;
}

/** Diperiksa sebelum isi foto dibaca, supaya kiriman yang pasti ditolak tidak memakan memori. */
export async function assertCanUpload(db: Db, dir: string, guestId: string): Promise<void> {
  if ((await countUploads(db, guestId)) >= GUEST_UPLOAD_MAX) throw full();
  await mkdir(dir, { recursive: true });
  const disk = await statfs(dir);
  if (disk.bavail * disk.bsize < MIN_FREE_BYTES) {
    throw new AppError(503, "INTERNAL", "Penyimpanan foto sedang penuh. Coba lagi nanti.");
  }
}

/**
 * Foto diolah satu per satu: banyak tamu mengirim bersamaan di gedung, dan memori API terbatas
 * (HP pintu memakai API yang sama).
 */
let lastSave: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = lastSave.then(task, task);
  lastSave = run.catch(() => {});
  return run;
}

export function saveUpload(
  db: Db,
  dir: string,
  guestId: string,
  data: Buffer,
): Promise<GuestUploadResponse> {
  return oneAtATime(async () => {
    const saved = await saveOriginalJpeg(db, dir, data);
    try {
      return await db.transaction(async (tx) => {
        // Kunci baris tamu supaya dua kiriman bersamaan tidak melewati batas per tamu.
        await tx.select({ id: guests.id }).from(guests).where(eq(guests.id, guestId)).for("update");
        const already = await countUploads(tx, guestId);
        if (already >= GUEST_UPLOAD_MAX) throw full();
        const [row] = await tx
          .insert(guestUploads)
          .values({ guestId, mediaId: saved.id })
          .returning({ id: guestUploads.id });
        if (!row) throw new Error("Gagal menyimpan foto");
        return {
          item: { id: row.id, thumb: saved.thumb },
          remaining: GUEST_UPLOAD_MAX - already - 1,
        };
      });
    } catch (err) {
      await discardMedia(db, dir, saved.id);
      throw err;
    }
  });
}

/** Kiriman milik satu tamu, untuk halaman undangannya sendiri. */
export async function myUploads(db: Db, guestId: string): Promise<MyUploadsResponse> {
  const rows = await db
    .select({ id: guestUploads.id, mediaId: guestUploads.mediaId })
    .from(guestUploads)
    .where(eq(guestUploads.guestId, guestId))
    .orderBy(asc(guestUploads.createdAt), asc(guestUploads.id));
  return {
    items: rows.map((row) => ({ id: row.id, thumb: mediaUrl(row.mediaId, "thumb") })),
    remaining: Math.max(0, GUEST_UPLOAD_MAX - rows.length),
  };
}

// --- Admin ----------------------------------------------------------------------------------------

type ZipRow = {
  mediaId: string;
  format: string;
  bytes: number;
  guestName: string;
  createdAt: Date;
};

const zipRows = (db: Db): Promise<ZipRow[]> =>
  db
    .select({
      mediaId: media.id,
      format: media.format,
      bytes: media.bytes,
      guestName: guests.displayName,
      createdAt: guestUploads.createdAt,
    })
    .from(guestUploads)
    .innerJoin(media, eq(media.id, guestUploads.mediaId))
    .innerJoin(guests, eq(guests.id, guestUploads.guestId))
    .orderBy(asc(guestUploads.createdAt), asc(guestUploads.id));

/** Membagi foto berurutan menjadi bagian yang masing-masing tidak melebihi `limit` byte. */
export function splitZip<T extends { bytes: number }>(rows: T[], limit = ZIP_PART_BYTES): T[][] {
  const parts: T[][] = [];
  let size = 0;
  for (const row of rows) {
    const last = parts[parts.length - 1];
    if (!last || size + row.bytes > limit) {
      parts.push([row]);
      size = row.bytes;
    } else {
      last.push(row);
      size += row.bytes;
    }
  }
  return parts;
}

export async function listUploads(
  db: Db,
  { page, pageSize }: { page: number; pageSize: number },
): Promise<GuestUploadList> {
  const rows = await db
    .select({
      id: guestUploads.id,
      guestName: guests.displayName,
      groupName: guestGroups.name,
      createdAt: guestUploads.createdAt,
      media,
    })
    .from(guestUploads)
    .innerJoin(media, eq(media.id, guestUploads.mediaId))
    .innerJoin(guests, eq(guests.id, guestUploads.guestId))
    .leftJoin(guestGroups, eq(guestGroups.id, guests.groupId))
    .orderBy(desc(guestUploads.createdAt), desc(guestUploads.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const all = await zipRows(db);
  return {
    items: rows.flatMap((row): GuestUpload[] => {
      const ref = toRef(row.media);
      return ref ? [{ ...row, createdAt: row.createdAt.toISOString(), media: ref }] : [];
    }),
    total: all.length,
    zipParts: splitZip(all).length,
  };
}

export async function deleteUpload(db: Db, dir: string, id: string): Promise<void> {
  const [row] = await db
    .delete(guestUploads)
    .where(eq(guestUploads.id, id))
    .returning({ mediaId: guestUploads.mediaId });
  if (!row) throw new AppError(404, "NOT_FOUND", "Foto tidak ditemukan");
  await discardMedia(db, dir, row.mediaId);
}

/** ZIP foto tamu berkas asli, nama berkas = waktu WIB + nama tamu. `part` mulai dari 1. */
export async function uploadsZip(
  db: Db,
  dir: string,
  part: number,
): Promise<ReadableStream<Uint8Array>> {
  const rows = splitZip(await zipRows(db))[part - 1] ?? [];
  const used = new Set<string>();
  return zipFilesStream(
    rows.map((row) => {
      const wib = new Date(row.createdAt.getTime() + 7 * 3600_000)
        .toISOString()
        .slice(0, 16)
        .replace("T", "_")
        .replace(":", "-");
      const safeName = row.guestName.replace(/[^\p{L}\p{N} .'-]+/gu, "").trim() || "tamu";
      let name = `${wib} ${safeName}`;
      for (let i = 2; used.has(name); i++) name = `${wib} ${safeName} (${i})`;
      used.add(name);
      const file = mediaFile("large", row.format as MediaFormat);
      return { name: `${name}.${file.split(".").pop()}`, source: join(dir, row.mediaId, file) };
    }),
  );
}

/** Id gambar kiriman tamu: punya ZIP sendiri, jadi dilewati ZIP "Semua foto". */
export async function uploadMediaIds(db: Db): Promise<Set<string>> {
  const rows = await db.select({ id: guestUploads.mediaId }).from(guestUploads);
  return new Set(rows.map((row) => row.id));
}
