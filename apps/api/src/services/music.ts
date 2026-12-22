import { randomUUID } from "node:crypto";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Music } from "@wedding/shared";
import type { Db } from "../db/client.js";
import { invitationCover } from "../db/schema.js";
import { AppError } from "../http/errors.js";

/** Subfolder MEDIA_DIR untuk musik latar undangan (bukan id media, dilewati ZIP foto). */
export const MUSIC_DIR = "music";

const MIME = { mp3: "audio/mpeg", m4a: "audio/mp4" } as const;
type MusicExt = keyof typeof MIME;
/** Nama berkas musik yang sah di alamat publik: `<uuid>.mp3` atau `<uuid>.m4a`. */
export const MUSIC_FILE_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(mp3|m4a)$/;

/** Jenis berkas dari isinya: MP3 (tag ID3 atau kepala bingkai MPEG layer III) atau M4A/AAC. */
export function sniffMusic(data: Buffer): MusicExt | null {
  if (data.length < 12) return null;
  if (data.subarray(0, 3).toString("latin1") === "ID3") return "mp3";
  if (data.subarray(4, 8).toString("latin1") === "ftyp") return "m4a";
  const [a = 0, b = 0] = data;
  return a === 0xff && (b & 0xe6) === 0xe2 ? "mp3" : null;
}

const musicUrl = (file: string) => `/media/${MUSIC_DIR}/${file}`;

export async function getMusic(db: Db): Promise<Music | null> {
  const [row] = await db
    .select({ file: invitationCover.musicFile, name: invitationCover.musicName })
    .from(invitationCover)
    .limit(1);
  return row?.file ? { url: musicUrl(row.file), name: row.name ?? row.file } : null;
}

/** Mengganti lagu; mengembalikan nama berkas lama yang tidak dipakai lagi. */
async function setMusic(db: Db, file: string | null, name: string | null) {
  const [existing] = await db
    .select({ file: invitationCover.musicFile })
    .from(invitationCover)
    .limit(1);
  const values = { musicFile: file, musicName: name, updatedAt: new Date() };
  await db
    .insert(invitationCover)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: invitationCover.id, set: values });
  return existing?.file && existing.file !== file ? existing.file : null;
}

/** Menyimpan lagu baru (apa adanya) dan menghapus lagu sebelumnya. */
export async function saveMusic(
  db: Db,
  dir: string,
  input: { data: Buffer; name: string },
): Promise<Music | null> {
  const ext = sniffMusic(input.data);
  if (!ext) throw new AppError(400, "VALIDATION_ERROR", "Berkas bukan musik MP3 atau M4A");
  const file = `${randomUUID()}.${ext}`;
  await mkdir(join(dir, MUSIC_DIR), { recursive: true });
  await writeFile(join(dir, MUSIC_DIR, file), input.data);
  const old = await setMusic(db, file, input.name.slice(0, 200) || file);
  if (old) await rm(join(dir, MUSIC_DIR, old), { force: true });
  return getMusic(db);
}

/** Berkasnya dibuang purgeUndo setelah penghapusan tidak bisa diurungkan lagi. */
export async function removeMusic(db: Db): Promise<void> {
  await setMusic(db, null, null);
}

/** Berkas musik untuk tamu; nama harus sudah cocok dengan MUSIC_FILE_RE. */
export async function musicFile(dir: string, file: string) {
  const path = join(dir, MUSIC_DIR, file);
  const info = await stat(path).catch(() => null);
  if (!info) throw new AppError(404, "NOT_FOUND", "Musik tidak ditemukan");
  return { path, size: info.size, mimeType: MIME[file.endsWith(".mp3") ? "mp3" : "m4a"] };
}
