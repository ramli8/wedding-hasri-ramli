import {
  guestbookListQuerySchema,
  guestbookListResponseSchema,
  guestbookPostRequestSchema,
  guestCodeSchema,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
  openedRequestSchema,
  rsvpRequestSchema,
  type SiteInfo,
  VOICE_MAX_BYTES,
  voiceUploadMetaSchema,
  wishClaimRequestSchema,
} from "@wedding/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { FailureLimiter, WRONG_GUEST_CODES } from "../auth/rate-limit.js";
import type { AppDeps, AppEnv } from "../http/env.js";
import { AppError } from "../http/errors.js";
import { adminSession, clientIp } from "../http/middleware.js";
import { validate } from "../http/validate.js";
import { getGuestPhoto } from "../services/booth.js";
import { assertCanUpload, myUploads, saveUpload } from "../services/guest-uploads.js";
import { recordOpen } from "../services/invitation-opens.js";
import { createInvitationCache, getGifts, type InvitationCache } from "../services/layout.js";
import {
  findGuestByCode,
  getTicket,
  listGuestbook,
  postGuestbook,
  submitRsvp,
} from "../services/public.js";
import { getSiteName } from "../services/settings.js";
import { saveVoice } from "../services/voice.js";
import { myClaims, setClaim } from "../services/wish-claims.js";

const WINDOW_MS = 15 * 60 * 1000;
const codeParam = z.object({ code: guestCodeSchema });
const photoParam = z.object({ id: z.uuid() });

/**
 * Rute tanpa login untuk tamu. Dua pembatas per IP: tebakan kode yang salah (agar kode tidak bisa
 * dicoba satu per satu) dan jumlah kiriman RSVP/ucapan (agar tidak dipakai spam).
 */
