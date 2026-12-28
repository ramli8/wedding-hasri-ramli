import { z } from "zod";

/**
 * Pesan ke tamu, satu per satu lewat WhatsApp atau Instagram:
 * - `tanggal`: kabar tanggal, dikirim jauh hari sebelum undangan;
 * - `undangan`: undangan dengan tautan pribadi;
 * - `pengingat`: menagih jawaban RSVP;
 * - `jelang`: mengingatkan tamu yang akan hadir beberapa hari sebelum acara.
 */
export const GUEST_MESSAGE_KINDS = ["tanggal", "undangan", "pengingat", "jelang"] as const;
export type GuestMessageKind = (typeof GUEST_MESSAGE_KINDS)[number];

/** Pesan yang dikirim dari antrean Kirim beruntun (pengingat RSVP punya dialog sendiri). */
export const QUEUE_KINDS = ["tanggal", "undangan", "jelang"] as const;
export const queueKindSchema = z.enum(QUEUE_KINDS);
export type QueueKind = z.infer<typeof queueKindSchema>;

/**
 * Batas aman pesan WhatsApp per akun admin per hari (WIB). WhatsApp tidak mengumumkan angkanya;
 * ini perkiraan hati-hati agar nomor tidak dianggap spam. Batas lunak: admin boleh melanjutkan.
 */
export const WA_DAILY_LIMIT = 30;

/** Mulai sekian hari sebelum acara, Beranda menagih pesan `jelang`. */
export const UPCOMING_DAYS = 7;

export const sentTodayResponseSchema = z.object({
  /** Pesan WhatsApp yang ditandai terkirim hari ini (WIB) oleh admin yang sedang login. */
  count: z.number(),
});
