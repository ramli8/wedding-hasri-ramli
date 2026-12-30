import { z } from "zod";
import { normalizeInstagram, normalizePhone } from "./contact.js";
import { groupSideSchema } from "./groups.js";
import { queueKindSchema } from "./guest-messages.js";
import { rsvpStatusSchema } from "./rsvp.js";

const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value || null);

/** Nomor HP opsional: dinormalisasi dengan `normalizePhone`, kosong = null, tidak sah = galat. */
export const optionalPhoneField = z
  .string()
  .trim()
  .nullish()
  .transform((value, ctx) => {
    if (!value) return null;
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Nomor HP tidak valid" });
      return z.NEVER;
    }
    return phone;
  });

/** Username Instagram opsional: dinormalisasi, kosong = null, tidak sah = galat. */
export const instagramField = z
  .string()
  .trim()
  .nullish()
  .transform((value, ctx) => {
    if (!value) return null;
    const username = normalizeInstagram(value);
    if (!username) {
      ctx.addIssue({ code: "custom", message: "Username Instagram tidak valid" });
      return z.NEVER;
    }
    return username;
  });

export const guestInputSchema = z.object({
  displayName: z.string().trim().min(1, "Nama undangan wajib diisi"),
  phone: optionalPhoneField,
  instagram: instagramField,
  /** Wajib: setiap tamu masuk satu kelompok (hanya tamu walk-in dari pintu yang boleh tanpa). */
  groupId: z.uuid({ error: "Pilih kelompok" }),
  /** Rombongan: penjaga mengisi jumlah orang saat check-in. Selain itu, otomatis 1 orang. */
  isRombongan: z.boolean().default(false),
  /** Tamu penting: keluarga mendapat kabar saat ia check-in (halaman Kabar VIP). */
  isVip: z.boolean().default(false),
  /** Balas kondangan: kita pernah datang ke pernikahannya. */
  isBalasKondangan: z.boolean().default(false),
  usherNote: optionalText,
  // Acara yang diundang tidak diisi per tamu: selalu mengikuti acara kelompoknya.
  // Kontak (HP/Instagram) boleh kosong: kadang kontaknya belum diketahui (saring "Belum ada kontak").
});
export type GuestInput = z.input<typeof guestInputSchema>;
export type GuestData = z.output<typeof guestInputSchema>;

export const sentViaSchema = z.enum(["whatsapp", "instagram", "other"]);
export type SentVia = z.infer<typeof sentViaSchema>;

export const guestEventSchema = z.object({
  eventId: z.uuid(),
  sentAt: z.string().nullable(),
  sentVia: sentViaSchema.nullable(),
  /** Jawaban kehadiran di acara ini; null = belum menjawab. */
  rsvp: z.object({ status: rsvpStatusSchema, pax: z.number(), submittedAt: z.string() }).nullable(),
  /** Kapan pengingat RSVP terakhir ditandai terkirim. */
  remindedAt: z.string().nullable(),
});

/** Undangan yang terkirim lebih lama dari ini tetapi belum dibuka perlu ditindaklanjuti. */
export const UNOPENED_LATE_DAYS = 3;

export const guestSchema = z.object({
  id: z.uuid(),
  code: z.string().nullable(),
  displayName: z.string(),
  phone: z.string().nullable(),
  instagram: z.string().nullable(),
  groupId: z.uuid().nullable(),
  isRombongan: z.boolean(),
  isVip: z.boolean(),
  isBalasKondangan: z.boolean(),
  usherNote: z.string().nullable(),
  source: z.enum(["admin", "import", "walkin"]),
  events: z.array(guestEventSchema),
  /** Terakhir kali tautan undangannya dibuka; null = belum pernah. */
  openedAt: z.string().nullable(),
  createdAt: z.string(),
  deletedAt: z.string().nullable(),
});
export type Guest = z.infer<typeof guestSchema>;

/**
 * Tab daftar tamu. "Belum dikirim" = diundang, belum ada undangan yang ditandai terkirim, dan belum
 * menjawab (tamu yang sudah menjawab jelas sudah menerima tautannya). "Belum jawab" = sudah dikirimi
 * tetapi belum menjawab. Jawaban dibaca dari satu acara RSVP (lihat `rsvpEventId`).
 */
export const GUEST_TABS = ["belum_dikirim", "belum_jawab", "hadir", "ragu", "tidak_hadir"] as const;
export const guestTabSchema = z.enum(GUEST_TABS);
export type GuestTab = z.infer<typeof guestTabSchema>;

/** Paling banyak tamu baru yang ditahan di atas daftar. */
export const FRESH_MAX = 50;

