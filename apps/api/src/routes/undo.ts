import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import { undoDelete } from "../services/undo.js";

/** Mengurungkan penghapusan terakhir: /api/v1/admin/undo/:id (id dari jawaban rute hapus). */
export function undoRoutes({ db }: AppDeps) {
  return new Hono<AppEnv>().post(
    "/:id",
    validate("param", z.object({ id: z.uuid() })),
    async (c) => {
      await undoDelete(db, c.req.valid("param").id);
      return c.json({ ok: true });
    },
  );
}
