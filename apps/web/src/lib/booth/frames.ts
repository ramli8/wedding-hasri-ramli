import {
  BOOTH_PHOTO_HEIGHT,
  BOOTH_PHOTO_WIDTH,
  type BoothEvent,
  type BoothFrame,
  formatEventDate,
} from "@wedding/shared";
import QRCode from "qrcode";
import melatiAtas from "../../assets/booth/melati-atas.webp";
import melatiBawah from "../../assets/booth/melati-bawah.webp";
import { WARNA } from "../../pages/ticket/undangan/warna.js";

/**
 * Bingkai photobooth bertema undangan tamu (25 Des 2026: cokelat gelap, kartu putih, melati ronce
 * dan mawar gading), digambar di canvas 1800×1200 (4R mendatar, 300 dpi). Warna, huruf, sudut
 * membulat, dan lingkaran tanggalnya sama dengan `pages/ticket/undangan/`. Setiap bingkai punya satu
 * jendela foto; foto dipotong menutupi jendela itu, lalu bingkai ditumpuk di atasnya. Selain dua
 * gambar bunga (`assets/booth/`, ikut precache PWA) semuanya digambar kode, jadi tetap jalan
 * offline. Foto tidak diberi filter warna.
 *
 * Kunci bingkai (`poster`, `strip`, `tiket`) dipertahankan dari desain lama supaya foto dan
 * pengaturan yang sudah tersimpan tetap sah; nama tampilannya ada di BOOTH_FRAME_LABELS.
 *
 * Nama, tanggal, dan tempat datang dari server (`BoothConfig.event`), sama dengan isi undangan.
 */
const FONT = {
  script: '"Corinthia", cursive',
  sans: '"Albert Sans Variable", system-ui, sans-serif',
};

/** Font yang harus sudah dimuat sebelum menggambar (lihat `loadFrameAssets`). */
const FONT_FACES = [`400 64px ${FONT.script}`, `400 32px ${FONT.sans}`, `600 32px ${FONT.sans}`];

const W = BOOTH_PHOTO_WIDTH;
const H = BOOTH_PHOTO_HEIGHT;
/** Jarak isi dari tepi kertas; printer tanpa tepi memotong sekitar 2–3 mm (±35 px). */
const PAD = 48;

export type Rect = { x: number; y: number; w: number; h: number };

export type FrameSpec = {
  /** Kotak jendela foto dalam koordinat canvas 1800×1200 (foto menutupi kotak ini). */
  window: Rect;
  /** Sudut jendela: satu angka, atau [kiri atas, kanan atas, kanan bawah, kiri bawah]. */
  radius: number | number[];
  /** Warna latar layar booth agar pratinjau menyatu dengan bingkai. */
  ground: string;
};

export const FRAME_SPECS: Record<BoothFrame, FrameSpec> = {
  // Foto penuh yang memudar ke cokelat di bawah, seperti sampul undangan.
  poster: {
    window: { x: PAD, y: PAD, w: W - PAD * 2, h: H - PAD * 2 },
    radius: 28,
    ground: WARNA.bg,
  },
  // Foto besar di kiri, kalender dengan tanggal dilingkari di kanan.
  strip: { window: { x: PAD, y: PAD, w: 1190, h: H - PAD * 2 }, radius: 28, ground: WARNA.bg },
  // Jendela lengkung di tengah, bunga di dua sisinya, nama di bawah.
  tiket: {
    window: { x: 330, y: PAD + 14, w: 1140, h: 884 },
    radius: [430, 430, 28, 28],
    ground: WARNA.bg,
  },
};

export const PHOTO_SIZE = { width: W, height: H };

/**
 * Potongan sumber (sx, sy, sw, sh) agar gambar `src` menutupi `target` tanpa gepeng, seperti
 * `object-fit: cover`: sisi yang berlebih dipotong sama rata di kedua ujung.
 */
export function coverCrop(src: { width: number; height: number }, target: Rect): Rect {
  const srcRatio = src.width / src.height;
  const targetRatio = target.w / target.h;
  if (srcRatio > targetRatio) {
    const w = src.height * targetRatio;
    return { x: (src.width - w) / 2, y: 0, w, h: src.height };
  }
  const h = src.width / targetRatio;
  return { x: 0, y: (src.height - h) / 2, w: src.width, h };
}

/** Nomor foto: 4 digit, mis. 0127 (untuk petugas; tidak tercetak di bingkai). */
export const formatPhotoNumber = (n: number) => String(n).padStart(4, "0");

