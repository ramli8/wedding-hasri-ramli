/** Kode yang sama dianggap QR yang belum disingkirkan sampai tidak terlihat selama ini. */
export const SAME_CODE_COOLDOWN_MS = 3_000;

/**
 * Kode yang baru saja terbaca kamera. Kamera terus membaca saat hasil tamu sebelumnya masih tampil,
 * jadi QR yang belum disingkirkan (atau dua HP tamu yang terlihat bersamaan) terbaca berkali-kali;
 * tanpa ini tamu yang baru masuk langsung tampil sebagai "Sudah masuk". Waktunya dihitung dari
 * terakhir kali kode itu terlihat, bukan dari pertama kali dibaca.
 */
export class RecentCodes {
  private readonly seen = new Map<string, number>();

  /** Kode pertama yang belum terbaca baru-baru ini, atau null. Hanya kode itu yang mulai diingat. */
  next(values: string[], now: number): string | null {
    this.refresh(values, now);
    const fresh = values.find((raw) => !this.seen.has(raw)) ?? null;
    if (fresh !== null) this.seen.set(fresh, now);
    return fresh;
  }

  /** Memperpanjang kode yang masih terlihat tanpa mengingat kode baru (selama pembacaan ditahan). */
  refresh(values: string[], now: number): void {
    for (const [raw, at] of this.seen) {
      if (values.includes(raw)) this.seen.set(raw, now);
      else if (now - at >= SAME_CODE_COOLDOWN_MS) this.seen.delete(raw);
    }
  }

  get size(): number {
    return this.seen.size;
  }
}
