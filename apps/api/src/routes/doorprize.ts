import { doorprizeInputSchema } from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import {
  createDoorprize,
  deleteDoorprize,
  deleteDoorprizeWinner,
  drawDoorprize,
  listDoorprize,
  redrawDoorprize,
  updateDoorprize,
} from "../services/doorprize.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });

/** Doorprize (admin): /api/v1/admin/doorprize. */
export function doorprizeRoutes({ db, config }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/", async (c) => c.json(await listDoorprize(db)))
    .post("/prizes", validate("json", doorprizeInputSchema), async (c) =>
      c.json({ prize: await createDoorprize(db, c.req.valid("json")) }, 201),
    )
    .put(
      "/prizes/:id",
      validate("param", idParam),
      validate("json", doorprizeInputSchema),
      async (c) =>
        c.json({ prize: await updateDoorprize(db, c.req.valid("param").id, c.req.valid("json")) }),
    )
    .delete("/prizes/:id", validate("param", idParam), async (c) => {
      const { id } = c.req.valid("param");
      const { undoId } = await withUndo({ db, config }, "doorprize_prizes", id, (tx) =>
        deleteDoorprize(tx, id),
      );
      return c.json({ ok: true, undoId });
    })
    .post("/prizes/:id/draw", validate("param", idParam), async (c) =>
      c.json(await drawDoorprize(db, c.req.valid("param").id)),
    )
    .post("/winners/:id/redraw", validate("param", idParam), async (c) =>
      c.json(await redrawDoorprize(db, c.req.valid("param").id)),
    )
    .delete("/winners/:id", validate("param", idParam), async (c) => {
      const { id } = c.req.valid("param");
      const { undoId } = await withUndo({ db, config }, "doorprize_winners", id, (tx) =>
        deleteDoorprizeWinner(tx, id),
      );
      return c.json({ ok: true, undoId });
    });
}