export function publicRoutes(
  { db, config }: AppDeps,
  invitation: InvitationCache = createInvitationCache(db),
) {
  const guessLimiter = new FailureLimiter({ max: WRONG_GUEST_CODES, windowMs: WINDOW_MS });
  const writeLimiter = new FailureLimiter({ max: 20, windowMs: WINDOW_MS });
  /** Ucapan dari pengunjung umum (tanpa kode) hanya bisa dibatasi per IP. */
  const anonLimiter = new FailureLimiter({ max: 10, windowMs: WINDOW_MS });
  const tooMany = () =>
    new AppError(429, "RATE_LIMITED", "Terlalu banyak percobaan. Coba lagi nanti.");

  /** Memastikan kode dikenal; tebakan salah dihitung per IP. Mengembalikan tamunya. */
  async function knownCode(ip: string, code: string) {
    if (guessLimiter.isBlocked(ip)) throw tooMany();
    const guest = await findGuestByCode(db, code);
    if (!guest) {
      guessLimiter.recordFailure(ip);
      throw new AppError(404, "NOT_FOUND", "Tiket tidak ditemukan");
    }
    return guest;
  }

  /**
   * Kiriman dihitung per kode tamu, bukan per IP: operator seluler di Indonesia memakai CGNAT dan
   * tamu di gedung berbagi Wi-Fi yang sama, jadi batas per IP bisa memblokir banyak tamu sekaligus.
   * Menulis selalu butuh kode yang valid, jadi spam tetap terbatas per tamu.
   */
  function countWrite(code: string) {
    if (writeLimiter.isBlocked(code)) throw tooMany();
    writeLimiter.recordFailure(code);
  }

  return (
    new Hono<AppEnv>()
      // Nama situs untuk judul tab halaman tamu dan scanner.
      .get("/site", async (c) => {
        c.header("cache-control", "public, max-age=60");
        return c.json({ name: await getSiteName(db) } satisfies SiteInfo);
      })
      // Isi undangan (mempelai, cerita) tidak memuat data tamu, jadi tidak memerlukan kode.
      .get("/invitation", async (c) => {
        c.header("cache-control", "public, max-age=30");
        c.header("content-type", "application/json");
        return c.body(await invitation.get());
      })
      // Foto photobooth dari QR di cetakan. 404 = belum terunggah (booth offline; halaman tamu
      // menunggu dan memeriksa ulang), 410 = dihapus admin. Tidak ada pembatas tebakan per IP: id
      // foto punya 74 bit acak sehingga tidak bisa ditebak, sedangkan tamu yang menunggu di Wi-Fi
      // gedung atau CGNAT berbagi IP dan akan saling memblokir. Batas umum per IP di
      // app.ts tetap berlaku.
      .get("/foto/:id", validate("param", photoParam), async (c) => {
        const found = await getGuestPhoto(db, c.req.valid("param").id);
        if (found === "pending") throw new AppError(404, "NOT_FOUND", "Foto belum tersedia");
        if (found === "deleted") {
          throw new AppError(410, "NOT_FOUND", "Foto ini sudah dihapus oleh pengantin");
        }
        return c.json(found);
      })
      .get("/ticket/:code", validate("param", codeParam), async (c) => {
        const { code } = c.req.valid("param");
        await knownCode(clientIp(c, config.trustProxy), code);
        c.header("cache-control", "no-store");
        return c.json(await getTicket(db, code));
      })
      // Dikirim halaman undangan saat sampulnya dibuka, jadi bot pratinjau tautan tidak terhitung.
      // Mempelai yang memeriksa tautan tamu selagi masuk sebagai admin juga tidak dihitung.
      .post("/opened", validate("json", openedRequestSchema), async (c) => {
        const guest = await knownCode(clientIp(c, config.trustProxy), c.req.valid("json").code);
        if (!(await adminSession(c, { db, config }))) await recordOpen(db, guest.id);
        return c.json({ ok: true });
      })
      .post("/rsvp", validate("json", rsvpRequestSchema), async (c) => {
        const input = c.req.valid("json");
        await knownCode(clientIp(c, config.trustProxy), input.code);
        countWrite(input.code);
        return c.json({ rsvp: await submitRsvp(db, input) });
      })
      // Rekening, wishlist, dan alamat kirim kado: hanya untuk tamu berkode, tidak untuk `/`.
      .get("/gifts/:code", validate("param", codeParam), async (c) => {
        await knownCode(clientIp(c, config.trustProxy), c.req.valid("param").code);
        c.header("cache-control", "no-store");
        return c.json(await getGifts(db));
      })
      // Hadiah wishlist yang dipilih tamu ini (hanya miliknya sendiri).
      .get("/claims/:code", validate("param", codeParam), async (c) => {
        const guest = await knownCode(clientIp(c, config.trustProxy), c.req.valid("param").code);
        c.header("cache-control", "no-store");
        return c.json({ claims: await myClaims(db, guest.id) });
      })
      .post("/claims", validate("json", wishClaimRequestSchema), async (c) => {
        const input = c.req.valid("json");
        const guest = await knownCode(clientIp(c, config.trustProxy), input.code);
        countWrite(input.code);
        const result = await setClaim(db, guest.id, input.wishId, input.quantity);
        invitation.invalidate(); // jumlah terpilih berubah
        return c.json(result);
      })
      .get("/guestbook", validate("query", guestbookListQuerySchema), async (c) => {
        const { page, pageSize } = c.req.valid("query");
        return c.json(guestbookListResponseSchema.parse(await listGuestbook(db, page, pageSize)));
      })
      .post("/guestbook", validate("json", guestbookPostRequestSchema), async (c) => {
        const input = c.req.valid("json");
        const ip = clientIp(c, config.trustProxy);
        if (input.code) {
          const guest = await knownCode(ip, input.code);
          countWrite(input.code);
          return c.json({ entry: await postGuestbook(db, input, guest) }, 201);
        }
        if (anonLimiter.isBlocked(ip)) throw tooMany();
        anonLimiter.recordFailure(ip);
        return c.json({ entry: await postGuestbook(db, input, null) }, 201);
      })
      // Foto kiriman tamu ini sendiri (hanya miliknya).
      .get("/uploads/:code", validate("param", codeParam), async (c) => {
        const guest = await knownCode(clientIp(c, config.trustProxy), c.req.valid("param").code);
        c.header("cache-control", "no-store");
        return c.json(await myUploads(db, guest.id));
      })
      // Foto dari tamu: isi permintaan = berkas JPEG apa adanya (bukan multipart, supaya foto 25 MB
      // tidak disalin berkali-kali di memori). Kode dan batas kiriman diperiksa sebelum isinya
      // dibaca. Tidak memakai countWrite: sudah dibatasi GUEST_UPLOAD_MAX per tamu.
      .post(
        "/uploads/:code",
        validate("param", codeParam),
        async (c, next) => {
          const guest = await knownCode(clientIp(c, config.trustProxy), c.req.valid("param").code);
          await assertCanUpload(db, config.mediaDir, guest.id);
          c.set("guestId", guest.id);
          await next();
        },
        bodyLimit({
          maxSize: MAX_UPLOAD_BYTES,
          onError: (c) =>
            c.json(
              {
                error: {
                  code: "VALIDATION_ERROR",
                  message: `Ukuran foto maksimal ${MAX_UPLOAD_MB} MB`,
                },
              },
              413,
            ),
        }),
        async (c) => {
          const data = Buffer.from(await c.req.arrayBuffer());
          if (data.length === 0) throw new AppError(400, "VALIDATION_ERROR", "Foto kosong");
          return c.json(await saveUpload(db, config.mediaDir, c.get("guestId"), data), 201);
        },
      )
      // Pesan suara (multipart: code, durationMs, audio). Hanya admin yang bisa mendengarkannya.
      .post(
        "/voice",
        bodyLimit({
          maxSize: VOICE_MAX_BYTES + 64 * 1024,
          onError: (c) =>
            c.json({ error: { code: "VALIDATION_ERROR", message: "Rekaman terlalu besar" } }, 413),
        }),
        async (c) => {
          const body = await c.req.parseBody().catch(() => null);
          const meta = voiceUploadMetaSchema
            .extend({ code: guestCodeSchema })
            .safeParse({ code: body?.code, durationMs: body?.durationMs });
          if (!meta.success) {
            throw new AppError(
              400,
              "VALIDATION_ERROR",
              meta.error.issues[0]?.message ?? "Data rekaman tidak valid",
            );
          }
          const file = body?.audio;
          if (!(file instanceof File) || file.size === 0) {
            throw new AppError(400, "VALIDATION_ERROR", "Rekaman tidak ada");
          }
          if (file.size > VOICE_MAX_BYTES) {
            throw new AppError(400, "VALIDATION_ERROR", "Rekaman terlalu besar");
          }
          const guest = await knownCode(clientIp(c, config.trustProxy), meta.data.code);
          countWrite(meta.data.code);
          const result = await saveVoice(db, config.mediaDir, guest.id, {
            durationMs: meta.data.durationMs,
            data: Buffer.from(await file.arrayBuffer()),
          });
          return c.json(result, 201);
        },
      )
  );
}
