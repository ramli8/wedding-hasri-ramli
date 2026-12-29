import { z } from "zod";
import { MAX_PAX } from "./checkin.js";
import { daysUntil } from "./message.js";
import { portionConfigSchema } from "./portions.js";

/** Kode tamu 6 karakter (tanpa I, O, 0, 1); huruf kecil dari URL diterima. */
export const guestCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{6}$/, "Kode tamu tidak valid");

export const RSVP_STATUSES = ["hadir", "tidak_hadir", "ragu"] as const;
export const rsvpStatusSchema = z.enum(RSVP_STATUSES);
export type RsvpStatus = z.infer<typeof rsvpStatusSchema>;

export const RSVP_LABEL: Record<RsvpStatus, string> = {
  hadir: "Hadir",
  tidak_hadir: "Tidak hadir",
  ragu: "Belum pasti",
};

/** RSVP terakhir sekian hari sebelum acara: resepsi 22 Mei, jadi tamu menjawab sampai 21 Mei. */
const RSVP_DAYS_BEFORE = 1;

/** Hari terakhir RSVP (ISO), untuk ditulis sebagai tanggal. Null = acara belum bertanggal. */
export function rsvpLastDay(eventStartsAt: string | null): string | null {
  if (!eventStartsAt) return null;
  return new Date(Date.parse(eventStartsAt) - RSVP_DAYS_BEFORE * 86_400_000).toISOString();
}

/** Sisa hari menurut WIB: 0 = hari ini terakhir, negatif = sudah ditutup. Null = belum bertanggal. */
export function rsvpDaysLeft(eventStartsAt: string | null, now = Date.now()): number | null {
  const last = rsvpLastDay(eventStartsAt);
  return last === null ? null : daysUntil(last, now);
}

/**
 * Tamu bisa menjawab dan mengubah RSVP sampai hari terakhir di atas berakhir (23.59 WIB); setelah itu
 * hanya admin yang bisa mencatat. Acara tanpa tanggal tidak pernah ditutup.
 */
export function isRsvpClosed(eventStartsAt: string | null, now = Date.now()): boolean {
  const left = rsvpDaysLeft(eventStartsAt, now);
  return left !== null && left < 0;
}

type Dated = { startsAt: string | null };
const daysToEvents = (events: readonly Dated[], now: number) =>
  events.flatMap((e) => (e.startsAt ? [daysUntil(e.startsAt, now)] : []));

/** Hari acara pertama sudah tiba (WIB). Mulai saat ini tamu bisa mengirim foto. */
export function hasWeddingStarted(events: readonly Dated[], now = Date.now()): boolean {
  return daysToEvents(events, now).some((days) => days <= 0);
}

/**
 * Semua acara yang bertanggal sudah lewat harinya (WIB): RSVP dan tiket di undangan berganti menjadi
 * ucapan terima kasih. Acara tanpa tanggal tidak dihitung.
 */
export function isWeddingOver(events: readonly Dated[], now = Date.now()): boolean {
  const days = daysToEvents(events, now);
  return days.length > 0 && days.every((d) => d < 0);
}

/** Acara utama: Resepsi, atau acara terakhir (daftar sudah urut waktu). Dipakai undangan dan photobooth. */
export function mainEvent<T extends { name: string }>(events: readonly T[]): T | null {
  return events.find((e) => /resepsi/i.test(e.name)) ?? events[events.length - 1] ?? null;
}

// --- Tiket publik (/u/KODE) ---------------------------------------------------------------------

export const ticketEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  venueName: z.string().nullable(),
  address: z.string().nullable(),
  mapsUrl: z.string().nullable(),
  checkinEnabled: z.boolean(),
  hasRsvp: z.boolean(),
  /** Jam sesi kelompok tamu di acara ini, bila ada. */
  /** Jam kedatangan kelompok tamu; null = jam bebas. `endsAt` null = sampai selesai. */
  session: z.object({ startsAt: z.string(), endsAt: z.string().nullable() }).nullable(),
  rsvp: z.object({ status: rsvpStatusSchema, pax: z.number() }).nullable(),
});
export type TicketEvent = z.infer<typeof ticketEventSchema>;

