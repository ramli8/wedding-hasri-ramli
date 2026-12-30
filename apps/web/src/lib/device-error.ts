/**
 * Sambungan ke penyimpanan HP putus, biasanya di iPhone setelah lama di latar ("Connection to Indexed
 * Database server lost", bugs.webkit.org 197050). Hanya pulih dengan memuat ulang halaman.
 */
export function isStorageLost(err: unknown): boolean {
  const { name, inner } = (err ?? {}) as { name?: string; inner?: { name?: string } };
  return [name, inner?.name].some(
    (n) => n === "UnknownError" || n === "InvalidStateError" || n === "DatabaseClosedError",
  );
}

/**
 * Pesan untuk penjaga saat HP gagal menyimpan. Kesalahan yang dilempar aplikasi sendiri sudah berupa
 * kalimat yang jelas; kesalahan dari peramban atau Dexie (nama selain "Error") berbahasa Inggris dan
 * tidak membantu di pintu, jadi diganti.
 */
export function deviceErrorText(err: unknown, fallback: string): string {
  if (!(err instanceof Error || err instanceof DOMException)) return fallback;
  const inner = (err as { inner?: { name?: string } }).inner?.name;
  if (err.name === "QuotaExceededError" || inner === "QuotaExceededError")
    return "Penyimpanan HP penuh. Hapus beberapa foto atau video, lalu coba lagi.";
  if (isStorageLost(err)) return "Penyimpanan HP terputus. Muat ulang halaman.";
  return err.name === "Error" ? err.message : fallback;
}
