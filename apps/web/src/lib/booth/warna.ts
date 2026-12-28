/**
 * Warna bingkai photobooth, dibekukan dari undangan 25 Des 2026 selama photobooth ditahan (28 Des 2026).
 * Undangan sudah memakai cokelat yang lebih gelap (`pages/ticket/undangan/warna.ts`); samakan saat
 * photobooth dilanjutkan. `ink`, `mute`, dan `daun` = di atas kartu putih; `diBg` = di atas latar cokelat.
 */
export const WARNA = {
  bg: "#512f22",
  paper: "#ffffff",
  ink: "#402b1f",
  mute: "#6b5244",
  daun: "#5f6f52",
  diBg: { ink: "#ffffff", ink2: "#f0e4db", mute: "#dccabc", daun: "#a9b388" },
} as const;
