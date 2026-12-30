/**
 * Gambar kamera yang dilukis sendiri. Safari iOS 27 melukis `<video>` kamera hanya ±56% dari kotaknya
 * walau `object-fit: cover` (bugs.webkit.org 330932), dan halaman tidak bisa mengetahuinya: semua
 * ukuran yang terbaca benar. Bingkai yang diambil lewat `drawImage` tidak terkena, jadi di iPhone dan
 * iPad kanvas ini menutupi videonya. Perangkat lain memakai `<video>` langsung karena lebih hemat daya.
 */
export const paintsPreview = () =>
  typeof CSS !== "undefined" && !!CSS.supports?.("-webkit-touch-callout", "none");

type Size = { width: number; height: number };

/** Bagian gambar yang tampil bila gambarnya memenuhi kotak tanpa gepeng (seperti `object-fit: cover`). */
export function coverCrop(image: Size, box: Size) {
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const width = box.width / scale;
  const height = box.height / scale;
  return { x: (image.width - width) / 2, y: (image.height - height) / 2, width, height };
}

/** Melukis bingkai terbaru memenuhi kanvas. */
export function paintPreview(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (!width || !height || !video.videoWidth || !video.videoHeight) return;
  // Mengatur ukuran mengosongkan kanvas, jadi hanya bila berubah.
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const crop = coverCrop({ width: video.videoWidth, height: video.videoHeight }, { width, height });
  canvas
    .getContext("2d")
    ?.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
}
