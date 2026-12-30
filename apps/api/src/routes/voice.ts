import { Hono } from "hono";
import { z } from "zod";
import { sendAudio } from "../http/audio.js";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import { todayWib } from "../services/received-gifts.js";
import { withUndo } from "../services/undo.js";
import { deleteVoice, listVoice, setVoiceHidden, voiceFile, voiceZip } from "../services/voice.js";

const idParam = z.object({ id: z.uuid() });

/** Pesan suara (admin): /api/v1/admin/voice. Diputar langsung dari berkasnya, mendukung Range. */
export function voiceAdminRoutes({ db, config }: AppDeps) {
  return (
    new Hono<AppEnv>()
      .get("/", async (c) => c.json({ items: await listVoice(db) }))
      // Rute statis harus didaftarkan sebelum "/:id".
      .get("/export.zip", async (c) => {
        const today = todayWib();
        c.header("content-type", "application/zip");
        c.header("content-disposition", `attachment; filename="pesan-suara-${today}.zip"`);
        c.header("cache-control", "no-store");
        return c.body(await voiceZip(db, config.mediaDir));
      })
      .get("/:id/audio", validate("param", idParam), async (c) => {
        const file = await voiceFile(db, config.mediaDir, c.req.valid("param").id);
        return sendAudio(c, file, "private, max-age=3600");
      })
      .post(
        "/:id/hide",
        validate("param", idParam),
        validate("json", z.object({ hidden: z.boolean() })),
        async (c) =>
          c.json({
            item: await setVoiceHidden(db, c.req.valid("param").id, c.req.valid("json").hidden),
          }),
      )
      .delete("/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "voice_messages", id, (tx) =>
          deleteVoice(tx, id),
        );
        return c.json({ ok: true, undoId });
      })
  );
}
