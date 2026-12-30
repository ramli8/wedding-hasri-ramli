import {
  guestBulkRequestSchema,
  guestDuplicatesQuerySchema,
  guestInputSchema,
  guestListQuerySchema,
  importCommitRequestSchema,
  importRequestSchema,
  markSentRequestSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import {
  commitImport,
  exportGuestsCsv,
  exportGuestsXlsx,
  importTemplateCsv,
  importTemplateXlsx,
  previewImport,
} from "../services/guest-import.js";
import { countSentToday } from "../services/guest-messages.js";
import {
  bulkUpdateGuests,
  createGuest,
  deleteGuest,
  findDuplicateContacts,
  getGuest,
  listGuests,
  markSent,
  restoreGuest,
  updateGuest,
} from "../services/guests.js";
import { todayWib } from "../services/received-gifts.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });

const csvHeaders = (filename: string) => ({
  "content-type": "text/csv; charset=utf-8",
  "content-disposition": `attachment; filename="${filename}"`,
  // Berisi kode dan kontak tamu: jangan pernah disimpan cache bersama (CDN).
  "cache-control": "no-store",
});

export function guestRoutes({ db, config }: AppDeps) {
  return (
    new Hono<AppEnv>()
      .get("/", validate("query", guestListQuerySchema), async (c) => {
        return c.json(await listGuests(db, c.req.valid("query")));
      })
      .post("/", validate("json", guestInputSchema), async (c) => {
        return c.json({ guest: await createGuest(db, c.req.valid("json")) }, 201);
      })

      // Rute statis harus didaftarkan sebelum "/:id".
      .get("/export.csv", async (c) =>
        c.body(await exportGuestsCsv(db), 200, csvHeaders("tamu.csv")),
      )
      .get("/template.csv", async (c) =>
        c.body(await importTemplateCsv(), 200, csvHeaders("template-tamu.csv")),
      )
      .get("/export.xlsx", async (c) => {
        const today = todayWib();
        c.header(
          "content-type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        c.header("content-disposition", `attachment; filename="tamu-${today}.xlsx"`);
        c.header("cache-control", "no-store");
        return c.body(new Uint8Array(await exportGuestsXlsx(db)).buffer);
      })
      .get("/template.xlsx", async (c) => {
        c.header(
          "content-type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        c.header("content-disposition", 'attachment; filename="template-tamu.xlsx"');
        c.header("cache-control", "no-store");
        return c.body(new Uint8Array(await importTemplateXlsx(db)).buffer);
      })
      .get("/duplicates", validate("query", guestDuplicatesQuerySchema), async (c) => {
        return c.json(await findDuplicateContacts(db, c.req.valid("query")));
      })
      .get("/sent-today", async (c) =>
        c.json({ count: await countSentToday(db, c.get("admin").id) }),
      )
      .post("/bulk", validate("json", guestBulkRequestSchema), async (c) => {
        return c.json(await bulkUpdateGuests(db, c.req.valid("json")));
      })
      .post("/import/preview", validate("json", importRequestSchema), async (c) => {
        return c.json(await previewImport(db, c.req.valid("json").csv));
      })
      .post("/import/commit", validate("json", importCommitRequestSchema), async (c) => {
        const { csv, skipDuplicates } = c.req.valid("json");
        return c.json(await commitImport(db, csv, skipDuplicates));
      })

      .get("/:id", validate("param", idParam), async (c) => {
        return c.json({ guest: await getGuest(db, c.req.valid("param").id) });
      })
      .put("/:id", validate("param", idParam), validate("json", guestInputSchema), async (c) => {
        const guest = await updateGuest(db, c.req.valid("param").id, c.req.valid("json"));
        return c.json({ guest });
      })
      .delete("/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "guests", id, (tx) =>
          deleteGuest(tx, id),
        );
        return c.json({ ok: true, undoId });
      })
      .post("/:id/restore", validate("param", idParam), async (c) => {
        return c.json({ guest: await restoreGuest(db, c.req.valid("param").id) });
      })
      .post(
        "/:id/sent",
        validate("param", idParam),
        validate("json", markSentRequestSchema),
        async (c) => {
          const guest = await markSent(
            db,
            c.get("admin").id,
            c.req.valid("param").id,
            c.req.valid("json"),
          );
          return c.json({ guest });
        },
      )
  );
}
