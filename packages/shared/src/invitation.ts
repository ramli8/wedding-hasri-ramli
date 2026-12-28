import { z } from "zod";
import { normalizeInstagram } from "./contact.js";
import { invitationTextsSavedSchema } from "./invitation-texts.js";
import { mediaRefSchema } from "./media.js";
import { guestCodeSchema } from "./rsvp.js";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .nullish()
    .transform((value) => value || null);

const photoId = z
  .uuid()
  .nullish()
  .transform((value) => value ?? null);

// --- Profil mempelai ------------------------------------------------------------------------------

export const COUPLE_ROLES = ["groom", "bride"] as const;
export const coupleRoleSchema = z.enum(COUPLE_ROLES);
export type CoupleRole = z.infer<typeof coupleRoleSchema>;

export const COUPLE_ROLE_LABEL: Record<CoupleRole, string> = {
  groom: "Mempelai pria",
  bride: "Mempelai wanita",
};

export const coupleProfileInputSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Nama lengkap wajib diisi")
    .max(120, "Nama maksimal 120 karakter"),
  nickname: optionalText(60, "Nama panggilan"),
  parents: optionalText(200, "Keterangan orang tua"),
  bio: optionalText(600, "Perkenalan"),
  instagram: z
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
    }),
  photoMediaId: photoId,
});
export type CoupleProfileInput = z.input<typeof coupleProfileInputSchema>;
export type CoupleProfileData = z.output<typeof coupleProfileInputSchema>;

export const coupleProfileSchema = z.object({
  role: coupleRoleSchema,
  fullName: z.string(),
  nickname: z.string().nullable(),
  parents: z.string().nullable(),
  bio: z.string().nullable(),
  instagram: z.string().nullable(),
  photo: mediaRefSchema.nullable(),
});
export type CoupleProfile = z.infer<typeof coupleProfileSchema>;

/** Nama pendek mempelai: panggilan, atau kata pertama nama lengkap, atau nama di Pengaturan. */
export function coupleShortName(
  profile: Pick<CoupleProfile, "nickname" | "fullName"> | null,
  fallback: string | null | undefined,
): string | null {
  if (!profile) return fallback || null;
  return profile.nickname || (profile.fullName.trim().split(/\s+/)[0] ?? profile.fullName);
}

export const coupleSchema = z.object({
  groom: coupleProfileSchema.nullable(),
  bride: coupleProfileSchema.nullable(),
});
export type Couple = z.infer<typeof coupleSchema>;

export const coupleResponseSchema = z.object({ couple: coupleSchema });
export const coupleProfileResponseSchema = z.object({ profile: coupleProfileSchema });

// --- Cerita ---------------------------------------------------------------------------------------

export const storyInputSchema = z.object({
  /** Teks bebas untuk waktu, mis. "2019" atau "Mei 2022". */
  whenLabel: optionalText(60, "Waktu"),
  /** Tempat atau keadaan saat itu, mis. "SMP" atau "Jember – Surabaya". */
  place: optionalText(80, "Tempat"),
  title: z.string().trim().min(1, "Judul wajib diisi").max(120, "Judul maksimal 120 karakter"),
  body: z.string().trim().max(1500, "Cerita maksimal 1500 karakter").default(""),
  photoMediaId: photoId,
});
export type StoryInput = z.input<typeof storyInputSchema>;
export type StoryData = z.output<typeof storyInputSchema>;

export const storyItemSchema = z.object({
  id: z.uuid(),
  whenLabel: z.string().nullable(),
  place: z.string().nullable(),
  title: z.string(),
  body: z.string(),
  photo: mediaRefSchema.nullable(),
});
export type StoryItem = z.infer<typeof storyItemSchema>;

export const storyListResponseSchema = z.object({ items: z.array(storyItemSchema) });
export const storyItemResponseSchema = z.object({ item: storyItemSchema });

/** Urutan baru: seluruh id butir cerita, dari yang pertama. */
export const storyOrderSchema = z.object({ ids: z.array(z.uuid()) });

// --- Galeri ---------------------------------------------------------------------------------------

/** Satu foto galeri: gambar yang sudah diunggah (lihat media) ditambah keterangan opsional. */
export const galleryInputSchema = z.object({
  mediaId: z.uuid(),
  caption: optionalText(160, "Keterangan"),
});
export type GalleryInput = z.input<typeof galleryInputSchema>;
export type GalleryData = z.output<typeof galleryInputSchema>;

export const galleryCaptionSchema = z.object({ caption: optionalText(160, "Keterangan") });
export type GalleryCaptionInput = z.input<typeof galleryCaptionSchema>;

