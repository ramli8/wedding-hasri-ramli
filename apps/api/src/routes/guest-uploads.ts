import { guestUploadQuerySchema } from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import { deleteUpload, listUploads, uploadsZip } from "../services/guest-uploads.js";
import { todayWib } from "../services/received-gifts.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });
const partQuery = z.object({ part: z.coerce.number().int().min(1).default(1) });

/** Foto kiriman tamu (admin): /api/v1/admin/guest-uploads. */
export function guestUploadAdminRoutes({ db, config }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/", validate("query", guestUploadQuerySchema), async (c) =>
      c.json(await listUploads(db, c.req.valid("query"))),
    )
    .get("/export.zip", validate("query", partQuery), async (c) => {
      const { part } = c.req.valid("query");
      const suffix = part > 1 ? `-${part}` : "";
      c.header("content-type", "application/zip");
      c.header(
        "content-disposition",
        `attachment; filename="foto-tamu-${todayWib()}${suffix}.zip"`,
      );
      c.header("cache-control", "no-store");
      return c.body(await uploadsZip(db, config.mediaDir, part));
    })
    .delete("/:id", validate("param", idParam), async (c) => {
      const { id } = c.req.valid("param");
      const { undoId } = await withUndo({ db, config }, "guest_uploads", id, (tx) =>
        deleteUpload(tx, config.mediaDir, id),
      );
      return c.json({ ok: true, undoId });
    });
}
