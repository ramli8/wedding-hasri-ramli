import { isIP } from "node:net";

/**
 * Kunci pembatas untuk alamat IP. Satu pelanggan IPv6 biasanya memegang satu /64 utuh, jadi setiap
 * alamat IPv6 digabung ke /64-nya: tanpa ini penyerang cukup berganti alamat untuk lolos dari batas.
 * Kunci lain (email, kode) dan IPv4 tidak diubah.
 */
export function limiterKey(key: string): string {
  const ip = key.split("%")[0] ?? key;
  if (isIP(ip) !== 6) return key;
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped?.[1]) return mapped[1];
  const [head = "", tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const parts =
    tail === undefined
      ? left
      : [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
  return `${parts
    .slice(0, 4)
    .map((p) => Number.parseInt(p, 16).toString(16))
    .join(":")}::/64`;
}

/** Kunci hidup di atas jumlah ini memicu pembersihan; paling sering sekali per SWEEP_EVERY_MS. */
const SWEEP_ABOVE = 10_000;
const SWEEP_EVERY_MS = 60_000;
/** Batas keras: di atas ini kunci tertua dibuang agar memori dan biaya tetap terbatas. */
const MAX_KEYS = 50_000;

/**
 * Kode tamu yang salah per IP dalam 15 menit. Longgar karena seisi gedung bisa berbagi satu IP: dengan
 * batas 30, satu orang iseng memblokir tiket semua tamu di Wi-Fi itu. Menebak tetap sia-sia: 300 dari
 * ±1 miliar kemungkinan kode.
 */
export const WRONG_GUEST_CODES = 300;

/** Pembatas percobaan gagal (in-memory; cukup untuk satu proses API). */
export class FailureLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly options: { max: number; windowMs: number },
    private readonly now: () => number = Date.now,
  ) {}

  private lastSweep = Number.NEGATIVE_INFINITY;

  isBlocked(key: string) {
    return this.recent(limiterKey(key)).length >= this.options.max;
  }

  recordFailure(key: string) {
    const k = limiterKey(key);
    this.failures.set(k, [...this.recent(k), this.now()]);
    // Kunci yang tidak pernah ditanya lagi tidak terhapus oleh `recent`; bersihkan sesekali agar
    // memori tidak tumbuh terus. Dibatasi waktu: menyapu di setiap kegagalan membuat biaya per
    // kegagalan sebanding dengan jumlah kunci selama banjir berlangsung.
    const now = this.now();
    if (this.failures.size > SWEEP_ABOVE && now - this.lastSweep >= SWEEP_EVERY_MS) {
      this.lastSweep = now;
      for (const old of [...this.failures.keys()]) this.recent(old);
    }
    // Map menyimpan urutan sisip: yang pertama adalah kunci tertua.
    while (this.failures.size > MAX_KEYS) {
      const oldest = this.failures.keys().next().value;
      if (oldest === undefined) break;
      this.failures.delete(oldest);
    }
  }

  /** Batalkan satu catatan (mis. percobaan yang dicatat lebih dulu ternyata berhasil). */
  forgive(key: string) {
    const k = limiterKey(key);
    const recent = this.recent(k);
    recent.pop();
    if (recent.length === 0) this.failures.delete(k);
  }

  reset(key: string) {
    this.failures.delete(limiterKey(key));
  }

  private recent(key: string) {
    const cutoff = this.now() - this.options.windowMs;
    const recent = (this.failures.get(key) ?? []).filter((at) => at > cutoff);
    if (recent.length === 0) this.failures.delete(key);
    else this.failures.set(key, recent);
    return recent;
  }
}

/**
 * Penghitung permintaan per kunci dalam jendela tetap (mis. 300 per menit per IP). Dipakai untuk
 * menahan banjir permintaan ke rute tanpa login; batas percobaan gagal ada di FailureLimiter.
 */
export class RequestCounter {
  private windowStart = 0;
  private counts = new Map<string, number>();

  constructor(
    private readonly options: { max: number; windowMs: number },
    private readonly now: () => number = Date.now,
  ) {}

  /** Mencatat satu permintaan; false bila kunci ini sudah melewati batas di jendela sekarang. */
  hit(key: string): boolean {
    const now = this.now();
    if (now - this.windowStart >= this.options.windowMs) {
      // Jendela baru: semua hitungan lama dibuang sekaligus, jadi memori tidak tumbuh.
      this.windowStart = now;
      this.counts.clear();
    }
    const k = limiterKey(key);
    const count = (this.counts.get(k) ?? 0) + 1;
    this.counts.set(k, count);
    return count <= this.options.max;
  }
}
