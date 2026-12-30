import {
  adminSetPaxRequestSchema,
  createDeviceRequestSchema,
  dashboardQuerySchema,
  logQuerySchema,
  pairingCardsRequestSchema,
  resolveRequestSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import {
  adminSetPax,
  adminUndo,
  buildDashboard,
  exportAttendanceXlsx,
  listLog,
  resolveReview,
  reviewQueue,
} from "../services/checkin-admin.js";
import {
  createDevice,
  deleteDevice,
  listDevices,
  pairingCards,
  renewPairingCode,
  revokeDevice,
} from "../services/devices.js";
import { todayWib } from "../services/received-gifts.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });

export function deviceAdminRoutes({ db, config }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/", async (c) => c.json({ items: await listDevices(db) }))
    .post("/", validate("json", createDeviceRequestSchema), async (c) => {
      const { name, kind } = c.req.valid("json");
      return c.json(await createDevice(db, name, kind), 201);
    })
    .post("/cards", validate("json", pairingCardsRequestSchema), async (c) =>
      c.json({ items: await pairingCards(db, c.req.valid("json").ids) }),
    )
    .post("/:id/pairing-code", validate("param", idParam), async (c) => {
      return c.json(await renewPairingCode(db, c.req.valid("param").id));
    })
    .post("/:id/revoke", validate("param", idParam), async (c) => {
      return c.json({ device: await revokeDevice(db, c.req.valid("param").id) });
    })
    .delete("/:id", validate("param", idParam), async (c) => {
      const { id } = c.req.valid("param");
      const { undoId } = await withUndo({ db, config }, "devices", id, (tx) =>
        deleteDevice(tx, id),
      );
      return c.json({ ok: true, undoId });
    });
}

export function checkinAdminRoutes({ db }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/dashboard", validate("query", dashboardQuerySchema), async (c) => {
      const { eventId, q } = c.req.valid("query");
      return c.json(await buildDashboard(db, eventId, q));
    })
    .get("/export.xlsx", validate("query", dashboardQuerySchema), async (c) => {
      c.header("content-type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      c.header("content-disposition", `attachment; filename="kehadiran-${todayWib()}.xlsx"`);
      c.header("cache-control", "no-store");
      const file = await exportAttendanceXlsx(db, c.req.valid("query").eventId);
      return c.body(new Uint8Array(file).buffer);
    })
    .get("/review", validate("query", dashboardQuerySchema), async (c) => {
      return c.json({ items: await reviewQueue(db, c.req.valid("query").eventId) });
    })
    .post("/resolve", validate("json", resolveRequestSchema), async (c) => {
      await resolveReview(db, c.get("admin").id, c.req.valid("json"));
      return c.json({ ok: true });
    })
    .get("/log", validate("query", logQuerySchema), async (c) => {
      return c.json(await listLog(db, c.req.valid("query")));
    })
    .post("/:id/undo", validate("param", idParam), async (c) => {
      await adminUndo(db, c.get("admin").id, c.req.valid("param").id);
      return c.json({ ok: true });
    })
    .post(
      "/:id/pax",
      validate("param", idParam),
      validate("json", adminSetPaxRequestSchema),
      async (c) => {
        await adminSetPax(db, c.get("admin").id, c.req.valid("param").id, c.req.valid("json").pax);
        return c.json({ ok: true });
      },
    );
}
