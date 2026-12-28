import { randomUUID } from "node:crypto";
import { access, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  MAX_LARGE_SIDE,
  MEDIA_JPEG_FILE,
  MEDIA_OG_FILE,
  type Media,
  type MediaFormat,
  type MediaVariant,
  mediaFile,
  mediaUrl,
  ogSize,
  SITE_ICONS,
  type SiteIconName,
  THUMB_SIDE,
} from "@wedding/shared";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import sharp from "sharp";
import type { Db } from "../db/client.js";
import { media } from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { stripJpegMetadata } from "./jpeg-clean.js";
import { createOneAtATime } from "./one-at-a-time.js";

// Batas piksel gambar masukan (mencegah "bom dekompresi": berkas kecil yang terurai jadi raksasa).
const MAX_INPUT_PIXELS = 50_000_000;

/**
 * Batas piksel hasil jalur WebP (PNG, WebP, dan JPEG yang tidak bisa disimpan apa adanya). Encoder
 * near-lossless memakan ±25 MB memori per megapiksel: 24 MP hampir menghabiskan `mem_limit` container
 * api (768 MB) dan bisa mematikan API, 13 MP ±350 MB. Cukup untuk foto HP 12 MP (sampai 4080 × 3072).
 */
const MAX_WEBP_PIXELS = 13_000_000;

/**
 * Tabel dan kolom yang menunjuk ke `media.id`. Gambar yang masih dipakai tidak boleh dihapus.
 * Tambahkan di sini setiap kali ada kolom foto baru.
 */
export const MEDIA_USERS: { table: string; column: string }[] = [
  { table: "couple_profiles", column: "photo_media_id" },
  { table: "story_items", column: "photo_media_id" },
  { table: "gallery_items", column: "photo_media_id" },
  { table: "gift_accounts", column: "qr_media_id" },
  { table: "wishlist_items", column: "photo_media_id" },
  { table: "invitation_cover", column: "photo_media_id" },
  { table: "invitation_cover", column: "opening_photo_media_id" },
  { table: "invitation_cover", column: "closing_photo_media_id" },
  { table: "invitation_cover", column: "story_ig_photo_media_id" },
  { table: "settings", column: "seo_image_media_id" },
  { table: "settings", column: "logo_media_id" },
  { table: "booth_photos", column: "media_id" },
  { table: "vendor_payments", column: "proof_media_id" },
  { table: "moodboard_config", column: "cover_media_id" },
  { table: "moodboard_photos", column: "media_id" },
  { table: "guest_uploads", column: "media_id" },
  // Foto dari data yang baru dihapus, ditahan selama masih bisa diurungkan (services/undo.ts).
  { table: "undo_media", column: "media_id" },
];

const toMedia = (row: typeof media.$inferSelect): Media => ({
  id: row.id,
  width: row.width,
  height: row.height,
  bytes: row.bytes,
  originalName: row.originalName,
  createdAt: row.createdAt.toISOString(),
  large: mediaUrl(row.id, "large", row.format as MediaFormat),
  thumb: mediaUrl(row.id, "thumb"),
});

const unsupported = () =>
  new AppError(400, "VALIDATION_ERROR", "Berkas bukan gambar yang didukung (JPEG, PNG, atau WebP)");

/**
 * Mengodekan ke WebP: putar sesuai EXIF lalu buang metadata (termasuk lokasi GPS). Varian `large`
 * tidak diperkecil (kecuali melewati MAX_LARGE_SIDE) dan memakai mode near-lossless: selisih
 * piksel terhadap aslinya di bawah 1 dari 255, jadi detail halus dan warna tetap terjaga. WebP
 * berlossy biasa, bahkan di kualitas 95, masih mengurangi detail warna (selisih 2-5). Hanya
 * `thumb` yang dikecilkan dan berlossy.
 *
 * `effort: 0` untuk `large`: hanya mengatur seberapa keras encoder mencari berkas terkecil, bukan
 * kualitas. Diukur pada foto 24 MP: effort 4 (bawaan) 68–178 detik, selisih piksel maks 1;
 * effort 0 7 detik, selisih 0, berkas ±27% lebih besar. Tanpa ini unggahan terasa macet.
 */
async function render(input: Buffer, variant: MediaVariant) {
  const side = variant === "large" ? MAX_LARGE_SIDE : THUMB_SIDE;
  return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
    .webp(variant === "large" ? { nearLossless: true, quality: 95, effort: 0 } : { quality: 80 })
    .toBuffer({ resolveWithObject: true });
}

