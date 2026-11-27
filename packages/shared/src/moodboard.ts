import { z } from "zod";
import { mediaRefSchema } from "./media.js";
import { hhmmSchema } from "./rundown.js";

/**
 * Moodboard: gambaran pernikahan untuk vendor (dekor, MUA, fotografer, videografer). Isinya palet
 * warna dan bagian-bagian berjudul, tiap bagian berisi foto referensi, catatan, dan patokan "harus
 * mirip" atau "sekadar vibe". Bagian "momen" (akad, sungkeman, …) boleh diberi jam dan lagu.
 * Semua vendor membuka tautan baca-saja yang sama `/moodboard/<token>`.
 */

export const MOODBOARD_KINDS = ["gaya", "momen"] as const;
export type MoodboardKind = (typeof MOODBOARD_KINDS)[number];
export const MOODBOARD_KIND_LABEL: Record<MoodboardKind, string> = {
  gaya: "Gaya",
  momen: "Momen",
};

export const MOODBOARD_MATCHES = ["vibe", "mirip"] as const;
export type MoodboardMatch = (typeof MOODBOARD_MATCHES)[number];
export const MOODBOARD_MATCH_LABEL: Record<MoodboardMatch, string> = {
  vibe: "Sekadar vibe",
  mirip: "Harus mirip",
};

/** Bagian awal saat moodboard masih kosong (bisa diubah atau dihapus). */
export const MOODBOARD_STARTER: { kind: MoodboardKind; title: string }[] = [
  { kind: "gaya", title: "Dekorasi pelaminan" },
  { kind: "gaya", title: "Attire" },
  { kind: "gaya", title: "Make up & hijab" },
  { kind: "gaya", title: "Detail & bouquet" },
  { kind: "momen", title: "Persiapan pengantin" },
  { kind: "momen", title: "Akad" },
  { kind: "momen", title: "Sungkeman" },
  { kind: "momen", title: "Resepsi" },
];

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .nullish()
    .transform((value) => value || null);

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat #RRGGBB")
  .transform((value) => value.toUpperCase());

// --- Konsep -------------------------------------------------------------------------------------

export const moodboardConceptInputSchema = z.object({
  concept: optionalText(600, "Konsep"),
  coverMediaId: z
    .uuid()
    .nullish()
    .transform((value) => value ?? null),
});
export type MoodboardConceptInput = z.input<typeof moodboardConceptInputSchema>;
export type MoodboardConceptData = z.output<typeof moodboardConceptInputSchema>;

// --- Palet --------------------------------------------------------------------------------------

export const moodboardColorInputSchema = z.object({
  name: z.string().trim().min(1, "Nama warna wajib diisi").max(40, "Nama maksimal 40 karakter"),
  hex: hexColorSchema,
});
export type MoodboardColorInput = z.input<typeof moodboardColorInputSchema>;
export type MoodboardColorData = z.output<typeof moodboardColorInputSchema>;

export const moodboardColorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  hex: z.string(),
});
export type MoodboardColor = z.infer<typeof moodboardColorSchema>;

// --- Bagian -------------------------------------------------------------------------------------

export const moodboardSectionInputSchema = z.object({
  kind: z.enum(MOODBOARD_KINDS),
  title: z.string().trim().min(1, "Judul wajib diisi").max(80, "Judul maksimal 80 karakter"),
  /** Jam momen, "HH:MM" WIB (hanya untuk bagian momen). */
  time: hhmmSchema
    .nullish()
    .or(z.literal(""))
    .transform((value) => value || null),
  match: z.enum(MOODBOARD_MATCHES),
  /** Catatan, satu butir per baris. */
  notes: optionalText(2000, "Catatan"),
  songTitle: optionalText(120, "Judul lagu"),
  songArtist: optionalText(120, "Penyanyi"),
  songPart: optionalText(200, "Bagian lagu"),
  /** Tautan sumber (Pinterest, TikTok, …), satu per baris. */
  sources: optionalText(1000, "Sumber"),
});
export type MoodboardSectionInput = z.input<typeof moodboardSectionInputSchema>;
export type MoodboardSectionData = z.output<typeof moodboardSectionInputSchema>;

export const moodboardPhotoSchema = z.object({
  id: z.uuid(),
  caption: z.string().nullable(),
  photo: mediaRefSchema,
});
export type MoodboardPhoto = z.infer<typeof moodboardPhotoSchema>;

export const moodboardSectionSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MOODBOARD_KINDS),
  title: z.string(),
  time: z.string().nullable(),
  match: z.enum(MOODBOARD_MATCHES),
  notes: z.string().nullable(),
  songTitle: z.string().nullable(),
  songArtist: z.string().nullable(),
  songPart: z.string().nullable(),
  sources: z.string().nullable(),
  photos: z.array(moodboardPhotoSchema),
});
export type MoodboardSection = z.infer<typeof moodboardSectionSchema>;

export const moodboardPhotoInputSchema = z.object({ mediaId: z.uuid() });
export const moodboardPhotoUrlInputSchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(2000),
});
export const moodboardCaptionInputSchema = z.object({
  caption: optionalText(160, "Keterangan"),
});
export const moodboardReorderSchema = z.object({ ids: z.array(z.uuid()).max(500) });

// --- Tampilan lengkap ---------------------------------------------------------------------------

export const moodboardEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startsAt: z.string().nullable(),
  venueName: z.string().nullable(),
});

/** Isi moodboard yang dilihat vendor (dan dipakai ulang halaman admin). */
export const moodboardSchema = z.object({
  couple: z.string(),
  concept: z.string().nullable(),
  cover: mediaRefSchema.nullable(),
  events: z.array(moodboardEventSchema),
  colors: z.array(moodboardColorSchema),
  sections: z.array(moodboardSectionSchema),
});
export type Moodboard = z.infer<typeof moodboardSchema>;

export const moodboardAdminResponseSchema = moodboardSchema.extend({
  /** Bagian rahasia tautan baca-saja /moodboard/<token>. */
  token: z.string(),
});
export type MoodboardAdminResponse = z.infer<typeof moodboardAdminResponseSchema>;

export const moodboardTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{22}$/, "Tautan moodboard tidak dikenal");

/** Butir catatan: satu per baris, baris kosong dibuang, penanda daftar di depan ("1.", "-") dilepas. */
export function noteLines(notes: string | null): string[] {
  if (!notes) return [];
  return notes
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}
