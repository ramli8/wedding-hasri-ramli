/** Kode yang sama dianggap QR yang belum disingkirkan sampai tidak terlihat selama ini. */
export const SAME_CODE_COOLDOWN_MS = 3_000;
/** Tidak terlihat selama ini lalu muncul lagi: sengaja diarahkan ulang, bukan pembacaan yang meleset. */
export const RETURNED_MS = 1_500;
/** Hasil yang ditutup penjaga: QR-nya boleh dibaca lagi setelah selama ini, walau tetap terlihat. */
export const DISMISSED_MS = 1_500;

interface Seen {
  /** Terakhir kali terlihat tanpa pernah disingkirkan. */
  at: number;
  /**
   * Pembacaan pertama yang tidak melihatnya. Dihitung dari pembacaan, bukan dari jeda waktu: HP yang
   * tersendat beberapa detik tidak berarti QR-nya sudah disingkirkan.
   */
  goneAt: number | null;
  /** Hasilnya sudah ditutup penjaga: boleh dibaca lagi mulai saat ini. */
  readableAt: number | null;
}

/**
 * Kode yang baru saja terbaca kamera. Kamera terus membaca saat hasil tamu sebelumnya masih tampil,
 * jadi QR yang belum disingkirkan (atau dua HP tamu yang terlihat bersamaan) terbaca berkali-kali;
 * tanpa ini tamu yang baru masuk langsung tampil sebagai "Sudah masuk". Waktunya dihitung dari
 * terakhir kali kode itu terlihat, bukan dari pertama kali dibaca. QR yang diarahkan ulang tidak
 * mengulang hitungan; tanpa itu QR yang terus diarahkan tidak pernah terbaca lagi.
 */
export class RecentCodes {
  private readonly seen = new Map<string, Seen>();
  private last: string | null = null;

  /** Kode pertama yang belum terbaca baru-baru ini, atau null. Hanya kode itu yang mulai diingat. */
  next(values: string[], now: number): string | null {
    this.refresh(values, now);
    const fresh = values.find((raw) => !this.seen.has(raw)) ?? null;
    if (fresh !== null) {
      this.seen.set(fresh, { at: now, goneAt: null, readableAt: null });
      this.last = fresh;
    }
    return fresh;
  }

  /** Memperpanjang kode yang masih terlihat tanpa mengingat kode baru (selama pembacaan ditahan). */
  refresh(values: string[], now: number): void {
    for (const [raw, code] of this.seen) {
      if (!values.includes(raw)) code.goneAt ??= now;
      else if (code.goneAt === null || now - code.goneAt < RETURNED_MS) {
        code.at = now;
        code.goneAt = null;
      }
      if (now >= (code.readableAt ?? code.at + SAME_CODE_COOLDOWN_MS)) this.seen.delete(raw);
    }
  }

  /** Penjaga menutup hasil terakhir: QR-nya bisa dibaca lagi sebentar kemudian. */
  dismiss(now: number): void {
    const code = this.last === null ? undefined : this.seen.get(this.last);
    if (code) code.readableAt = now + DISMISSED_MS;
  }

  /** Pembacaan sempat berhenti (kamera mati, HP terkunci): kode yang sudah lama tidak ditahan lagi. */
  resume(now: number): void {
    for (const [raw, code] of this.seen)
      if (now - code.at >= SAME_CODE_COOLDOWN_MS) this.seen.delete(raw);
  }

  get size(): number {
    return this.seen.size;
  }
}
