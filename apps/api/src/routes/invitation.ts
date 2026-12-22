import {
  coupleProfileInputSchema,
  coupleRoleSchema,
  coverInputSchema,
  extrasInputSchema,
  faqInputSchema,
  faqOrderSchema,
  galleryCaptionSchema,
  galleryInputSchema,
  galleryOrderSchema,
  giftInputSchema,
  giftOrderSchema,
  invitationTextsInputSchema,
  liveInputSchema,
  MUSIC_MAX_BYTES,
  MUSIC_MAX_MB,
  sectionsInputSchema,
  storyInputSchema,
  storyOrderSchema,
  wishInputSchema,
  wishOrderSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import type { AppDeps, AppEnv } from "../http/env.js";
import { AppError } from "../http/errors.js";
import { validate } from "../http/validate.js";
import {
  createFaq,
  createGalleryItem,
  createGift,
  createStoryItem,
  createWish,
  deleteFaq,
  deleteGalleryItem,
  deleteGift,
  deleteStoryItem,
  deleteWish,
  getCouple,
  listFaqs,
  listGallery,
  listGifts,
  listStory,
  reorderFaqs,
  reorderGallery,
  reorderGifts,
  reorderStory,
  reorderWishes,
  saveCoupleProfile,
  updateFaq,
  updateGalleryCaption,
  updateGift,
  updateStoryItem,
  updateWish,
} from "../services/invitation.js";
import {
  getLayout,
  saveCover,
  saveExtras,
  saveLive,
  saveSections,
  saveTexts,
} from "../services/layout.js";
import { removeMusic, saveMusic } from "../services/music.js";
import { withUndo } from "../services/undo.js";
import {
  adminWish,
  listAdminWishes,
  markClaimReceived,
  removeClaim,
} from "../services/wish-claims.js";

const idParam = z.object({ id: z.uuid() });
const roleParam = z.object({ role: coupleRoleSchema });

/** Isi undangan yang diedit admin: profil mempelai dan cerita. */
export function invitationAdminRoutes({ db, config }: AppDeps) {
  return (
    new Hono<AppEnv>()
      .get("/couple", async (c) => c.json({ couple: await getCouple(db) }))
      .put(
        "/couple/:role",
        validate("param", roleParam),
        validate("json", coupleProfileInputSchema),
        async (c) => {
          const profile = await saveCoupleProfile(
            db,
            config.mediaDir,
            c.req.valid("param").role,
            c.req.valid("json"),
          );
          return c.json({ profile });
        },
      )
      .get("/story", async (c) => c.json({ items: await listStory(db) }))
      .post("/story", validate("json", storyInputSchema), async (c) => {
        return c.json({ item: await createStoryItem(db, c.req.valid("json")) }, 201);
      })
      // Harus sebelum "/story/:id" agar "order" tidak dibaca sebagai id.
      .put("/story/order", validate("json", storyOrderSchema), async (c) => {
        return c.json({ items: await reorderStory(db, c.req.valid("json").ids) });
      })
      .put(
        "/story/:id",
        validate("param", idParam),
        validate("json", storyInputSchema),
        async (c) => {
          const item = await updateStoryItem(
            db,
            config.mediaDir,
            c.req.valid("param").id,
            c.req.valid("json"),
          );
          return c.json({ item });
        },
      )
      .delete("/story/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "story_items", id, (tx) =>
          deleteStoryItem(tx, config.mediaDir, id),
        );
        return c.json({ ok: true, undoId });
      })
      .get("/gallery", async (c) => c.json({ items: await listGallery(db) }))
      .post("/gallery", validate("json", galleryInputSchema), async (c) => {
        return c.json({ item: await createGalleryItem(db, c.req.valid("json")) }, 201);
      })
      // Harus sebelum "/gallery/:id" agar "order" tidak dibaca sebagai id.
      .put("/gallery/order", validate("json", galleryOrderSchema), async (c) => {
        return c.json({ items: await reorderGallery(db, c.req.valid("json").ids) });
      })
      .put(
        "/gallery/:id",
        validate("param", idParam),
        validate("json", galleryCaptionSchema),
        async (c) => {
          const item = await updateGalleryCaption(
            db,
            c.req.valid("param").id,
            c.req.valid("json").caption,
          );
          return c.json({ item });
        },
      )
      .delete("/gallery/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "gallery_items", id, (tx) =>
          deleteGalleryItem(tx, config.mediaDir, id),
        );
        return c.json({ ok: true, undoId });
      })
      .get("/gifts", async (c) => c.json({ items: await listGifts(db) }))
      .post("/gifts", validate("json", giftInputSchema), async (c) => {
        return c.json({ item: await createGift(db, c.req.valid("json")) }, 201);
      })
      // Harus sebelum "/gifts/:id" agar "order" tidak dibaca sebagai id.
      .put("/gifts/order", validate("json", giftOrderSchema), async (c) => {
        return c.json({ items: await reorderGifts(db, c.req.valid("json").ids) });
      })
      .put(
        "/gifts/:id",
        validate("param", idParam),
        validate("json", giftInputSchema),
        async (c) => {
          const item = await updateGift(
            db,
            config.mediaDir,
            c.req.valid("param").id,
            c.req.valid("json"),
          );
          return c.json({ item });
        },
      )
      .delete("/gifts/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "gift_accounts", id, (tx) =>
          deleteGift(tx, config.mediaDir, id),
        );
        return c.json({ ok: true, undoId });
      })
      .get("/faqs", async (c) => c.json({ items: await listFaqs(db) }))
      .post("/faqs", validate("json", faqInputSchema), async (c) => {
        return c.json({ item: await createFaq(db, c.req.valid("json")) }, 201);
      })
      // Harus sebelum "/faqs/:id" agar "order" tidak dibaca sebagai id.
      .put("/faqs/order", validate("json", faqOrderSchema), async (c) => {
        return c.json({ items: await reorderFaqs(db, c.req.valid("json").ids) });
      })
      .put("/faqs/:id", validate("param", idParam), validate("json", faqInputSchema), async (c) => {
        return c.json({ item: await updateFaq(db, c.req.valid("param").id, c.req.valid("json")) });
      })
      .delete("/faqs/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "faq_items", id, (tx) =>
          deleteFaq(tx, id),
        );
        return c.json({ ok: true, undoId });
      })
      .get("/wishes", async (c) => c.json({ items: await listAdminWishes(db) }))
      .post("/wishes", validate("json", wishInputSchema), async (c) => {
        const created = await createWish(db, c.req.valid("json"));
        return c.json({ item: await adminWish(db, created.id) }, 201);
      })
      // Harus sebelum "/wishes/:id" agar "order" tidak dibaca sebagai id.
      .put("/wishes/order", validate("json", wishOrderSchema), async (c) => {
        await reorderWishes(db, c.req.valid("json").ids);
        return c.json({ items: await listAdminWishes(db) });
      })
      .put(
        "/wishes/:id",
        validate("param", idParam),
        validate("json", wishInputSchema),
        async (c) => {
          const { id } = c.req.valid("param");
          await updateWish(db, config.mediaDir, id, c.req.valid("json"));
          return c.json({ item: await adminWish(db, id) });
        },
      )
      .post(
        "/wishes/:id/claims/:guestId/received",
        validate("param", z.object({ id: z.uuid(), guestId: z.uuid() })),
        async (c) => {
          const { id, guestId } = c.req.valid("param");
          await markClaimReceived(db, c.get("admin").id, id, guestId);
          return c.json({ item: await adminWish(db, id) });
        },
      )
      .delete(
        "/wishes/:id/claims/:guestId",
        validate("param", z.object({ id: z.uuid(), guestId: z.uuid() })),
        async (c) => {
          const { id, guestId } = c.req.valid("param");
          await removeClaim(db, id, guestId);
          return c.json({ item: await adminWish(db, id) });
        },
      )
      .delete("/wishes/:id", validate("param", idParam), async (c) => {
        const { id } = c.req.valid("param");
        const { undoId } = await withUndo({ db, config }, "wishlist_items", id, (tx) =>
          deleteWish(tx, config.mediaDir, id),
        );
        return c.json({ ok: true, undoId });
      })
      .get("/layout", async (c) => c.json(await getLayout(db)))
      .put("/cover", validate("json", coverInputSchema), async (c) => {
        return c.json({ cover: await saveCover(db, config.mediaDir, c.req.valid("json")) });
      })
      .put("/live", validate("json", liveInputSchema), async (c) => {
        return c.json({ live: await saveLive(db, c.req.valid("json")) });
      })
      .put(
        "/music",
        bodyLimit({
          maxSize: MUSIC_MAX_BYTES + 512 * 1024,
          onError: (c) =>
            c.json(
              {
                error: {
                  code: "VALIDATION_ERROR",
                  message: `Ukuran musik maksimal ${MUSIC_MAX_MB} MB`,
                },
              },
              413,
            ),
        }),
        async (c) => {
          const body = await c.req.parseBody().catch(() => null);
          const file = body?.file;
          if (!(file instanceof File) || file.size === 0) {
            throw new AppError(400, "VALIDATION_ERROR", "Pilih berkas musik dulu");
          }
          const music = await saveMusic(db, config.mediaDir, {
            data: Buffer.from(await file.arrayBuffer()),
            name: file.name,
          });
          return c.json({ music });
        },
      )
      .delete("/music", async (c) => {
        const { undoId } = await withUndo({ db, config }, "invitation_cover", 1, (tx) =>
          removeMusic(tx),
        );
        return c.json({ ok: true, undoId });
      })
      .put("/extras", validate("json", extrasInputSchema), async (c) => {
        return c.json({ extras: await saveExtras(db, config.mediaDir, c.req.valid("json")) });
      })
      .put("/texts", validate("json", invitationTextsInputSchema), async (c) => {
        return c.json({ texts: await saveTexts(db, c.req.valid("json")) });
      })
      .put("/sections", validate("json", sectionsInputSchema), async (c) => {
        return c.json({ sections: await saveSections(db, c.req.valid("json").items) });
      })
  );
}
