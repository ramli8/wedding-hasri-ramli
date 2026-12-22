import { z } from "zod";
import { buwuhSummarySchema } from "./buwuh.js";
import { groupSideSchema } from "./groups.js";
import { receivedGiftSummarySchema } from "./received-gifts.js";
import { dueStateSchemaValues, vendorSummarySchema } from "./vendors.js";

/** Ringkasan Beranda admin: angka penting dan bahan daftar "perlu dikerjakan". */
export const homeResponseSchema = z.object({
  /** Acara paling awal (waktu mulai), untuk hitung mundur. */
  eventDate: z.string().nullable(),
  guests: z.object({
    total: z.number(),
    /** Tamu yang belum pernah ditandai dikirimi undangan ke acara mana pun. */
    neverSent: z.number(),
  }),
  /** Tamu yang undangannya sudah ditandai terkirim: berapa yang sudah membuka tautannya. */
  invitations: z.object({
    sent: z.number(),
    opened: z.number(),
    /** Belum dibuka lebih dari UNOPENED_LATE_DAYS hari sejak kiriman terakhir. */
    late: z.number(),
  }),
  /**
   * Rekap per pihak (ikut pihak kelompok): tamu aktif, RSVP hadir di acara RSVP, dan yang sudah
   * check-in di acara check-in. Hanya pihak yang punya kelompok.
   */
  sides: z.array(
    z.object({
      side: groupSideSchema,
      guests: z.number(),
      rsvpHadir: z.number().nullable(),
      arrived: z.number().nullable(),
    }),
  ),
  rsvp: z
    .object({
      eventName: z.string(),
      /** Tanggal acara RSVP = hari terakhir tamu bisa menjawab. */
      startsAt: z.string().nullable(),
      invited: z.number(),
      hadir: z.number(),
      hadirPax: z.number(),
      tidakHadir: z.number(),
      ragu: z.number(),
      belum: z.number(),
    })
    .nullable(),
  checkin: z
    .object({
      eventName: z.string(),
      invited: z.number(),
      arrived: z.number(),
      needsReview: z.number(),
    })
    .nullable(),
  vendors: z.object({
    summary: vendorSummarySchema,
    /** Vendor dipesan yang terlambat atau segera lewat batas pelunasan, paling mendesak dulu. */
    due: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        categoryName: z.string(),
        dueOn: z.string(),
        /** Sisa yang belum dibayar. */
        remaining: z.number().nullable(),
        state: z.enum(dueStateSchemaValues),
      }),
    ),
  }),
  gifts: receivedGiftSummarySchema,
  /** Perangkat hari-H: terpasang, terlihat aktif 2 menit terakhir, dan yang belum dipasang. */
  devices: z.object({ active: z.number(), online: z.number(), pending: z.number() }),
  /** Rekap meja buwuh: total uang, banyak pemberi, dan total per barang. */
  buwuh: buwuhSummarySchema,
  guestbookUnreplied: z.number(),
  /** Profil mempelai sudah diisi (keduanya). */
  coupleFilled: z.boolean(),
});
export type HomeResponse = z.infer<typeof homeResponseSchema>;
