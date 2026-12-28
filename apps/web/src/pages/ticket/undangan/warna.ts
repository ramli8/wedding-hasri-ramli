/**
 * Warna halaman tamu yang digambar di canvas (QR, gambar tiket, bingkai photobooth), karena canvas
 * tidak membaca token CSS. Nilainya harus sama dengan warna.css (dijaga warna.test.ts). `ink`, `mute`,
 * dan `daun` = di atas kartu putih; `diBg` = di atas latar cokelat.
 */
export const WARNA = {
  bg: "#512f22",
  paper: "#ffffff",
  ink: "#402b1f",
  mute: "#6b5244",
  daun: "#5f6f52",
  diBg: { ink: "#ffffff", ink2: "#f0e4db", mute: "#dccabc", daun: "#a9b388" },
} as const;
