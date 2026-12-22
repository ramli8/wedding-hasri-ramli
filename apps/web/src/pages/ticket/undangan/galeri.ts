/**
 * Susunan bento galeri. Pola berulang tiap 15 foto: foto ke-1 dan ke-10 besar (2×2), ke-3, ke-4,
 * dan ke-9 tinggi (1×2), sisanya kecil. Bila jumlah fotonya bukan kelipatan 15, ukuran beberapa
 * foto terakhir disesuaikan supaya baris paling bawah penuh tanpa ruang kosong.
 */
export type Ukuran = { w: number; h: number };

const BESAR = { w: 2, h: 2 };
const TINGGI = { w: 1, h: 2 };
const LEBAR = { w: 2, h: 1 };
const KECIL = { w: 1, h: 1 };
const pola = (i: number): Ukuran => {
  const k = i % 15;
  return k === 0 || k === 9 ? BESAR : k === 2 || k === 3 || k === 8 ? TINGGI : KECIL;
};
/** Foto terakhir yang boleh diubah ukurannya; cukup untuk semua jumlah foto (lihat tes). */
const MAKS_UBAH = 4;

/** Sel kosong setelah ditata seperti `grid-auto-flow: dense`: tiap foto di tempat pertama yang muat. */
export function selKosong(foto: Ukuran[], kolom: number): number {
  const isi: boolean[][] = [];
  const terisi = (r: number, c: number) => isi[r]?.[c] === true;
  for (const { w, h } of foto) {
    const muat = (r: number, c: number) => {
      for (let y = r; y < r + h; y++)
        for (let x = c; x < c + w; x++) if (terisi(y, x)) return false;
      return true;
    };
    let r = 0;
    let c = 0;
    while (!muat(r, c)) {
      c++;
      if (c + w > kolom) {
        c = 0;
        r++;
      }
    }
    for (let y = r; y < r + h; y++) {
      const baris = isi[y] ?? Array<boolean>(kolom).fill(false);
      isi[y] = baris;
      for (let x = c; x < c + w; x++) baris[x] = true;
    }
  }
  return isi.flat().filter((x) => !x).length;
}

/** Ukuran tiap foto untuk `n` foto di kisi `kolom` kolom, tanpa sel kosong. */
export function susunGaleri(n: number, kolom: number): Ukuran[] {
  const dasar = Array.from({ length: n }, (_, i) => pola(i));
  if (selKosong(dasar, kolom) === 0) return dasar;
  const pilihan = [KECIL, TINGGI, LEBAR, BESAR, { w: kolom, h: 2 }];
  // Ubah sesedikit mungkin foto: satu foto terakhir dulu, lalu dua, dan seterusnya.
  for (let ubah = 1; ubah <= Math.min(MAKS_UBAH, n); ubah++) {
    const awal = dasar.slice(0, n - ubah);
    for (let kode = 0; kode < pilihan.length ** ubah; kode++) {
      const akhir = Array.from(
        { length: ubah },
        (_, i) => pilihan[Math.floor(kode / pilihan.length ** i) % pilihan.length] ?? KECIL,
      );
      const foto = [...awal, ...akhir];
      const luas = foto.reduce((sum, u) => sum + u.w * u.h, 0);
      if (luas % kolom === 0 && selKosong(foto, kolom) === 0) return foto;
    }
  }
  return dasar;
}
