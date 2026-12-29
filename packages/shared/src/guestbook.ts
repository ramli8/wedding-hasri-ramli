import { z } from "zod";
import { guestCodeSchema } from "./rsvp.js";

export const GUESTBOOK_MAX_MESSAGE = 500;
export const GUESTBOOK_MAX_NAME = 80;

export const guestbookEntrySchema = z.object({
  id: z.uuid(),
  /** Terisi bila ucapan ini balasan tamu atas ucapan lain. */
  parentId: z.uuid().nullable(),
  name: z.string(),
  message: z.string(),
  reply: z.string().nullable(),
  repliedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type GuestbookEntry = z.infer<typeof guestbookEntrySchema>;

export const guestbookListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

/** Ucapan utama beserta balasan tamu lain (terlama dulu). */
export const guestbookThreadSchema = guestbookEntrySchema.extend({
  replies: z.array(guestbookEntrySchema),
});
export type GuestbookThread = z.infer<typeof guestbookThreadSchema>;

/** Halaman ucapan utama; `total` menghitung ucapan utama saja. */
export const guestbookListResponseSchema = z.object({
  items: z.array(guestbookThreadSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});
export type GuestbookListResponse = z.infer<typeof guestbookListResponseSchema>;

export const guestbookPostRequestSchema = z
  .object({
    /** Kode tamu. Kosong: pengunjung umum di halaman `/` (tanpa undangan), wajib mengisi nama. */
    code: guestCodeSchema.nullish().transform((value) => value || null),
    /** Kosong: memakai nama undangan tamu. */
    name: z
      .string()
      .trim()
      .max(GUESTBOOK_MAX_NAME, `Nama maksimal ${GUESTBOOK_MAX_NAME} karakter`)
      .nullish()
      .transform((value) => value || null),
    message: z
      .string()
      .trim()
      .min(1, "Ucapan tidak boleh kosong")
      .max(GUESTBOOK_MAX_MESSAGE, `Ucapan maksimal ${GUESTBOOK_MAX_MESSAGE} karakter`),
    /** Diisi untuk membalas ucapan lain. */
    parentId: z.uuid().nullish(),
  })
  .refine((v) => v.code || v.name, { message: "Nama wajib diisi", path: ["name"] });
export type GuestbookPostRequest = z.input<typeof guestbookPostRequestSchema>;

export const guestbookPostResponseSchema = z.object({ entry: guestbookEntrySchema });

// --- Admin ----------------------------------------------------------------------------------------

export const adminGuestbookEntrySchema = guestbookEntrySchema.extend({
  isHidden: z.boolean(),
  guestId: z.uuid().nullable(),
  /** Nama pengirim ucapan yang dibalas, bila ini balasan. */
  parentName: z.string().nullable(),
});
export type AdminGuestbookEntry = z.infer<typeof adminGuestbookEntrySchema>;

export const adminGuestbookQuerySchema = guestbookListQuerySchema.extend({
  /** true: hanya yang disembunyikan; false: hanya yang tampil; kosong: semua. */
  hidden: z.stringbool().optional(),
  /** Dicari di nama dan isi ucapan. */
  q: z.string().trim().max(100).optional(),
});
export type AdminGuestbookQuery = z.input<typeof adminGuestbookQuerySchema>;

export const adminGuestbookListResponseSchema = z.object({
  items: z.array(adminGuestbookEntrySchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const guestbookReplyRequestSchema = z.object({
  /** Kosong menghapus balasan. */
  reply: z
    .string()
    .trim()
    .max(GUESTBOOK_MAX_MESSAGE, `Balasan maksimal ${GUESTBOOK_MAX_MESSAGE} karakter`)
    .nullish()
    .transform((value) => value || null),
});

export const guestbookHideRequestSchema = z.object({ hidden: z.boolean() });

export const adminGuestbookResponseSchema = z.object({ entry: adminGuestbookEntrySchema });
