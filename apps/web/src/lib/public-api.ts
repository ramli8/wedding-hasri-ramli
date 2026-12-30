import {
  type GuestbookPostRequest,
  giftsResponseSchema,
  guestbookListResponseSchema,
  guestbookPostResponseSchema,
  guestPhotoResponseSchema,
  guestUploadResponseSchema,
  invitationResponseSchema,
  moodboardSchema,
  myClaimsResponseSchema,
  myTasksResponseSchema,
  myUploadsResponseSchema,
  panitiaTaskResponseSchema,
  publicRundownSchema,
  type RsvpRequest,
  rsvpResponseSchema,
  siteInfoSchema,
  ticketResponseSchema,
  vipFeedSchema,
  voiceUploadResponseSchema,
  type WishClaimRequest,
  wishClaimResponseSchema,
} from "@wedding/shared";
import { ApiError, okSchema, request, withBody } from "./api.js";

const base = "/v1/public";

/** API tanpa login untuk tamu (halaman /u/KODE). */
export const publicApi = {
  site: () => request(`${base}/site`, siteInfoSchema),
  ticket: (code: string) => request(`${base}/ticket/${code}`, ticketResponseSchema),
  // `fresh` melewati cache peramban (max-age 30 detik) agar sisa wishlist terbaru terlihat.
  invitation: (fresh = false) =>
    request(
      `${base}/invitation`,
      invitationResponseSchema,
      fresh ? { cache: "no-cache" } : undefined,
    ),
  /** Rekening, wishlist, dan alamat kirim kado: hanya untuk tamu berkode. */
  gifts: (code: string) => request(`${base}/gifts/${code}`, giftsResponseSchema),
  claims: (code: string) => request(`${base}/claims/${code}`, myClaimsResponseSchema),
  claim: (input: WishClaimRequest) =>
    request(`${base}/claims`, wishClaimResponseSchema, withBody("POST", input)),
  guestbook: (page: number, pageSize = 10) =>
    request(`${base}/guestbook?page=${page}&pageSize=${pageSize}`, guestbookListResponseSchema),
  postGuestbook: (input: GuestbookPostRequest) =>
    request(`${base}/guestbook`, guestbookPostResponseSchema, withBody("POST", input)),
  /** Foto photobooth dari QR di cetakan; 404 = belum terunggah dari laptop booth. */
  photo: (id: string) => request(`${base}/foto/${id}`, guestPhotoResponseSchema),
  /** Rundown baca-saja untuk MC dan panitia (tautan /rundown/TOKEN). */
  rundown: (token: string) => request(`${base}/rundown/${token}`, publicRundownSchema),
  /** Moodboard baca-saja untuk vendor (tautan /moodboard/TOKEN). */
  moodboard: (token: string) => request(`${base}/moodboard/${token}`, moodboardSchema),
  /** Tugas milik anggota panitia (tautan /tugas/TOKEN). */
  myTasks: (token: string) => request(`${base}/tugas/${token}`, myTasksResponseSchema),
  setMyTaskDone: (token: string, id: string, done: boolean) =>
    request(
      `${base}/tugas/${token}/tasks/${id}/done`,
      panitiaTaskResponseSchema,
      withBody("POST", { done }),
    ),
  /** Kabar tamu VIP datang untuk HP keluarga (tautan /vip/TOKEN). */
  vip: (token: string) => request(`${base}/vip/${token}`, vipFeedSchema),
  /** Pesan suara tamu (rekaman ≤ 60 detik); hanya pengantin yang mendengarkan. */
  sendVoice: (code: string, audio: Blob, durationMs: number) => {
    const form = new FormData();
    form.append("code", code);
    form.append("durationMs", String(Math.round(durationMs)));
    const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : "webm";
    form.append("audio", audio, `pesan.${ext}`);
    return request(`${base}/voice`, voiceUploadResponseSchema, { method: "POST", body: form });
  },
  /** Foto yang sudah dikirim tamu ini. */
  uploads: (code: string) => request(`${base}/uploads/${code}`, myUploadsResponseSchema),
  /** Satu foto dari tamu, dikirim apa adanya. */
  sendUpload: (code: string, file: File) =>
    request(`${base}/uploads/${code}`, guestUploadResponseSchema, {
      method: "POST",
      headers: { "content-type": file.type || "image/jpeg" },
      body: file,
    }),
  /** Sampul undangan dibuka; `keepalive` agar tetap terkirim walau halaman langsung ditutup. */
  opened: (code: string) =>
    request(`${base}/opened`, okSchema, { ...withBody("POST", { code }), keepalive: true }),
  rsvp: (input: RsvpRequest) =>
    request(`${base}/rsvp`, rsvpResponseSchema, withBody("POST", input)),
};

/**
 * Jeda penyegaran halaman bertautan rahasia (VIP, rundown). Tautan yang sudah diganti admin berhenti
 * bertanya: tebakan salah dihitung per IP, jadi satu HP dengan tautan lama bisa memblokir tautan baru
 * semua orang di Wi-Fi yang sama.
 */
export const refreshUnlessGone = (ms: number) => (query: { state: { error: Error | null } }) =>
  query.state.error instanceof ApiError && query.state.error.status === 404 ? false : ms;
