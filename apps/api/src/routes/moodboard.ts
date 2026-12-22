import {
  MOODBOARD_KINDS,
  moodboardColorInputSchema,
  moodboardConceptInputSchema,
  moodboardPhotoInputSchema,
  moodboardPhotoUrlInputSchema,
  moodboardReorderSchema,
  moodboardSectionInputSchema,
  moodboardTokenSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import { FailureLimiter } from "../auth/rate-limit.js";
import type { AppDeps, AppEnv } from "../http/env.js";
import { AppError } from "../http/errors.js";
import { clientIp } from "../http/middleware.js";
import { validate } from "../http/validate.js";
import { discardMedia, saveMedia } from "../services/media.js";
import {
  addMoodboardPhoto,
  createMoodboardColor,
  createMoodboardSection,
  deleteMoodboardColor,
  deleteMoodboardPhoto,
  deleteMoodboardSection,
  getMoodboard,
  getMoodboardAdmin,
  moodboardTokenMatches,
  reorderMoodboardPhotos,
  reorderMoodboardSections,
  resetMoodboardToken,
  updateMoodboardColor,
  updateMoodboardConcept,
  updateMoodboardSection,
} from "../services/moodboard.js";
import { fetchPinImage } from "../services/pin-fetch.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });
const kindParam = z.object({ kind: z.enum(MOODBOARD_KINDS) });

/** Moodboard (admin): /api/v1/admin/moodboard. */
export function moodboardAdminRoutes({ db, config }: AppDeps) {
  const ok = { ok: true } as const;
  return (
    new Hono<AppEnv>()
      .get("/", async (c) => c.json(await getMoodboardAdmin(db)))
      .post("/token", async (c) => c.json({ token: await resetMoodboardToken(db) }))
      .put("/concept", validate("json", moodboardConceptInputSchema), async (c) => {
        await updateMoodboardConcept(db, config.mediaDir, c.req.valid("json"));
        return c.json(ok);
      })
      .post("/colors", validate("json", moodboardColorInputSchema), async (c) =>
        c.json({ color: await createMoodboardColor(db, c.req.valid("json")) }, 201),
      )
      .put(
        "/colors/:id",
        validate("param", idParam),
        validate("json", moodboardColorInputSchema),
        async (c) =>
          c.json({
            color: await updateMoodboardColor(db, c.req.valid("param").id, c.req.valid("json")),
          }),
      )
      .delete("/colors/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "moodboard_colors", id, (tx) =>
          deleteMoodboardColor(tx, id),
        );
        return c.json({ ok: true, undoId });
      })
      .post("/sections", validate("json", moodboardSectionInputSchema), async (c) =>
        c.json({ id: await createMoodboardSection(db, c.req.valid("json")) }, 201),
      )
      .put(
        "/sections/order/:kind",
        validate("param", kindParam),
        validate("json", moodboardReorderSchema),
        async (c) => {
          await reorderMoodboardSections(db, c.req.valid("param").kind, c.req.valid("json").ids);
          return c.json(ok);
        },
      )
      .put(
        "/sections/:id",
        validate("param", idParam),
        validate("json", moodboardSectionInputSchema),
        async (c) => {
          await updateMoodboardSection(db, c.req.valid("param").id, c.req.valid("json"));
          return c.json(ok);
        },
      )
      .delete("/sections/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "moodboard_sections", id, (tx) =>
          deleteMoodboardSection(tx, config.mediaDir, id),
        );
        return c.json({ ok: true, undoId });
      })
      .post(
        "/sections/:id/photos",
        validate("param", idParam),
        validate("json", moodboardPhotoInputSchema),
        async (c) =>
          c.json(
            {
              id: await addMoodboardPhoto(db, c.req.valid("param").id, c.req.valid("json").mediaId),
            },
            201,
          ),
      )
      // Tempel tautan Pinterest: server mengunduh gambarnya lalu memasangnya di bagian ini.
      .post(
        "/sections/:id/photos/from-url",
        validate("param", idParam),
        validate("json", moodboardPhotoUrlInputSchema),
        async (c) => {
          const { buffer, name } = await fetchPinImage(c.req.valid("json").url);
          const media = await saveMedia(db, config.mediaDir, { buffer, originalName: name });
          try {
            const id = await addMoodboardPhoto(db, c.req.valid("param").id, media.id);
            return c.json({ id }, 201);
          } catch (err) {
            await discardMedia(db, config.mediaDir, media.id);
            throw err;
          }
        },
      )
      .put(
        "/sections/:id/photos/order",
        validate("param", idParam),
        validate("json", moodboardReorderSchema),
        async (c) => {
          await reorderMoodboardPhotos(db, c.req.valid("param").id, c.req.valid("json").ids);
          return c.json(ok);
        },
      )
      .delete("/photos/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "moodboard_photos", id, (tx) =>
          deleteMoodboardPhoto(tx, config.mediaDir, id),
        );
        return c.json({ ok: true, undoId });
      })
  );
}

const WINDOW_MS = 15 * 60 * 1000;

/** Moodboard baca-saja untuk vendor: /api/v1/public/moodboard/:token. */
export function moodboardPublicRoutes({ db, config }: AppDeps) {
  const limiter = new FailureLimiter({ max: 30, windowMs: WINDOW_MS });
  return new Hono<AppEnv>().get(
    "/:token",
    validate("param", z.object({ token: moodboardTokenSchema })),
    async (c) => {
      const ip = clientIp(c, config.trustProxy);
      if (limiter.isBlocked(ip)) {
        throw new AppError(429, "RATE_LIMITED", "Terlalu banyak percobaan. Coba lagi nanti.");
      }
      if (!(await moodboardTokenMatches(db, c.req.valid("param").token))) {
        limiter.recordFailure(ip);
        throw new AppError(404, "NOT_FOUND", "Tautan moodboard tidak dikenal atau sudah diganti");
      }
      c.header("cache-control", "no-store");
      return c.json(await getMoodboard(db));
    },
  );
}
