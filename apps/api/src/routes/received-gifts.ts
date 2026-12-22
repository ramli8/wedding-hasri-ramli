import {
  receivedGiftInputSchema,
  receivedGiftListQuerySchema,
  receivedGiftThankedSchema,
  type ThanksTemplateResponse,
  thanksTemplateInputSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import {
  createReceivedGift,
  deleteReceivedGift,
  exportReceivedGiftsCsv,
  exportReceivedGiftsXlsx,
  getThanksTemplate,
  listReceivedGifts,
  saveThanksTemplate,
  setThanked,
  updateReceivedGift,
} from "../services/received-gifts.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });

/** Catatan amplop, transfer, dan barang yang diterima (admin). */
export function receivedGiftRoutes({ db, config }: AppDeps) {
  return (
    new Hono<AppEnv>()
      .get("/", validate("query", receivedGiftListQuerySchema), async (c) => {
        return c.json(await listReceivedGifts(db, c.req.valid("query")));
      })
      // Rute statis harus didaftarkan sebelum "/:id".
      .get("/export.csv", validate("query", receivedGiftListQuerySchema), async (c) => {
        c.header("content-type", "text/csv; charset=utf-8");
        c.header("content-disposition", 'attachment; filename="hadiah-masuk.csv"');
        c.header("cache-control", "no-store");
        return c.body(await exportReceivedGiftsCsv(db, c.req.valid("query")));
      })
      .get("/export.xlsx", validate("query", receivedGiftListQuerySchema), async (c) => {
        const today = new Date().toISOString().slice(0, 10);
        c.header(
          "content-type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        c.header("content-disposition", `attachment; filename="hadiah-masuk-${today}.xlsx"`);
        c.header("cache-control", "no-store");
        return c.body(
          new Uint8Array(await exportReceivedGiftsXlsx(db, c.req.valid("query"))).buffer,
        );
      })
      .get("/thanks-template", async (c) =>
        c.json({ body: await getThanksTemplate(db) } satisfies ThanksTemplateResponse),
      )
      .put("/thanks-template", validate("json", thanksTemplateInputSchema), async (c) => {
        const body = await saveThanksTemplate(db, c.req.valid("json").body);
        return c.json({ body } satisfies ThanksTemplateResponse);
      })
      .post("/", validate("json", receivedGiftInputSchema), async (c) => {
        const gift = await createReceivedGift(db, c.get("admin").id, c.req.valid("json"));
        return c.json({ gift }, 201);
      })
      .put(
        "/:id",
        validate("param", idParam),
        validate("json", receivedGiftInputSchema),
        async (c) => {
          const gift = await updateReceivedGift(db, c.req.valid("param").id, c.req.valid("json"));
          return c.json({ gift });
        },
      )
      .post(
        "/:id/thanked",
        validate("param", idParam),
        validate("json", receivedGiftThankedSchema),
        async (c) => {
          const gift = await setThanked(db, c.req.valid("param").id, c.req.valid("json").thanked);
          return c.json({ gift });
        },
      )
      .delete("/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "received_gifts", id, (tx) =>
          deleteReceivedGift(tx, id),
        );
        return c.json({ ok: true, undoId });
      })
  );
}
