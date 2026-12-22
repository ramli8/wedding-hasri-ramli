import { z } from "zod";
import { mediaRefSchema } from "./media.js";

/**
 * Foto kiriman tamu dari halaman undangan (kode tamu = kredensial), dibuka mulai hari acara
 * pertama. Hanya mempelai (admin) yang melihatnya; tamu hanya melihat kirimannya sendiri. JPEG saja:
 * disimpan apa adanya tanpa kompresi dan ringan diproses. Foto dari galeri HP memang JPEG, dan
 * iPhone mengubah HEIC menjadi JPEG sendiri saat dipilih.
 */
export const GUEST_UPLOAD_MAX = 20;

export const sentUploadSchema = z.object({ id: z.uuid(), thumb: z.string() });
export type SentUpload = z.infer<typeof sentUploadSchema>;

export const myUploadsResponseSchema = z.object({
  items: z.array(sentUploadSchema),
  /** Sisa kiriman untuk tamu ini. */
  remaining: z.number(),
});
export type MyUploadsResponse = z.infer<typeof myUploadsResponseSchema>;

export const guestUploadResponseSchema = z.object({
  item: sentUploadSchema,
  remaining: z.number(),
});
export type GuestUploadResponse = z.infer<typeof guestUploadResponseSchema>;

export const guestUploadSchema = z.object({
  id: z.uuid(),
  guestName: z.string(),
  groupName: z.string().nullable(),
  createdAt: z.string(),
  media: mediaRefSchema,
});
export type GuestUpload = z.infer<typeof guestUploadSchema>;

export const guestUploadListSchema = z.object({
  items: z.array(guestUploadSchema),
  total: z.number(),
  /** Banyaknya berkas ZIP: foto dipecah agar satu ZIP tidak melewati batas 4 GB format ZIP. */
  zipParts: z.number(),
});
export type GuestUploadList = z.infer<typeof guestUploadListSchema>;

export const guestUploadQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