export const galleryItemSchema = z.object({
  id: z.uuid(),
  caption: z.string().nullable(),
  photo: mediaRefSchema,
});
export type GalleryItem = z.infer<typeof galleryItemSchema>;

export const galleryListResponseSchema = z.object({ items: z.array(galleryItemSchema) });
export const galleryItemResponseSchema = z.object({ item: galleryItemSchema });
export const galleryOrderSchema = z.object({ ids: z.array(z.uuid()) });

// --- Amplop digital -------------------------------------------------------------------------------

export const GIFT_KINDS = ["bank", "ewallet"] as const;
export const giftKindSchema = z.enum(GIFT_KINDS);
export type GiftKind = z.infer<typeof giftKindSchema>;

export const GIFT_KIND_LABEL: Record<GiftKind, string> = {
  bank: "Rekening bank",
  ewallet: "E-wallet",
};

export const giftInputSchema = z.object({
  kind: giftKindSchema,
  /** Nama bank atau e-wallet, mis. "BCA" atau "DANA". */
  provider: z
    .string()
    .trim()
    .min(1, "Nama bank/e-wallet wajib diisi")
    .max(60, "Nama bank/e-wallet maksimal 60 karakter"),
  accountName: z
    .string()
    .trim()
    .min(1, "Atas nama wajib diisi")
    .max(120, "Atas nama maksimal 120 karakter"),
  accountNumber: z
    .string()
    .trim()
    .min(1, "Nomor wajib diisi")
    .max(40, "Nomor maksimal 40 karakter"),
  /** Gambar QR (mis. QRIS), opsional. */
  qrMediaId: photoId,
});
export type GiftInput = z.input<typeof giftInputSchema>;
export type GiftData = z.output<typeof giftInputSchema>;

export const giftSchema = z.object({
  id: z.uuid(),
  kind: giftKindSchema,
  provider: z.string(),
  accountName: z.string(),
  accountNumber: z.string(),
  qr: mediaRefSchema.nullable(),
});
export type Gift = z.infer<typeof giftSchema>;

export const giftListResponseSchema = z.object({ items: z.array(giftSchema) });
export const giftResponseSchema = z.object({ item: giftSchema });
export const giftOrderSchema = z.object({ ids: z.array(z.uuid()) });

// --- FAQ ------------------------------------------------------------------------------------------

export const faqInputSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Pertanyaan wajib diisi")
    .max(200, "Pertanyaan maksimal 200 karakter"),
  answer: z
    .string()
    .trim()
    .min(1, "Jawaban wajib diisi")
    .max(1000, "Jawaban maksimal 1000 karakter"),
});
export type FaqInput = z.input<typeof faqInputSchema>;
export type FaqData = z.output<typeof faqInputSchema>;

export const faqSchema = z.object({ id: z.uuid(), question: z.string(), answer: z.string() });
export type Faq = z.infer<typeof faqSchema>;

export const faqListResponseSchema = z.object({ items: z.array(faqSchema) });
export const faqResponseSchema = z.object({ item: faqSchema });
export const faqOrderSchema = z.object({ ids: z.array(z.uuid()) });

// --- Wishlist hadiah ------------------------------------------------------------------------------

export const wishInputSchema = z.object({
  name: z.string().trim().min(1, "Nama hadiah wajib diisi").max(120, "Nama maksimal 120 karakter"),
  note: optionalText(300, "Keterangan"),
  /** Tautan toko atau produk, opsional. */
  url: z
    .string()
    .trim()
    .max(500, "Tautan maksimal 500 karakter")
    .nullish()
    .transform((value, ctx) => {
      if (!value) return null;
      const parsed = z.url({ protocol: /^https?$/ }).safeParse(value);
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", message: "Tautan harus diawali http:// atau https://" });
        return z.NEVER;
      }
      return value;
    }),
  photoMediaId: photoId,
  /** Jumlah yang dibutuhkan; yang sudah terpenuhi dihitung dari pilihan tamu. */
  quantity: z.number().int().min(1, "Jumlah minimal 1").max(99, "Jumlah maksimal 99").default(1),
});
export type WishInput = z.input<typeof wishInputSchema>;
export type WishData = z.output<typeof wishInputSchema>;

export const wishSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  note: z.string().nullable(),
  url: z.string().nullable(),
  photo: mediaRefSchema.nullable(),
  quantity: z.number().int(),
  /** Jumlah yang dipilih tamu lewat undangan. */
  claimed: z.number().int(),
  /** claimed >= quantity, dihitung server. */
  isFulfilled: z.boolean(),
});
export type Wish = z.infer<typeof wishSchema>;

