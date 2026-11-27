/**
 * Memperkecil foto referensi moodboard di peramban sebelum diunggah, supaya unggahan dari HP
 * dengan sinyal lemah tidak makan waktu bermenit-menit. Hanya untuk moodboard: foto undangan,
 * galeri, dan booth tetap dikirim dengan resolusi asli (kebijakan nyaris tanpa kompresi).
 */

/** Sisi terpanjang foto moodboard setelah diperkecil. */
export const MOODBOARD_MAX_SIDE = 2560;
/** Berkas sekecil ini dikirim apa adanya (tidak sebanding dengan hilangnya kualitas). */
const SMALL_BYTES = 1.5 * 1024 * 1024;
const JPEG_QUALITY = 0.9;

/** Ukuran baru agar sisi terpanjang ≤ maxSide (tidak pernah diperbesar). */
export function fitInside(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * JPEG yang lebih kecil, atau berkas aslinya bila sudah kecil, gagal dibaca peramban, atau hasil
 * perkecilan tidak lebih ringan. Orientasi EXIF diterapkan saat dibaca.
 */
export async function shrinkForMoodboard(file: File): Promise<File> {
  if (file.size <= SMALL_BYTES) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const { width, height } = fitInside(bitmap.width, bitmap.height, MOODBOARD_MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    // Latar putih untuk PNG transparan (JPEG tidak punya transparansi).
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
