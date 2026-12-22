/**
 * Bunga untuk bingkai photobooth, digambar kode (tanpa berkas gambar) supaya tetap jalan offline.
 * Warnanya dari undangan: anemon gading berputik espresso, ranunculus sampanye dan tanah liat, daun
 * zaitun kusam. Setiap bunga digambar sekali sebagai sprite lalu ditempel berputar dan berskala.
 * Susunannya tetap (tanpa acak sungguhan), jadi pratinjau dan hasil cetak selalu sama.
 */
type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
/** Jari-jari bunga di sprite; di bingkai paling besar ±130 px, jadi selalu diperkecil. */
const R = 200;
const HALF = R + 40;

/** Angka 0..1 yang tetap untuk `n` yang sama, untuk variasi kecil antarkelopak. */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Kelopak dari pusat (0,0) mengarah ke atas, dengan lekuk kecil di ujungnya. */
function petalPath(ctx: Ctx, len: number, w: number, notch: number, tilt: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w * 0.7, -len * 0.2, -w * 1.25, -len * 0.9, -w * 0.3 + tilt, -len);
  ctx.quadraticCurveTo(tilt, -len * (1 - notch), w * 0.3 + tilt, -len * 0.98);
  ctx.bezierCurveTo(w * 1.25, -len * 0.88, w * 0.7, -len * 0.2, 0, 0);
  ctx.closePath();
}

type Shade = { base: string; mid: string; edge: string };

function petal(ctx: Ctx, angle: number, len: number, w: number, shade: Shade, seed: number) {
  ctx.save();
  ctx.rotate(angle);
  const g = ctx.createRadialGradient(0, 0, len * 0.08, 0, 0, len);
  g.addColorStop(0, shade.base);
  g.addColorStop(0.55, shade.mid);
  g.addColorStop(1, shade.edge);
  ctx.shadowColor = "rgba(74,48,30,.34)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = g;
  petalPath(ctx, len, w, 0.05 + noise(seed) * 0.07, (noise(seed + 9) - 0.5) * w * 0.3);
  ctx.fill();
  ctx.shadowColor = "transparent";
  // Urat halus dari pangkal ke ujung.
  ctx.strokeStyle = shade.base;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.35;
  for (const k of [-0.5, -0.2, 0.15, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(k * w * 0.2, -len * 0.18);
    ctx.quadraticCurveTo(
      k * w * 1.1,
      -len * 0.55,
      k * w * 0.9,
      -len * (0.78 + noise(seed + k) * 0.1),
    );
    ctx.stroke();
  }
  ctx.restore();
}

/** Anemon: dua lapis kelopak gading, putik espresso dengan lingkaran benang sari. */
function anemone(ctx: Ctx) {
  const back: Shade = { base: "#d8c4a8", mid: "#efe4d3", edge: "#f8f1e6" };
  const front: Shade = { base: "#dccbb2", mid: "#f8f2e8", edge: "#fffdf9" };
  for (let i = 0; i < 6; i++) {
    petal(ctx, (i / 6) * TAU + 0.5, R * (0.94 + noise(i) * 0.08), R * 0.5, back, i);
  }
  for (let i = 0; i < 6; i++) {
    petal(ctx, (i / 6) * TAU, R * (0.8 + noise(i + 20) * 0.1), R * 0.46, front, i + 20);
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + noise(i) * 0.08;
    const r = R * (0.24 + noise(i + 40) * 0.09);
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    ctx.strokeStyle = "rgba(74,63,54,.7)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = i % 3 ? "#3a2f27" : "#6b5340";
    ctx.beginPath();
    ctx.arc(x, y, R * 0.02, 0, TAU);
    ctx.fill();
  }
  const heart = ctx.createRadialGradient(-R * 0.04, -R * 0.05, 0, 0, 0, R * 0.15);
  heart.addColorStop(0, "#6b5647");
  heart.addColorStop(1, "#2b2520");
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.14, 0, TAU);
  ctx.fill();
}

/** Ranunculus: banyak lapis kelopak rapat, makin ke dalam makin tua. */
function ranunculus(ctx: Ctx, tones: string[]) {
  const layers = 8;
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1);
    const r = R * (1 - t * 0.82);
    const count = Math.round(9 - t * 5);
    const at = t * (tones.length - 1);
    const tone = (i: number) => tones[Math.min(tones.length - 1, Math.max(0, i))] ?? "#fff";
    const shade: Shade = {
      base: tone(Math.floor(at) + 2),
      mid: tone(Math.floor(at) + 1),
      edge: tone(Math.floor(at)),
    };
    for (let i = 0; i < count; i++) {
      const seed = l * 31 + i;
      petal(
        ctx,
        (i / count) * TAU + l * 0.62,
        r * (0.94 + noise(seed) * 0.1),
        r * (0.46 + t * 0.12),
        shade,
        seed,
      );
    }
  }
  ctx.fillStyle = tones[tones.length - 1] ?? "#9a6a4b";
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.05, 0, TAU);
  ctx.fill();
}

