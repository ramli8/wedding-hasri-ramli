/** Tidak ada gambar baru selama ini: diperiksa apakah gambarnya memang diam. */
const QUIET_MS = 3_000;
/** Jarak dua contoh gambar yang dibandingkan. */
const COMPARE_MS = 1_000;
const SAMPLE = 48;

type Sample = { at: number; pixels: string };

/**
 * Kamera yang gambarnya membeku walau statusnya masih menyala (terjadi di iPhone setelah berpindah
 * aplikasi). Dinyatakan beku hanya bila dua tanda cocok: peramban tidak menampilkan gambar baru, dan
 * dua contoh gambarnya persis sama. Kamera yang hidup selalu berbintik, jadi kamera yang diarahkan ke
 * benda diam tidak salah dinyatakan beku.
 */
export class FreezeWatch {
  private frameAt: number | null = null;
  private sample: Sample | null = null;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly read: () => string | null = () => centrePixels(video),
  ) {
    this.listen();
  }

  private listen() {
    this.video.requestVideoFrameCallback?.(() => {
      this.frameAt = performance.now();
      this.listen();
    });
  }

  /** Pembacaan ditahan atau baru dilanjutkan: hitungan dimulai lagi. */
  reset(now: number) {
    if (this.frameAt !== null) this.frameAt = now;
    this.sample = null;
  }

  isFrozen(now: number): boolean {
    // Peramban tanpa requestVideoFrameCallback tidak diawasi.
    if (this.frameAt === null) return false;
    if (now - this.frameAt < QUIET_MS) {
      this.sample = null;
      return false;
    }
    if (this.sample && now - this.sample.at < COMPARE_MS) return false;
    const pixels = this.read();
    if (pixels === null) return false;
    if (this.sample?.pixels === pixels) return true;
    this.sample = { at: now, pixels };
    return false;
  }
}

/** Bagian tengah gambar tanpa diperkecil, supaya bintik kameranya tidak terhapus. */
function centrePixels(video: HTMLVideoElement): string | null {
  const { videoWidth: width, videoHeight: height } = video;
  if (!width || !height) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAMPLE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const x = (width - SAMPLE) / 2;
  const y = (height - SAMPLE) / 2;
  context.drawImage(video, x, y, SAMPLE, SAMPLE, 0, 0, SAMPLE, SAMPLE);
  return context.getImageData(0, 0, SAMPLE, SAMPLE).data.join();
}