export const ticketResponseSchema = z.object({
  guest: z.object({
    code: z.string(),
    displayName: z.string(),
    isRombongan: z.boolean(),
    groupName: z.string().nullable(),
  }),
  couple: z.object({ groomName: z.string(), brideName: z.string() }).nullable(),
  events: z.array(ticketEventSchema),
});
export type TicketResponse = z.infer<typeof ticketResponseSchema>;

/** Tamu membuka sampul undangannya; dicatat sebagai "undangan dibuka". */
export const openedRequestSchema = z.object({ code: guestCodeSchema });

export const rsvpRequestSchema = z.object({
  code: guestCodeSchema,
  eventId: z.uuid(),
  status: rsvpStatusSchema,
  /** Jumlah orang yang hadir. Hanya dipakai untuk tamu rombongan; tamu biasa selalu 1. */
  pax: z.number().int().min(1, "Jumlah orang minimal 1").max(MAX_PAX).optional(),
});
export type RsvpRequest = z.input<typeof rsvpRequestSchema>;

/** Admin mencatat jawaban atas nama tamu (mis. lewat telepon). Aturan sama dengan RSVP tamu. */
export const adminRsvpRequestSchema = rsvpRequestSchema.omit({ code: true }).extend({
  guestId: z.uuid(),
});
export type AdminRsvpRequest = z.input<typeof adminRsvpRequestSchema>;

export const rsvpResponseSchema = z.object({
  rsvp: z.object({ status: rsvpStatusSchema, pax: z.number() }),
});

// --- RSVP di admin ------------------------------------------------------------------------------

export const rsvpListQuerySchema = z.object({ eventId: z.uuid().optional() });

export const rsvpRowSchema = z.object({
  guestId: z.uuid(),
  displayName: z.string(),
  groupName: z.string().nullable(),
  isRombongan: z.boolean(),
  status: rsvpStatusSchema.nullable(),
  pax: z.number().nullable(),
  submittedAt: z.string().nullable(),
  /** Untuk pengingat: hanya dikirim ke admin (tidak pernah ke halaman tamu). */
  code: z.string().nullable(),
  phone: z.string().nullable(),
  groupId: z.uuid().nullable(),
  /** Kapan pengingat RSVP terakhir ditandai terkirim. */
  remindedAt: z.string().nullable(),
  /** Undangannya sudah ditandai terkirim (acara mana pun: tautannya satu per tamu). */
  sent: z.boolean(),
  /** Terakhir kali tautan undangannya dibuka; null = belum pernah. */
  openedAt: z.string().nullable(),
});
export type RsvpRow = z.infer<typeof rsvpRowSchema>;

export const rsvpListResponseSchema = z.object({
  event: z.object({ id: z.uuid(), name: z.string(), startsAt: z.string().nullable() }),
  totals: z.object({
    invited: z.number(),
    hadir: z.number(),
    /** Jumlah orang dari yang menjawab hadir (untuk katering). */
    hadirPax: z.number(),
    tidakHadir: z.number(),
    ragu: z.number(),
    belum: z.number(),
  }),
  /** Anggapan untuk perkiraan porsi katering (lihat estimatePortions). */
  portions: portionConfigSchema,
  items: z.array(rsvpRowSchema),
});
export type RsvpListResponse = z.infer<typeof rsvpListResponseSchema>;

/** Admin menghapus jawaban (kembali "belum jawab"); jawabannya bisa diurungkan. */
export const rsvpParamSchema = z.object({ id: z.uuid(), eventId: z.uuid() });

export const markRemindedRequestSchema = z.object({
  eventId: z.uuid(),
  reminded: z.boolean().default(true),
});
export type MarkRemindedRequest = z.input<typeof markRemindedRequestSchema>;