type Prepared = {
  format: MediaFormat;
  large: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
};

/**
 * JPEG disimpan apa adanya: data gambarnya disalin byte demi byte (tanpa kompres ulang, tanpa
 * perkecilan), hanya metadata yang dibuang (lihat stripJpegMetadata). Jauh lebih cepat daripada
 * mengodekan ulang (foto 24 MP: ±0,06 detik, bukan ±7 detik) dan berkasnya tetap seukuran asli.
 * null bila bukan JPEG biasa atau sisinya melebihi `maxSide`; pemanggil memakai jalur WebP.
 */
async function prepareOriginalJpeg(
  input: Buffer,
  maxSide = MAX_LARGE_SIDE,
): Promise<Prepared | null> {
  const meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  if (meta.format !== "jpeg" || !meta.width || !meta.height) return null;
  if (meta.width * meta.height > MAX_INPUT_PIXELS) return null;
  if (Math.max(meta.width, meta.height) > maxSide) return null;
  const orientation = meta.orientation ?? 1;
  const large = stripJpegMetadata(input, orientation);
  if (!large) return null;
  // Thumbnail sekaligus memastikan JPEG-nya benar-benar bisa dibaca.
  const thumb = await render(input, "thumb");
  // Orientasi 5-8: foto diputar 90°, jadi lebar dan tinggi tampilannya tertukar.
  const turned = orientation >= 5 && orientation <= 8;
  return {
    format: "jpeg",
    large,
    thumb: thumb.data,
    width: turned ? meta.height : meta.width,
    height: turned ? meta.width : meta.height,
  };
}

/** Hanya format foto biasa; libvips juga bisa membaca SVG, TIFF, HEIF, dll. yang tidak perlu diterima. */
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

/** Menolak gambar yang terlalu besar untuk jalur WebP, dihitung sesudah dibatasi MAX_LARGE_SIDE. */
function assertWebpSize(width: number, height: number) {
  const scale = Math.min(1, MAX_LARGE_SIDE / Math.max(width, height));
  if (width * height * scale ** 2 <= MAX_WEBP_PIXELS) return;
  throw new AppError(
    400,
    "VALIDATION_ERROR",
    `Gambar ${width} × ${height} piksel terlalu besar. Simpan sebagai JPEG dengan sisi terpanjang maksimal ${MAX_LARGE_SIDE} piksel.`,
  );
}

/** Dua gambar besar yang dikodekan bersamaan memakan memori dua kali lipat, jadi bergantian. */
const encodeOneAtATime = createOneAtATime();

async function prepare(input: Buffer): Promise<Prepared> {
  try {
    const { format, width, height } = await sharp(input, {
      limitInputPixels: MAX_INPUT_PIXELS,
    }).metadata();
    if (!format || !ALLOWED_FORMATS.has(format)) throw unsupported();
    const original = await prepareOriginalJpeg(input);
    if (original) return original;
    assertWebpSize(width, height);
    return await encodeOneAtATime(async () => {
      const large = await render(input, "large");
      const thumb = await render(input, "thumb");
      return {
        format: "webp",
        large: large.data,
        thumb: thumb.data,
        width: large.info.width,
        height: large.info.height,
      };
    });
  } catch (err) {
    throw err instanceof AppError ? err : unsupported();
  }
}

export async function saveMedia(
  db: Db,
  dir: string,
  input: { buffer: Buffer; originalName: string | null },
): Promise<Media> {
  return storePrepared(db, dir, await prepare(input.buffer), input.originalName);
}

/**
 * Foto kiriman tamu: hanya JPEG, berapa pun sisinya (sampai MAX_INPUT_PIXELS). Jalur WebP sengaja
 * tidak dipakai: PNG 24 MP memakan ±770 MB memori, cukup untuk mematikan API saat hari-H, sedangkan
 * JPEG 50 MP hanya ±100 MB.
 */
export async function saveOriginalJpeg(db: Db, dir: string, buffer: Buffer): Promise<Media> {
  const prepared = await prepareOriginalJpeg(buffer, Number.POSITIVE_INFINITY).catch(() => null);
  if (!prepared) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Foto tidak bisa dibaca. Kirim foto JPEG dari galeri HP, maksimal 50 megapiksel.",
    );
  }
  return storePrepared(db, dir, prepared, null);
}

