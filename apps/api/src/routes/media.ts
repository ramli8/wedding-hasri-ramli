import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
  MEDIA_JPEG_FILE,
  MEDIA_OG_FILE,
  mediaListResponseSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { sendAudio } from "../http/audio.js";
import type { AppDeps, AppEnv } from "../http/env.js";
import { AppError } from "../http/errors.js";
import { validate } from "../http/validate.js";
import {
  deleteMedia,
  listMedia,
  mediaExists,
  readJpeg,
  readMediaFile,
  readOgImage,
  saveMedia,
  sweepOrphanMedia,
} from "../services/media.js";
import { MUSIC_FILE_RE, musicFile } from "../services/music.js";

const idParam = z.object({ id: z.uuid() });

/** Unggah dan kelola gambar (admin). */
export function mediaAdminRoutes({ db, config }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/", async (c) => c.json(mediaListResponseSchema.parse({ items: await listMedia(db) })))
    .post(
      "/",
      // Batas sedikit di atas batas berkas agar bagian multipart lain tidak ikut menolak.
      bodyLimit({
        maxSize: MAX_UPLOAD_BYTES + 512 * 1024,
        onError: (c) =>
          c.json(
            {
              error: {
                code: "VALIDATION_ERROR",
                message: `Ukuran gambar maksimal ${MAX_UPLOAD_MB} MB`,
              },
            },
            413,
          ),
      }),
      async (c) => {
        const body = await c.req.parseBody().catch(() => null);
        const file = body?.file;
        if (!(file instanceof File)) {
          throw new AppError(400, "VALIDATION_ERROR", "Pilih berkas gambar dulu");
        }
        if (file.size === 0) throw new AppError(400, "VALIDATION_ERROR", "Berkas kosong");
        if (file.size > MAX_UPLOAD_BYTES) {
          throw new AppError(400, "VALIDATION_ERROR", `Ukuran gambar maksimal ${MAX_UPLOAD_MB} MB`);
        }
        await sweepOrphanMedia(db, config.mediaDir);
        const media = await saveMedia(db, config.mediaDir, {
          buffer: Buffer.from(await file.arrayBuffer()),
          originalName: file.name || null,
        });
        return c.json({ media }, 201);
      },
    )
    .delete("/:id", validate("param", idParam), async (c) => {
      await deleteMedia(db, config.mediaDir, c.req.valid("param").id);
      return c.json({ ok: true });
    });
}

const fileParam = z.object({
  id: z.uuid(),
  file: z.enum(["large.webp", "large.jpg", "thumb.webp", MEDIA_JPEG_FILE, MEDIA_OG_FILE]),
});

const musicParam = z.object({ file: z.string().regex(MUSIC_FILE_RE) });

/** Menyajikan gambar dan musik latar tanpa login. Id acak dan tidak pernah berubah isinya, jadi boleh di-cache lama. */
export function mediaPublicRoutes({ db, config }: AppDeps) {
  const music = new Hono<AppEnv>().get("/:file", validate("param", musicParam), async (c) =>
    sendAudio(
      c,
      await musicFile(config.mediaDir, c.req.valid("param").file),
      "public, max-age=31536000, immutable",
    ),
  );
  // "/music" didaftarkan lebih dulu agar tidak dibaca sebagai id gambar.
  const app = new Hono<AppEnv>().route("/music", music);
  return app.get("/:id/:file", validate("param", fileParam), async (c) => {
    const { id, file } = c.req.valid("param");
    // Hanya gambar yang masih ada di database: folder sisa gambar yang sudah dihapus tidak tersaji.
    if (!(await mediaExists(db, id)))
      throw new AppError(404, "NOT_FOUND", "Gambar tidak ditemukan");
    const jpeg = file === MEDIA_JPEG_FILE || file === MEDIA_OG_FILE || file === "large.jpg";
    const data =
      file === MEDIA_JPEG_FILE
        ? await readJpeg(config.mediaDir, id)
        : file === MEDIA_OG_FILE
          ? await readOgImage(config.mediaDir, id)
          : await readMediaFile(config.mediaDir, id, file);
    if (!data) throw new AppError(404, "NOT_FOUND", "Gambar tidak ditemukan");
    return c.body(new Uint8Array(data), 200, {
      "content-type": jpeg ? "image/jpeg" : "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    });
  });
}
