/**
 * Warna halaman tamu yang digambar di canvas (QR, gambar tiket) atau dipasang lewat JavaScript, karena
 * keduanya tidak membaca token CSS. Nilainya harus sama dengan warna.css (dijaga warna.test.ts). `ink`,
 * `mute`, dan `daun` = di atas kartu putih.
 */
export const WARNA = {
  bg: "#36261c",
  paper: "#ffffff",
  ink: "#2e2018",
  mute: "#6a5b4f",
  daun: "#4f6b3d",
} as const;