/** Versi admin: dengan siapa saja yang memilih hadiah ini. */
export const adminWishSchema = wishSchema.extend({
  claims: z.array(
    z.object({
      guestId: z.uuid(),
      guestName: z.string(),
      quantity: z.number().int(),
      /** Catatan hadiah masuk bila barangnya sudah diterima. */
      receivedGiftId: z.uuid().nullable(),
    }),
  ),
});
export type AdminWish = z.infer<typeof adminWishSchema>;

/** Tamu memilih (atau melepas, quantity 0) sejumlah hadiah. */
export const wishClaimRequestSchema = z.object({
  code: guestCodeSchema,
  wishId: z.uuid(),
  quantity: z.number().int().min(0).max(99),
});
export type WishClaimRequest = z.infer<typeof wishClaimRequestSchema>;
export const wishClaimResponseSchema = z.object({ wish: wishSchema, mine: z.number().int() });

export const myClaimsResponseSchema = z.object({
  claims: z.array(z.object({ wishId: z.uuid(), quantity: z.number().int() })),
});

export const wishListResponseSchema = z.object({ items: z.array(adminWishSchema) });
export const wishResponseSchema = z.object({ item: adminWishSchema });
export const wishOrderSchema = z.object({ ids: z.array(z.uuid()) });

// --- Sampul dan susunan bagian --------------------------------------------------------------------

/** Urutan bawaan = urutan desain. Pembuka, pengantar, dan penutup selalu di awal/akhir. */
export const SECTION_KEYS = [
  "mempelai",
  "cerita",
  "galeri",
  "acara",
  "rsvp",
  "foto",
  "amplop",
  "wishlist",
  "faq",
  "ucapan",
] as const;
export const sectionKeySchema = z.enum(SECTION_KEYS);
export type SectionKey = z.infer<typeof sectionKeySchema>;

export const SECTION_LABEL: Record<SectionKey, string> = {
  mempelai: "Mempelai",
  cerita: "Cerita kami",
  galeri: "Galeri",
  acara: "Waktu dan tempat",
  rsvp: "Konfirmasi kehadiran",
  foto: "Foto dari tamu",
  amplop: "Amplop digital",
  wishlist: "Wishlist hadiah",
  faq: "Tanya jawab",
  ucapan: "Ucapan",
};

export const sectionSchema = z.object({ key: sectionKeySchema, visible: z.boolean() });
export type Section = z.infer<typeof sectionSchema>;

/** Susunan baru: setiap bagian tepat satu kali, urut dari yang pertama. */
export const sectionsInputSchema = z.object({
  items: z
    .array(sectionSchema)
    .refine(
      (items) =>
        items.length === SECTION_KEYS.length &&
        new Set(items.map((i) => i.key)).size === items.length,
      { message: "Susunan harus memuat setiap bagian tepat satu kali" },
    ),
});

export const coverInputSchema = z.object({
  /** Kalimat pembuka di bawah nama mempelai, mis. basmalah atau ajakan singkat. */
  greeting: optionalText(400, "Kalimat pembuka"),
  photoMediaId: photoId,
});
export type CoverInput = z.input<typeof coverInputSchema>;
export type CoverData = z.output<typeof coverInputSchema>;

export const coverSchema = z.object({
  greeting: z.string().nullable(),
  photo: mediaRefSchema.nullable(),
});
export type Cover = z.infer<typeof coverSchema>;

/** Tautan siaran langsung (YouTube, Instagram Live, Zoom, dst.) untuk tamu yang tidak bisa hadir. */
export const liveInputSchema = z.object({
  url: z
    .string()
    .trim()
    .max(500, "Tautan maksimal 500 karakter")
    .nullish()
    .transform((value, ctx) => {
      if (!value) return null;
      if (!z.url({ protocol: /^https$/ }).safeParse(value).success) {
        ctx.addIssue({ code: "custom", message: "Tautan harus diawali https://" });
        return z.NEVER;
      }
      return value;
    }),
  /** Keterangan singkat, mis. jam mulai siaran. */
  note: optionalText(300, "Keterangan"),
});
export type LiveInput = z.input<typeof liveInputSchema>;
export type LiveData = z.output<typeof liveInputSchema>;

export const liveSchema = z.object({ url: z.string(), note: z.string().nullable() });
export type Live = z.infer<typeof liveSchema>;
export const liveResponseSchema = z.object({ live: liveSchema.nullable() });

