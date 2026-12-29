import {
  adminGuestbookQuerySchema,
  adminRsvpRequestSchema,
  guestbookHideRequestSchema,
  guestbookReplyRequestSchema,
  markRemindedRequestSchema,
  portionConfigSchema,
  rsvpListQuerySchema,
  rsvpParamSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { validate } from "../http/validate.js";
import {
  clearRsvp,
  deleteGuestbook,
  hideGuestbook,
  listGuestbookAdmin,
  listRsvps,
  markReminded,
  recordRsvp,
  replyGuestbook,
  savePortionConfig,
} from "../services/engage.js";
import { withUndo } from "../services/undo.js";

const idParam = z.object({ id: z.uuid() });

export function rsvpAdminRoutes({ db, config }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/", validate("query", rsvpListQuerySchema), async (c) => {
      return c.json(await listRsvps(db, c.req.valid("query").eventId));
    })
    .put("/", validate("json", adminRsvpRequestSchema), async (c) => {
      return c.json({ rsvp: await recordRsvp(db, c.req.valid("json")) });
    })
    .put("/portions", validate("json", portionConfigSchema), async (c) => {
      return c.json({ portions: await savePortionConfig(db, c.req.valid("json")) });
    })
    .delete("/:id/:eventId", validate("param", rsvpParamSchema), async (c) => {
      const { id, eventId } = c.req.valid("param");
      const { undoId } = await withUndo(
        { db, config },
        "rsvps",
        { guest_id: id, event_id: eventId },
        (tx) => clearRsvp(tx, id, eventId),
      );
      return c.json({ ok: true, undoId });
    })
    .post(
      "/:id/reminded",
      validate("param", idParam),
      validate("json", markRemindedRequestSchema),
      async (c) => {
        const { eventId, reminded } = c.req.valid("json");
        await markReminded(db, c.get("admin").id, c.req.valid("param").id, eventId, reminded);
        return c.json({ ok: true });
      },
    );
}

export function guestbookAdminRoutes({ db, config }: AppDeps) {
  return new Hono<AppEnv>()
    .get("/", validate("query", adminGuestbookQuerySchema), async (c) => {
      return c.json(await listGuestbookAdmin(db, c.req.valid("query")));
    })
    .post(
      "/:id/reply",
      validate("param", idParam),
      validate("json", guestbookReplyRequestSchema),
      async (c) => {
        const entry = await replyGuestbook(db, c.req.valid("param").id, c.req.valid("json").reply);
        return c.json({ entry });
      },
    )
    .post(
      "/:id/hide",
      validate("param", idParam),
      validate("json", guestbookHideRequestSchema),
      async (c) => {
        const entry = await hideGuestbook(db, c.req.valid("param").id, c.req.valid("json").hidden);
        return c.json({ entry });
      },
    )
    .delete("/:id", validate("param", idParam), async (c) => {
      const { id } = c.req.valid("param");
      const { undoId } = await withUndo({ db, config }, "guestbook", id, (tx) =>
        deleteGuestbook(tx, id),
      );
      return c.json({ ok: true, undoId });
    });
}
