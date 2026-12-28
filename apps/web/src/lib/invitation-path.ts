/**
 * Alamat undangan tamu: `/` (umum) dan `/u/KODE`, dicocokkan dengan pathname beserta query-nya.
 *
 * Halaman ini tidak disimpan offline. Service worker (untuk scanner, booth, buwuh, layar, admin)
 * tidak didaftarkan dari sini dan tidak menjawab alamat ini, sehingga tamu selalu mendapat versi
 * terbaru. Kalau disimpan, tamu yang pernah membuka undangan melihat versi lama setelah tampilan
 * diubah, dan gambarnya hilang karena berkas versi lama sudah tidak ada di server.
 */
export const INVITATION_PATH = /^\/(u\/|\?|$)/;
