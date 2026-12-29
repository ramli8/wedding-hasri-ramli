import type { GiftsResponse, InvitationResponse, SectionKey } from "@wedding/shared";

/** Tempat di undangan yang ditunjukkan pratinjau. `usai`: tampilan setelah acara terakhir lewat. */
export type PreviewTarget = SectionKey | "sampul" | "pembuka" | "penutup" | "usai" | "penutup-usai";

/** Dikirim halaman Isi undangan ke pratinjaunya setiap isian berubah, sebelum disimpan. */
export type PreviewMessage = {
  type: "isi-undangan";
  invitation: InvitationResponse;
  gifts: GiftsResponse;
  target: PreviewTarget;
};

/** Dikirim pratinjau saat sudah bisa menerima isi. */
export const PREVIEW_READY = "pratinjau-siap";