export const guestListQuerySchema = z.object({
  q: z.string().trim().optional(),
  groupId: z.uuid().optional(),
  /** Hanya tamu dari kelompok pihak ini. */
  side: groupSideSchema.optional(),
  /** Hanya tamu yang diundang ke acara ini. */
  eventId: z.uuid().optional(),
  /** Dengan `eventId`: filter berdasarkan status kirim di acara itu. */
  sent: z.enum(["sent", "unsent"]).optional(),
  /** Dengan `eventId`: hanya tamu yang masih perlu dikirimi pesan jenis ini (Kirim beruntun). */
  queue: queueKindSchema.optional(),
  /**
   * Undangan sudah ditandai terkirim (acara mana pun) tetapi belum dibuka. `late`: kiriman
   * terakhirnya sudah lebih dari UNOPENED_LATE_DAYS hari.
   */
  unopened: z.enum(["all", "late"]).optional(),
  /** Tamu tanpa nomor HP (hanya Instagram). */
  onlyInstagram: z.stringbool().optional(),
  /** Hanya tamu yang ditandai rombongan. */
  rombongan: z.stringbool().optional(),
  /** Tamu tanpa nomor HP dan tanpa Instagram. */
  noContact: z.stringbool().optional(),
  /** Hanya tamu yang punya nomor HP atau Instagram. */
  reachable: z.stringbool().optional(),
  /** Hanya tamu balas kondangan. */
  balasKondangan: z.stringbool().optional(),
  tab: guestTabSchema.optional(),
  /** Acara yang kehadirannya dibaca tab; bawaannya acara RSVP pertama. */
  rsvpEventId: z.uuid().optional(),
  deleted: z.stringbool().default(false),
  /**
   * Tamu yang baru ditambahkan (id dipisah koma): tampil di paling atas, terbaru dulu, walau tidak
   * cocok dengan saringan lain.
   */
  fresh: z
    .string()
    .transform((value) => value.split(",").filter(Boolean))
    .pipe(z.array(z.uuid()).max(FRESH_MAX))
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type GuestListQuery = z.input<typeof guestListQuerySchema>;
export type GuestListParams = z.output<typeof guestListQuerySchema>;

export const guestListResponseSchema = z.object({
  items: z.array(guestSchema),
  /** Acara yang jawabannya dipakai tab; null bila tidak ada acara dengan RSVP. */
  rsvpEvent: z
    .object({ id: z.uuid(), name: z.string(), startsAt: z.string().nullable() })
    .nullable(),
  /** Jumlah tamu tiap tab dengan saringan lain yang sama. */
  counts: z.object({
    semua: z.number(),
    ...(Object.fromEntries(GUEST_TABS.map((tab) => [tab, z.number()])) as Record<
      GuestTab,
      z.ZodNumber
    >),
  }),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});
export type GuestListResponse = z.infer<typeof guestListResponseSchema>;

export const guestResponseSchema = z.object({ guest: guestSchema });

export const markSentRequestSchema = z.object({
  eventId: z.uuid(),
  sent: z.boolean().default(true),
  via: sentViaSchema.default("whatsapp"),
  kind: queueKindSchema.default("undangan"),
});
export type MarkSentRequest = z.input<typeof markSentRequestSchema>;

// --- Aksi massal ------------------------------------------------------

/**
 * Satu-satunya aksi massal: pindah kelompok. Acara yang diundang ikut kelompok tujuan, jadi tidak
 * ada aksi undang/batalkan acara per tamu.
 */
export const GUEST_BULK_ACTIONS = ["set_group"] as const;

export const guestBulkRequestSchema = z.object({
  ids: z
    .array(z.uuid())
    .min(1, "Pilih minimal satu tamu")
    .max(1000, "Maksimal 1000 tamu sekaligus"),
  action: z.enum(GUEST_BULK_ACTIONS),
  groupId: z.uuid({ error: "Pilih kelompok tujuan" }),
});
export type GuestBulkRequest = z.input<typeof guestBulkRequestSchema>;
export type GuestBulkData = z.output<typeof guestBulkRequestSchema>;

export const guestBulkResponseSchema = z.object({ updated: z.number() });
export type GuestBulkResponse = z.infer<typeof guestBulkResponseSchema>;

// --- Cek kontak ganda --------------------------------------------------

/** Nilai mentah dari formulir; server yang menormalkan. Nilai tidak sah dianggap tidak cocok. */
export const guestDuplicatesQuerySchema = z.object({
  phone: z.string().trim().optional(),
  instagram: z.string().trim().optional(),
  /** Tamu yang sedang diubah, agar tidak dianggap ganda dengan dirinya sendiri. */
  excludeId: z.uuid().optional(),
});
export type GuestDuplicatesQuery = z.input<typeof guestDuplicatesQuerySchema>;

export const guestDuplicateSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  code: z.string().nullable(),
});
export type GuestDuplicate = z.infer<typeof guestDuplicateSchema>;

export const guestDuplicatesResponseSchema = z.object({ guests: z.array(guestDuplicateSchema) });
export type GuestDuplicatesResponse = z.infer<typeof guestDuplicatesResponseSchema>;

// --- Impor CSV ---------------------------------------------------------
export const IMPORT_COLUMNS = [
  "nama_undangan",
  "hp",
  "instagram",
  "kelompok",
  "rombongan",
  "balas_kondangan",
  "catatan_penjaga",
] as const;

export const importRequestSchema = z.object({
  csv: z.string().min(1, "Berkas CSV kosong").max(2_000_000, "Berkas CSV terlalu besar"),
});

export const importRowSchema = z.object({
  line: z.number(),
  status: z.enum(["ok", "duplicate", "error"]),
  messages: z.array(z.string()),
  displayName: z.string(),
  phone: z.string().nullable(),
  instagram: z.string().nullable(),
  groupName: z.string().nullable(),
  isRombongan: z.boolean().nullable(),
  isBalasKondangan: z.boolean().nullable(),
});

export const importPreviewResponseSchema = z.object({
  rows: z.array(importRowSchema),
  newGroups: z.array(z.string()),
  counts: z.object({ ok: z.number(), duplicate: z.number(), error: z.number() }),
  /** Baris contoh template Excel yang dilewati (tidak ikut dihitung atau diimpor). */
  examplesSkipped: z.number(),
});
export type ImportPreview = z.infer<typeof importPreviewResponseSchema>;

export const importCommitRequestSchema = importRequestSchema.extend({
  /** true: baris duplikat dilewati. false: duplikat tetap diimpor. */
  skipDuplicates: z.boolean().default(true),
});

export const importCommitResponseSchema = z.object({
  imported: z.number(),
  skipped: z.number(),
  createdGroups: z.array(z.string()),
});
export type ImportCommitResponse = z.infer<typeof importCommitResponseSchema>;