export type FrameText = {
  names: string;
  /** "Sabtu, 22 Mei 2027"; kosong bila acara belum bertanggal. */
  date: string;
  venue: string;
  /** Bulan yang digambar sebagai kalender; null bila acara belum bertanggal. */
  calendar: { monthName: string; year: number; day: number; lead: number; total: number } | null;
};

const WIB = 7 * 3600_000;

/** Isi teks bingkai. Tanpa data (booth belum pernah tersambung) hanya nama mempelai yang tampil. */
export function frameText(event: BoothEvent | null | undefined): FrameText {
  const names = `${event?.bride || "Hasri"} & ${event?.groom || "Ramli"}`;
  const at = event?.startsAt ? new Date(Date.parse(event.startsAt) + WIB) : null;
  if (!at) return { names, date: "", venue: event?.venue ?? "", calendar: null };
  const [year, month] = [at.getUTCFullYear(), at.getUTCMonth()];
  return {
    names,
    date: formatEventDate(event?.startsAt ?? null),
    venue: event?.venue ?? "",
    calendar: {
      monthName: new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" }).format(at),
      year,
      day: at.getUTCDate(),
      // Kolom Senin sampai Minggu; `lead` = sel kosong sebelum tanggal 1.
      lead: (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7,
      total: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
    },
  };
}

/**
 * Rangkaian melati ronce dan mawar gading, gambar tembus pandang seukuran cetak. `atas` menjuntai
 * dari sudut atas, `bawah` memeluk sudut kiri bawah; `pusat` = titik tengah mawarnya di gambar.
 */
const RANGKAIAN = {
  atas: { src: melatiAtas, pusat: [321, 238] },
  bawah: { src: melatiBawah, pusat: [220, 510] },
} as const;
type Rangkaian = keyof typeof RANGKAIAN;
const gambar: Partial<Record<Rangkaian, HTMLImageElement>> = {};

/** Memuat huruf dan gambar bunga; panggil sebelum menggambar. Yang gagal dimuat dilewati. */
export async function loadFrameAssets(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([
    ...FONT_FACES.map((face) => document.fonts.load(face).catch(() => [])),
    ...(Object.keys(RANGKAIAN) as Rangkaian[]).map(async (nama) => {
      if (gambar[nama]) return;
      const img = new Image();
      img.src = RANGKAIAN[nama].src;
      await img.decode().then(
        () => {
          gambar[nama] = img;
        },
        () => {},
      );
    }),
  ]);
}

type Ctx = CanvasRenderingContext2D;

type TextOpts = {
  family: string;
  size: number;
  color: string;
  weight?: number;
  italic?: boolean;
  align?: CanvasTextAlign;
  spacing?: number;
  /** Huruf dikecilkan bila teksnya lebih lebar dari ini (nama atau tempat yang panjang). */
  maxWidth?: number;
};

function text(ctx: Ctx, value: string, x: number, y: number, opts: TextOpts) {
  const font = (size: number) =>
    `${opts.italic ? "italic " : ""}${opts.weight ?? 400} ${size}px ${opts.family}`;
  // letterSpacing belum ada di semua peramban; tanpa itu teks tetap terbaca, hanya lebih rapat.
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${opts.spacing ?? 0}px`;
  ctx.font = font(opts.size);
  const width = ctx.measureText(value).width;
  if (opts.maxWidth && width > opts.maxWidth) ctx.font = font((opts.size * opts.maxWidth) / width);
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x, y);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
}

function roundRect(ctx: Ctx, r: Rect, radius: number | number[]) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
}

/** Kartu putih bersudut membulat, seperti kartu di undangan. */
function card(ctx: Ctx, r: Rect, radius: number) {
  ctx.fillStyle = WARNA.paper;
  roundRect(ctx, r, radius);
  ctx.fill();
}

/** Menempel rangkaian bunga dengan titik tengah mawarnya di (x, y). */
function bunga(ctx: Ctx, nama: Rangkaian, x: number, y: number, skala: number) {
  const img = gambar[nama];
  if (!img) return;
  const [px, py] = RANGKAIAN[nama].pusat;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    img,
    x - px * skala,
    y - py * skala,
    img.naturalWidth * skala,
    img.naturalHeight * skala,
  );
}

// --- QR halaman foto ------------------------------------------------------------------------------

const QR_SIZE = 240;

/** Kartu QR berisi tautan halaman foto tamu (`/foto/<id>`). */
function qrCard(ctx: Ctx, url: string, x: number, y: number) {
  const pad = 18;
  card(ctx, { x, y, w: QR_SIZE, h: QR_SIZE }, 20);
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = (QR_SIZE - pad * 2) / n;
  ctx.fillStyle = WARNA.ink;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) {
        // +0.5 agar tidak ada celah tipis antarsel saat dicetak.
        ctx.fillRect(x + pad + c * cell, y + pad + r * cell, cell + 0.5, cell + 0.5);
      }
    }
  }
}

/** Keterangan QR di sebelah kirinya, dua baris rata kanan. */
function qrLabel(ctx: Ctx, right: number, middle: number) {
  const opts: TextOpts = {
    family: FONT.sans,
    size: 28,
    color: WARNA.diBg.ink2,
    align: "right",
  };
  text(ctx, "Unduh", right, middle - 8, opts);
  text(ctx, "fotomu", right, middle + 28, opts);
}

// --- Bingkai ---------------------------------------------------------------------------------------

/** Sampul: foto memudar ke cokelat di bawah, nama di atas pudarannya, bunga di dua sudut. */
function decorSampul(ctx: Ctx, spec: FrameSpec, t: FrameText, qr: string | null) {
  const { y, h } = spec.window;
  const fade = ctx.createLinearGradient(0, y + h * 0.66, 0, y + h * 0.92);
  fade.addColorStop(0, `${WARNA.bg}00`);
  fade.addColorStop(0.55, `${WARNA.bg}c7`);
  fade.addColorStop(1, WARNA.bg);
  ctx.fillStyle = fade;
  ctx.fillRect(0, y + h * 0.66, W, H);
  bunga(ctx, "bawah", 150, H - 150, 0.9);
  bunga(ctx, "atas", W - 190, 140, 0.76);

  // Di antara bunga dan keterangan QR.
  const cx = W / 2 + 62;
  text(ctx, t.names, cx, H - 118, {
    family: FONT.script,
    size: 180,
    color: WARNA.diBg.ink,
    maxWidth: 800,
  });
  text(ctx, [t.date, t.venue].filter(Boolean).join(" · "), cx, H - 54, {
    family: FONT.sans,
    size: 32,
    color: WARNA.diBg.ink2,
    maxWidth: 780,
  });
  if (qr) {
    qrCard(ctx, qr, W - PAD - QR_SIZE, H - PAD - QR_SIZE);
    qrLabel(ctx, W - PAD - QR_SIZE - 22, H - PAD - 40);
  }
}

const DOW = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
/** Lingkaran tangan di kalender undangan (`Lingkar` di bagian.tsx), kotak 60×60. */
const CIRCLE = "M30 6c14 0 25 9 24 23-1 15-13 25-27 24C13 52 5 42 6 28 7 15 18 5 33 7";

/** Kartu kalender bulan acara; mengembalikan tinggi kartunya. */
function calendar(ctx: Ctx, cal: NonNullable<FrameText["calendar"]>, x: number, y: number) {
  const w = 466;
  const pad = 26;
  const col = (w - pad * 2) / 7;
  const row = 56;
  const rows = Math.ceil((cal.lead + cal.total) / 7);
  const h = 168 + rows * row;
  card(ctx, { x, y, w, h }, 24);
  text(ctx, cal.monthName, x + pad + 4, y + 92, {
    family: FONT.script,
    size: 98,
    color: WARNA.ink,
    align: "left",
    maxWidth: 300,
  });
  text(ctx, String(cal.year), x + w - pad - 6, y + 88, {
    family: FONT.sans,
    size: 28,
    weight: 500,
    color: WARNA.mute,
    align: "right",
  });
  DOW.forEach((day, i) => {
    text(ctx, day, x + pad + col * (i + 0.5), y + 142, {
      family: FONT.sans,
      size: 20,
      weight: 500,
      color: WARNA.mute,
    });
  });
  for (let n = 1; n <= cal.total; n++) {
    const cell = cal.lead + n - 1;
    const cx = x + pad + col * ((cell % 7) + 0.5);
    const cy = y + 180 + row * Math.floor(cell / 7);
    const on = n === cal.day;
    text(ctx, String(n), cx, cy + 9, {
      family: FONT.sans,
      size: on ? 28 : 25,
      weight: on ? 600 : 400,
      color: on ? WARNA.ink : WARNA.mute,
    });
    if (!on) continue;
    const size = 62;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(size / 60, size / 60);
    ctx.strokeStyle = WARNA.daun;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.stroke(new Path2D(CIRCLE));
    ctx.restore();
  }
  return h;
}

/** Kalender: foto berbunga di kiri; nama, kalender, tempat, dan QR di kolom kanan. */
function decorKalender(ctx: Ctx, spec: FrameSpec, t: FrameText, qr: string | null) {
  const x = spec.window.x + spec.window.w + PAD;
  const w = W - PAD - x;
  const cx = x + w / 2;
  bunga(ctx, "bawah", 150, H - 150, 0.9);
  text(ctx, t.names, cx, 172, {
    family: FONT.script,
    size: 150,
    color: WARNA.diBg.ink,
    maxWidth: w,
  });
  const top = 236;
  const bottom = t.calendar ? top + calendar(ctx, t.calendar, x, top) : top;
  text(ctx, t.venue, cx, bottom + 66, {
    family: FONT.sans,
    size: 30,
    color: WARNA.diBg.ink2,
    maxWidth: w,
  });
  if (qr) {
    qrCard(ctx, qr, W - PAD - QR_SIZE, H - PAD - QR_SIZE);
    qrLabel(ctx, W - PAD - QR_SIZE - 22, H - PAD - QR_SIZE / 2);
  }
}

/** Lengkung: jendela melengkung bergaris tipis, bunga di kiri bawah dan kanan atas. */
function decorLengkung(ctx: Ctx, spec: FrameSpec, t: FrameText, qr: string | null) {
  const { x, y, w, h } = spec.window;
  ctx.strokeStyle = WARNA.diBg.daun;
  ctx.lineWidth = 3;
  roundRect(ctx, { x: x - 16, y: y - 16, w: w + 32, h: h + 32 }, [446, 446, 40, 40]);
  ctx.stroke();
  bunga(ctx, "bawah", x - 50, y + h - 130, 0.94);
  bunga(ctx, "atas", x + w + 60, y + 120, 0.84);
  text(ctx, t.names, W / 2, H - 106, {
    family: FONT.script,
    size: 176,
    color: WARNA.diBg.ink,
    maxWidth: 880,
  });
  text(ctx, [t.date, t.venue].filter(Boolean).join(" · "), W / 2, H - 52, {
    family: FONT.sans,
    size: 30,
    color: WARNA.diBg.ink2,
    maxWidth: 900,
  });
  if (qr) {
    qrCard(ctx, qr, W - PAD - QR_SIZE, H - PAD - QR_SIZE);
    qrLabel(ctx, W - PAD - 2, H - PAD - QR_SIZE - 52);
  }
}

/**
 * Menggambar bingkai saja (tanpa foto): latar, jendela foto dikosongkan (transparan), lalu hiasan
 * yang boleh menutupi tepi foto (pudaran, nama, QR). Dipakai sebagai lapisan atas pratinjau
 * langsung dan saat menyusun hasil.
 *
 * `qr` = tautan halaman foto tamu (`/foto/<id>`, unik per foto); kosong = tanpa QR.
 */
export function drawFrame(ctx: Ctx, frame: BoothFrame, t: FrameText, qr: string | null = null) {
  const spec = FRAME_SPECS[frame];
  ctx.save();
  ctx.fillStyle = spec.ground;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "destination-out";
  roundRect(ctx, spec.window, spec.radius);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  if (frame === "poster") decorSampul(ctx, spec, t, qr);
  else if (frame === "strip") decorKalender(ctx, spec, t, qr);
  else decorLengkung(ctx, spec, t, qr);
  ctx.restore();
}

/**
 * Menyusun hasil akhir 1800×1200: foto (tidak dicerminkan, tanpa filter) dipotong ke jendela, lalu
 * bingkai di atasnya.
 */
export function composePhoto(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  sourceSize: { width: number; height: number },
  frame: BoothFrame,
  t: FrameText,
  qr: string | null,
) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");

  const spec = FRAME_SPECS[frame];
  const win = spec.window;
  const crop = coverCrop(sourceSize, win);

  // Bingkai digambar di canvas terpisah agar jendela transparannya tidak menghapus foto.
  const overlay = document.createElement("canvas");
  overlay.width = W;
  overlay.height = H;
  const overlayCtx = overlay.getContext("2d");
  if (!overlayCtx) throw new Error("Canvas tidak tersedia");
  drawFrame(overlayCtx, frame, t, qr);

  ctx.fillStyle = spec.ground;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, win.x, win.y, win.w, win.h);
  ctx.drawImage(overlay, 0, 0);
}

/** Hasil canvas sebagai JPEG berkualitas tinggi (untuk dicetak dan diunggah). */
export function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Gagal menyimpan foto"))),
      "image/jpeg",
      0.95,
    );
  });
}
