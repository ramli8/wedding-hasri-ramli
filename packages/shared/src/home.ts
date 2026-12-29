import { z } from "zod";
import { buwuhSummarySchema } from "./buwuh.js";
import { groupSideSchema } from "./groups.js";
import { receivedGiftSummarySchema } from "./received-gifts.js";
import { dueStateSchemaValues, vendorSummarySchema } from "./vendors.js";

/** HP pintu biasanya mengirim data tiap beberapa detik; selama ini berarti mati atau tanpa sinyal. */
export const DEVICE_STALE_MINUTES = 10;

/** Ringkasan Beranda admin: angka penting dan bahan daftar "perlu dikerjakan". */
export const homeResponseSchema = z.object({
  /** Acara yang bertanggal, urut waktu: hitung mundur dan tahap (persiapan, hari-H, selesai). */
  events: z.array(
    z.object({
      name: z.string(),
      startsAt: z.string(),
      endsAt: z.string().nullable(),
      venueName: z.string().nullable(),
    }),
  ),
  guests: z.object({
    total: z.number(),
    /** Sama dengan tab "Belum dikirim" di daftar tamu. */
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
   * Acara dalam UPCOMING_DAYS hari ke depan yang tamunya masih ada yang belum dikirimi pesan jelang
   * acara (hanya tamu yang punya kontak).
   */
  upcoming: z.array(
    z.object({
      eventId: z.uuid(),
      eventName: z.string(),
      startsAt: z.string(),
      count: z.number(),
    }),
  ),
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
      /** Sudah dikirimi undangan tetapi belum menjawab (tab "Belum jawab"). */
      belum: z.number(),
    })
    .nullable(),
  checkin: z
    .object({
      eventName: z.string(),
      invited: z.number(),
      arrived: z.number(),
      /** Jumlah orang yang sudah masuk. */
      pax: z.number(),
      /** Tamu yang terakhir masuk. */
      last: z.object({ name: z.string(), at: z.string() }).nullable(),
      /** Tamu yang tercatat dua kali dan belum diperiksa, terbaru dulu. */
      review: z.array(z.object({ name: z.string(), at: z.string() })),
    })
    .nullable(),
  /** Kegiatan rundown dari acara hari ini (WIB), urut jam. Kosong di hari lain. */
  rundown: z.array(
    z.object({ time: z.string(), durationMin: z.number().nullable(), title: z.string() }),
  ),
  vendors: z.object({
    summary: vendorSummarySchema,
    /** Nama kategori yang belum punya vendor dipesan. */
    unbooked: z.array(z.string()),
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
  panitia: z.object({
    total: z.number(),
    /** Tugas belum selesai yang terlambat atau jatuh tempo dalam DUE_SOON_DAYS hari, urut tenggat. */
    due: z.array(z.object({ title: z.string(), dueOn: z.string() })),
  }),
  gifts: receivedGiftSummarySchema,
  /** Perangkat hari-H: terpasang, terlihat aktif 2 menit terakhir, dan yang belum dipasang. */
  devices: z.object({
    active: z.number(),
    online: z.number(),
    pending: z.number(),
    /** HP pintu dan meja buwuh yang sudah DEVICE_STALE_MINUTES menit tidak mengirim data. */
    stale: z.array(z.object({ name: z.string(), lastSeenAt: z.string() })),
  }),
  /** Rekap meja buwuh: total uang, banyak pemberi, dan total per barang. */
  buwuh: buwuhSummarySchema,
  guestbookUnreplied: z.number(),
  /** Profil mempelai sudah diisi (keduanya). */
  coupleFilled: z.boolean(),
});
export type HomeResponse = z.infer<typeof homeResponseSchema>;