const DRAW = {
  anemon: anemone,
  sampanye: (ctx: Ctx) => ranunculus(ctx, ["#fbf1e3", "#f4e1c9", "#e9cbab", "#dcb491", "#c99a76"]),
  tanah: (ctx: Ctx) => ranunculus(ctx, ["#e9c4a6", "#d9a886", "#c48c69", "#ab7353", "#8c593d"]),
};
type Bunga = keyof typeof DRAW;

const sprites = new Map<Bunga, HTMLCanvasElement>();
function sprite(kind: Bunga): HTMLCanvasElement {
  let canvas = sprites.get(kind);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = HALF * 2;
    canvas.height = HALF * 2;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.translate(HALF, HALF);
      DRAW[kind](ctx);
    }
    sprites.set(kind, canvas);
  }
  return canvas;
}

function flower(ctx: Ctx, kind: Bunga, x: number, y: number, r: number, rot: number) {
  const size = (HALF / R) * r;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.imageSmoothingQuality = "high";
  ctx.shadowColor = "rgba(43,37,32,.22)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(sprite(kind), -size, -size, size * 2, size * 2);
  ctx.restore();
}

const DAUN = [
  ["#7f7c5f", "#aaa688"],
  ["#8f8a6b", "#c0ba9c"],
  ["#6f6e55", "#98957a"],
] as const;

/** Satu daun runcing dengan tulang daun, dari pangkal (0,0) ke arah x. */
function leaf(ctx: Ctx, len: number, width: number, tone: number) {
  const [dark, light] = DAUN[tone % DAUN.length] ?? DAUN[0];
  const g = ctx.createLinearGradient(0, -width / 2, 0, width / 2);
  g.addColorStop(0, light);
  g.addColorStop(0.5, light);
  g.addColorStop(0.52, dark);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.25, -width * 0.75, len * 0.7, -width * 0.6, len, 0);
  ctx.bezierCurveTo(len * 0.7, width * 0.6, len * 0.25, width * 0.75, 0, 0);
  ctx.fill();
}

/** Ranting berdaun berpasangan yang melengkung; `bend` = lengkungan total (radian). */
function branch(ctx: Ctx, x: number, y: number, len: number, rot: number, bend: number, tone = 0) {
  const steps = Math.max(4, Math.round(len / 46));
  const step = len / steps;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let i = 0; i < steps; i++) {
    ctx.strokeStyle = "#8a7d62";
    ctx.lineWidth = 3.4 - (i / steps) * 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(step, 0);
    ctx.stroke();
    ctx.translate(step, 0);
    ctx.rotate(bend / steps);
    const size = 78 * (1 - (i / steps) * 0.45);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.75 + noise(i + tone) * 0.25));
      leaf(ctx, size * (0.9 + noise(i * 3 + side) * 0.2), size * 0.36, tone + i);
      ctx.restore();
    }
  }
  leaf(ctx, 52, 20, tone);
  ctx.restore();
}

/** Bunga renik (baby's breath): tangkai tipis bercabang dengan titik-titik gading. */
function spray(ctx: Ctx, x: number, y: number, len: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 0.95;
    const l = len * (0.66 + noise(i + len) * 0.34);
    const [ex, ey] = [Math.cos(a) * l, Math.sin(a) * l];
    ctx.strokeStyle = "rgba(138,125,98,.75)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(l * 0.5, ey * 0.2, ex, ey);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = "rgba(74,48,30,.4)";
    ctx.shadowBlur = 5;
    ctx.fillStyle = i % 3 ? "#fffaf1" : "#ecd3b5";
    for (let p = 0; p < 5; p++) {
      const b = (p / 5) * TAU + i;
      ctx.beginPath();
      ctx.arc(ex + Math.cos(b) * 5, ey + Math.sin(b) * 5, 4.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#b98a63";
    ctx.beginPath();
    ctx.arc(ex, ey, 2.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Rangkaian sudut: pusatnya di (x, y), menjulur ke kanan dan ke bawah. `flipX`/`flipY`
 * mencerminkannya untuk sudut lain.
 */
export function cornerBouquet(
  ctx: Ctx,
  x: number,
  y: number,
  scale: number,
  { flipX = false, flipY = false } = {},
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX ? -scale : scale, flipY ? -scale : scale);
  branch(ctx, 150, 60, 400, -0.04, 0.3, 0);
  branch(ctx, 60, 150, 380, Math.PI / 2 + 0.04, -0.3, 1);
  branch(ctx, 170, 120, 240, 0.38, 0.35, 2);
  branch(ctx, 120, 170, 230, Math.PI / 2 - 0.38, -0.35, 0);
  spray(ctx, 220, 110, 200, 0.22);
  spray(ctx, 110, 220, 190, Math.PI / 2 - 0.22);
  spray(ctx, 130, 130, 210, Math.PI / 4);
  flower(ctx, "sampanye", 350, 62, 54, 0.7);
  flower(ctx, "sampanye", 58, 345, 50, 1.9);
  flower(ctx, "tanah", 252, 128, 58, 0.3);
  flower(ctx, "anemon", 78, 238, 84, 0.9);
  flower(ctx, "sampanye", 232, 40, 82, 2.2);
  flower(ctx, "tanah", 168, 212, 46, 1.2);
  flower(ctx, "anemon", 100, 90, 128, 0.2);
  ctx.restore();
}