async function storePrepared(
  db: Db,
  dir: string,
  prepared: Prepared,
  originalName: string | null,
): Promise<Media> {
  const id = randomUUID();
  const folder = join(dir, id);
  await mkdir(folder, { recursive: true });
  try {
    await writeFile(join(folder, mediaFile("large", prepared.format)), prepared.large);
    await writeFile(join(folder, "thumb.webp"), prepared.thumb);
    const [row] = await db
      .insert(media)
      .values({
        id,
        width: prepared.width,
        height: prepared.height,
        bytes: prepared.large.length,
        format: prepared.format,
        originalName: originalName?.slice(0, 200) || null,
      })
      .returning();
    if (!row) throw new Error("Gagal menyimpan gambar");
    return toMedia(row);
  } catch (err) {
    await rm(folder, { recursive: true, force: true });
    throw err;
  }
}

export async function listMedia(db: Db): Promise<Media[]> {
  const rows = await db.select().from(media).orderBy(desc(media.createdAt), desc(media.id));
  return rows.map(toMedia);
}

export async function isMediaReferenced(db: Db, id: string): Promise<boolean> {
  for (const { table, column } of MEDIA_USERS) {
    const rows = await db.execute(
      sql`select 1 from ${sql.identifier(table)} where ${sql.identifier(column)} = ${id} limit 1`,
    );
    if (rows.length > 0) return true;
  }
  return false;
}

/**
 * Id gambar yang barisnya baru saja terlihat ada, agar rute publik /media tidak bertanya ke database
 * untuk setiap ubin galeri. Dihapus saat gambarnya dihapus; kedaluwarsa sendiri setelah 5 menit.
 */
const knownMedia = new Map<string, number>();
const KNOWN_TTL_MS = 5 * 60 * 1000;
const KNOWN_MAX = 10_000;

/**
 * Apakah gambar ini masih ada di database. Rute publik hanya menyajikan berkas yang punya baris:
 * folder sisa (mis. dipulihkan dari cadangan setelah dihapus admin) tidak boleh tersaji lagi.
 */
export async function mediaExists(db: Db, id: string, now = Date.now()): Promise<boolean> {
  const seen = knownMedia.get(id);
  if (seen !== undefined && now - seen < KNOWN_TTL_MS) return true;
  const [row] = await db.select({ id: media.id }).from(media).where(eq(media.id, id)).limit(1);
  if (!row) {
    knownMedia.delete(id);
    return false;
  }
  if (knownMedia.size >= KNOWN_MAX) knownMedia.clear();
  knownMedia.set(id, now);
  return true;
}

/** Menghapus baris dan berkasnya. Menolak gambar yang masih dipakai bagian undangan. */
export async function deleteMedia(db: Db, dir: string, id: string): Promise<void> {
  const [row] = await db.select({ id: media.id }).from(media).where(eq(media.id, id)).limit(1);
  if (!row) throw new AppError(404, "NOT_FOUND", "Gambar tidak ditemukan");
  if (await isMediaReferenced(db, id)) {
    throw new AppError(409, "CONFLICT", "Gambar masih dipakai di undangan. Lepaskan dulu.");
  }
  await db.delete(media).where(eq(media.id, id));
  knownMedia.delete(id);
  await rm(join(dir, id), { recursive: true, force: true });
}

/** Menghapus gambar yang sudah tidak dipakai (mis. foto lama yang diganti); tanpa galat bila sudah hilang. */
export async function discardMedia(db: Db, dir: string, id: string | null | undefined) {
  if (!id) return;
  try {
    await deleteMedia(db, dir, id);
  } catch (err) {
    if (err instanceof AppError && (err.status === 404 || err.status === 409)) return;
    throw err;
  }
}

/** Gambar yang diunggah tetapi tidak dipakai apa pun lebih lama dari ini dianggap terbuang. */
const ORPHAN_TTL_MS = 60 * 60 * 1000;

/**
 * Menghapus gambar yatim: diunggah di formulir yang lalu dibatalkan atau tidak pernah disimpan.
 * Dipanggil setiap ada unggahan baru, jadi tidak perlu penjadwal. Gambar yang sedang dipakai
 * tidak pernah disentuh (dicek lewat isMediaReferenced).
 */
