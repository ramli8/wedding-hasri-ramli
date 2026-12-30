import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { getTableColumns, getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { Zip, ZipPassThrough } from "fflate";
import type { Db } from "../db/client.js";
import * as schema from "../db/schema.js";

/**
 * Tabel yang tidak ikut diekspor: akun admin dan sesinya (berisi kata sandi dan token), serta
 * salinan sementara data yang baru dihapus.
 */
const EXCLUDED_TABLES = new Set(["admins", "admin_sessions", "undo_entries", "undo_media"]);
/** Kolom rahasia yang dibuang dari tabel lain. */
const SECRET_COLUMNS: Record<string, string[]> = {
  devices: ["pairingCodeHash", "pairingCode", "tokenHash"],
  panitia_members: ["token"],
  rundown_config: ["token"],
  moodboard_config: ["token"],
  vip_config: ["token"],
};

export const EXPORT_FORMAT = "wedding-export-v1";

/**
 * Seluruh isi database sebagai satu objek JSON (tamu, undangan, check-in, hadiah, vendor, dst.),
 * tanpa akun admin, sesi, dan token perangkat. Untuk arsip pribadi dan pemindahan data; cadangan
 * utama tetap pg_dump (lihat docs/backup.md).
 */
export async function exportAllData(db: Db, appVersion: string) {
  const tables: Record<string, unknown[]> = {};
  const all = (Object.values(schema) as unknown[]).filter((value): value is PgTable =>
    is(value, PgTable),
  );
  for (const table of all) {
    const name = getTableName(table);
    if (EXCLUDED_TABLES.has(name)) continue;
    const secret = new Set(SECRET_COLUMNS[name] ?? []);
    const columns = Object.fromEntries(
      Object.entries(getTableColumns(table)).filter(([key]) => !secret.has(key)),
    );
    tables[name] = await db.select(columns).from(table);
  }
  return { format: EXPORT_FORMAT, exportedAt: new Date().toISOString(), appVersion, tables };
}

/**
 * ZIP seluruh foto (`<id>/large.jpg` atau `large.webp`, dan `thumb.webp`) sebagai aliran: satu berkas diproses per
 * tarikan, jadi memori tetap kecil walau fotonya banyak dan besar. WebP sudah terkompresi,
 * jadi disimpan tanpa kompresi ulang. `skip`: id foto yang punya ZIP sendiri (kiriman tamu di menu
 * Ucapan), supaya ZIP ini tidak melewati batas 4 GB.
 */
export async function mediaZipStream(
  dir: string,
  skip: ReadonlySet<string> = new Set(),
): Promise<ReadableStream<Uint8Array>> {
  let ids: string[] = [];
  try {
    ids = (await readdir(dir, { withFileTypes: true }))
      // `voice` (pesan suara) dan `music` (musik latar) bukan foto.
      .filter((entry) => entry.isDirectory() && !["voice", "music"].includes(entry.name))
      .map((entry) => entry.name)
      .filter((id) => !skip.has(id))
      .sort();
  } catch {
    // Folder belum ada: ZIP kosong.
  }
  return zipFilesStream(
    ids.flatMap((id) =>
      // `large` berupa large.jpg (JPEG asli) atau large.webp; yang tidak ada dilewati.
      ["large.jpg", "large.webp", "thumb.webp"].map((file) => ({
        name: `${id}/${file}`,
        source: join(dir, id, file),
      })),
    ),
  );
}

/**
 * ZIP berkas di disk sebagai aliran, satu berkas per tarikan (memori tetap kecil). Isi disimpan
 * tanpa kompresi ulang; berkas yang hilang saat ZIP dibuat dilewati.
 */
export function zipFilesStream(
  files: { name: string; source: string }[],
): ReadableStream<Uint8Array> {
  const queue = [...files];

  let controllerRef: ReadableStreamDefaultController<Uint8Array>;
  let finished = false;
  const zip = new Zip((error, chunk, final) => {
    if (error) controllerRef.error(error);
    else {
      controllerRef.enqueue(chunk);
      if (final) {
        finished = true;
        controllerRef.close();
      }
    }
  });

  return new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
    },
    async pull() {
      if (finished) return;
      // Berkas hilang (mis. dihapus saat ekspor berjalan) dilewati sampai ada yang terkirim: tarikan
      // yang tidak mengirim apa pun tidak dipanggil lagi, dan unduhannya berhenti di tengah.
      for (let next = queue.shift(); next; next = queue.shift()) {
        const data = await readFile(next.source).catch(() => null);
        if (!data) continue;
        const entry = new ZipPassThrough(next.name);
        zip.add(entry);
        entry.push(data, true);
        return;
      }
      zip.end();
    },
  });
}