/** Isian kecil lain: tautan Instagram kisah lengkap dan alamat pengiriman kado. */
export const extrasInputSchema = z.object({
  storyInstagram: z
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
    }),
  giftAddressName: optionalText(120, "Nama penerima"),
  giftAddress: optionalText(400, "Alamat pengiriman"),
  /** Foto bagian pembuka, bagian penutup, dan foto profil di tautan Instagram cerita. */
  openingPhotoMediaId: photoId,
  closingPhotoMediaId: photoId,
  storyIgPhotoMediaId: photoId,
});
export type ExtrasInput = z.input<typeof extrasInputSchema>;
export type ExtrasData = z.output<typeof extrasInputSchema>;

export const extrasSchema = z.object({
  storyInstagram: z.string().nullable(),
  giftAddressName: z.string().nullable(),
  giftAddress: z.string().nullable(),
  openingPhoto: mediaRefSchema.nullable(),
  closingPhoto: mediaRefSchema.nullable(),
  storyIgPhoto: mediaRefSchema.nullable(),
});
export type Extras = z.infer<typeof extrasSchema>;
export const extrasResponseSchema = z.object({ extras: extrasSchema });

/** Musik latar undangan: satu lagu, diputar setelah sampul dibuka. MP3/M4A bisa di semua HP. */
export const MUSIC_MAX_MB = 20;
export const MUSIC_MAX_BYTES = MUSIC_MAX_MB * 1024 * 1024;
export const musicSchema = z.object({ url: z.string(), name: z.string() });
export type Music = z.infer<typeof musicSchema>;
export const musicResponseSchema = z.object({ music: musicSchema.nullable() });

export const layoutResponseSchema = z.object({
  cover: coverSchema,
  sections: z.array(sectionSchema),
  live: liveSchema.nullable(),
  music: musicSchema.nullable(),
  extras: extrasSchema,
  /** Teks yang diganti admin saja; sisanya bawaan (INVITATION_TEXT_DEFAULTS). */
  texts: invitationTextsSavedSchema,
});
export type LayoutResponse = z.infer<typeof layoutResponseSchema>;
export const coverResponseSchema = z.object({ cover: coverSchema });
export const sectionsResponseSchema = z.object({ sections: z.array(sectionSchema) });

// --- Isi undangan untuk tamu ----------------------------------------------------------------------

/** Acara untuk bagian Waktu dan tempat; sama untuk semua pengunjung (tanpa sesi atau RSVP). */
export const invitationEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  venueName: z.string().nullable(),
  address: z.string().nullable(),
  mapsUrl: z.string().nullable(),
});
export type InvitationEvent = z.infer<typeof invitationEventSchema>;

/**
 * Isi undangan yang boleh dilihat siapa saja (juga halaman `/` tanpa kode). Rekening, wishlist, dan
 * alamat pengiriman kado sengaja TIDAK di sini: lihat `giftsResponseSchema` (wajib kode tamu).
 */
export const invitationResponseSchema = z.object({
  couple: coupleSchema,
  /** Nama mempelai dari Pengaturan, cadangan bila profil mempelai belum diisi. */
  names: z.object({ groom: z.string(), bride: z.string() }).nullable(),
  story: z.array(storyItemSchema),
  storyInstagram: z.string().nullable(),
  storyIgPhoto: mediaRefSchema.nullable(),
  openingPhoto: mediaRefSchema.nullable(),
  closingPhoto: mediaRefSchema.nullable(),
  /** Teks halaman, sudah digabung dengan bawaan. */
  texts: invitationTextsSavedSchema,
  gallery: z.array(galleryItemSchema),
  faqs: z.array(faqSchema),
  events: z.array(invitationEventSchema),
  cover: coverSchema,
  sections: z.array(sectionSchema),
  live: liveSchema.nullable(),
  /** Alamat berkas musik latar; null = tanpa musik. */
  musicUrl: z.string().nullable(),
  /** Waktu mulai acara paling awal, untuk sampul. */
  eventDate: z.string().nullable(),
});
export type InvitationResponse = z.infer<typeof invitationResponseSchema>;

/** Tanda kasih untuk tamu berkode: rekening, wishlist, dan alamat pengiriman kado. */
export const giftsResponseSchema = z.object({
  gifts: z.array(giftSchema),
  wishes: z.array(wishSchema),
  address: z.object({ name: z.string().nullable(), address: z.string() }).nullable(),
});
export type GiftsResponse = z.infer<typeof giftsResponseSchema>;