export async function sweepOrphanMedia(db: Db, dir: string, now = Date.now()): Promise<number> {
  // Satu kueri untuk semua kandidat: tanpa ini setiap gambar lama (mis. ratusan foto booth) dicek
  // ke setiap tabel pemakai satu per satu pada setiap unggahan.
  const unused = and(
    ...MEDIA_USERS.map(
      ({ table, column }) =>
        sql`not exists (select 1 from ${sql.identifier(table)} where ${sql.identifier(column)} = ${media.id})`,
    ),
  );
  const old = await db
    .select({ id: media.id })
    .from(media)
    .where(and(lt(media.createdAt, new Date(now - ORPHAN_TTL_MS)), unused));
  let removed = 0;
  for (const { id } of old) {
    // Cek ulang per gambar: bisa saja baru dipakai di antara kueri di atas dan penghapusan.
    if (await isMediaReferenced(db, id)) continue;
    await db.delete(media).where(eq(media.id, id));
    knownMedia.delete(id);
    await rm(join(dir, id), { recursive: true, force: true });
    removed += 1;
  }
  return removed + (await sweepOrphanFolders(db, dir, now));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Menghapus folder gambar di disk yang tidak punya baris di database (mis. ikut dipulihkan dari
 * cadangan setelah gambarnya dihapus). Folder lain (mis. `voice/`, `music/`) tidak disentuh, dan folder yang
 * lebih muda dari ORPHAN_TTL_MS dibiarkan karena bisa jadi unggahan yang barisnya belum tersimpan.
 */
async function sweepOrphanFolders(db: Db, dir: string, now: number): Promise<number> {
  let names: string[];
  try {
    names = (await readdir(dir, { withFileTypes: true }))
      .filter((e) => e.isDirectory() && UUID_RE.test(e.name))
      .map((e) => e.name);
  } catch {
    return 0;
  }
  if (names.length === 0) return 0;
  const rows = await db.select({ id: media.id }).from(media).where(inArray(media.id, names));
  const known = new Set(rows.map((r) => r.id));
  let removed = 0;
  for (const name of names) {
    if (known.has(name)) continue;
    try {
      const info = await stat(join(dir, name));
      if (now - info.mtimeMs < ORPHAN_TTL_MS) continue;
    } catch {
      continue;
    }
    // Cek ulang: baris bisa saja baru tersimpan di antara kueri di atas dan penghapusan.
    const [row] = await db.select({ id: media.id }).from(media).where(eq(media.id, name)).limit(1);
    if (row) continue;
    await rm(join(dir, name), { recursive: true, force: true });
    removed += 1;
  }
  return removed;
}

/** Isi satu berkas di folder gambar (mis. `large.jpg`), atau null bila tidak ada. */
export async function readMediaFile(dir: string, id: string, file: string): Promise<Buffer | null> {
  try {
    return await readFile(join(dir, id, file));
  } catch {
    return null;
  }
}

/** Isi berkas varian, atau null bila tidak ada. `large` bisa `large.jpg` atau `large.webp`. */
export async function readVariant(
  dir: string,
  id: string,
  variant: MediaVariant,
): Promise<Buffer | null> {
  if (variant === "thumb") return readMediaFile(dir, id, "thumb.webp");
  return (
    (await readMediaFile(dir, id, mediaFile("large", "jpeg"))) ??
    readMediaFile(dir, id, mediaFile("large", "webp"))
  );
}

/**
 * Salinan JPEG untuk foto yang diunduh/dibagikan tamu (`photo.jpg`, lihat MEDIA_JPEG_FILE).
 * Kualitas 95 tanpa pengurangan warna (4:4:4), jadi selisihnya dengan aslinya tidak terlihat.
 * Ditulis lewat berkas sementara lalu di-rename, agar permintaan yang bersamaan tidak pernah
 * membaca berkas setengah jadi.
 */
export async function saveJpegCopy(dir: string, id: string, input: Buffer): Promise<Buffer> {
  const data = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({
      width: MAX_LARGE_SIDE,
      height: MAX_LARGE_SIDE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 95, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toBuffer();
  const tmp = join(dir, id, `${MEDIA_JPEG_FILE}.${randomUUID()}.tmp`);
  await writeFile(tmp, data);
  await rename(tmp, join(dir, id, MEDIA_JPEG_FILE));
  return data;
}

/**
 * Pembuatan berkas turunan yang sedang berjalan, per berkas. Permintaan serentak untuk berkas yang
 * sama menunggu hasil yang sama, jadi foto populer tidak dikodekan ulang N kali sekaligus.
 */
const deriving = new Map<string, Promise<Buffer | null>>();

function deriveOnce(key: string, make: () => Promise<Buffer | null>): Promise<Buffer | null> {
  const running = deriving.get(key);
  if (running) return running;
  const promise = make().finally(() => deriving.delete(key));
  deriving.set(key, promise);
  return promise;
}

/**
 * Isi salinan JPEG, atau null bila gambarnya tidak ada. Foto lama yang belum punya salinan dibuat
 * sekali dari varian `large` (near-lossless) lalu disimpan.
 */
export async function readJpeg(dir: string, id: string): Promise<Buffer | null> {
  // Unggahan JPEG yang disimpan apa adanya sudah berupa JPEG penuh.
  const original = await readMediaFile(dir, id, mediaFile("large", "jpeg"));
  if (original) return original;
  try {
    return await readFile(join(dir, id, MEDIA_JPEG_FILE));
  } catch {
    return deriveOnce(`${id}/${MEDIA_JPEG_FILE}`, async () => {
      const large = await readVariant(dir, id, "large");
      if (!large) return null;
      return saveJpegCopy(dir, id, large);
    });
  }
}

/**
 * Path JPEG penuh foto ini: `large.jpg` asli bila ada (tidak disalin, tidak dikodekan ulang),
 * selain itu salinan `photo.jpg` yang dibuat sekali dari `large` bila belum ada.
 */
export async function ensureJpeg(dir: string, id: string): Promise<string> {
  const original = join(dir, id, mediaFile("large", "jpeg"));
  try {
    await access(original);
    return original;
  } catch {
    const copy = join(dir, id, MEDIA_JPEG_FILE);
    try {
      await access(copy);
    } catch {
      await readJpeg(dir, id);
    }
    return copy;
  }
}

/** Menulis berkas turunan lewat berkas sementara lalu rename (tidak pernah terbaca setengah jadi). */
async function writeDerived(dir: string, id: string, file: string, data: Buffer) {
  const tmp = join(dir, id, `${file}.${randomUUID()}.tmp`);
  await writeFile(tmp, data);
  await rename(tmp, join(dir, id, file));
}

/** Membaca berkas turunan; bila belum ada, dibuat sekali dari varian `large` lalu disimpan. */
async function readDerived(
  dir: string,
  id: string,
  file: string,
  make: (large: Buffer) => Promise<Buffer>,
): Promise<Buffer | null> {
  try {
    return await readFile(join(dir, id, file));
  } catch {
    return deriveOnce(`${id}/${file}`, async () => {
      const large = await readVariant(dir, id, "large");
      if (!large) return null;
      const data = await make(large);
      await writeDerived(dir, id, file, data);
      return data;
    });
  }
}

/** Gambar kartu tautan: JPEG lebar 1200, sisi mengikuti foto (ogSize), potongan tengah. */
export function readOgImage(dir: string, id: string): Promise<Buffer | null> {
  return readDerived(dir, id, MEDIA_OG_FILE, async (large) => {
    const meta = await sharp(large, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    // Orientasi 5-8: foto diputar 90°, jadi lebar dan tinggi tampilannya tertukar.
    const turned = (meta.orientation ?? 1) >= 5;
    const size = ogSize(
      (turned ? meta.height : meta.width) ?? 0,
      (turned ? meta.width : meta.height) ?? 0,
    );
    return sharp(large, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ ...size, fit: "cover", position: "centre" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  });
}

/** Satu ikon situs dari logo (lihat SITE_ICONS), PNG, disimpan di samping gambarnya. */
export function readSiteIcon(dir: string, id: string, name: SiteIconName): Promise<Buffer | null> {
  const { size, mode } = SITE_ICONS[name];
  return readDerived(dir, id, `icon-${name}`, async (large) => {
    const transparent = { r: 255, g: 255, b: 255, alpha: 0 };
    // Ikon maskable: logo di 80% tengah, sisanya latar, agar tidak terpotong lingkaran Android.
    const inner = mode === "maskable" ? Math.round(size * 0.8) : size;
    const logo = await sharp(large, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ width: inner, height: inner, fit: "contain", background: transparent })
      .png()
      .toBuffer();
    const canvas = sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: mode === "transparent" ? transparent : { r: 255, g: 255, b: 255, alpha: 1 },
      },
    });
    return canvas
      .composite([{ input: logo, gravity: "centre" }])
      .png({ compressionLevel: 9 })
      .toBuffer();
  });
}
