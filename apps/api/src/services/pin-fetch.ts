import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@wedding/shared";
import { AppError } from "../http/errors.js";

/**
 * Mengambil gambar dari tautan Pinterest untuk moodboard (admin menempel tautan pin, server
 * mengunduh gambarnya). Hanya host Pinterest yang boleh, termasuk di setiap pengalihan, supaya
 * server tidak bisa disuruh membuka alamat lain (SSRF ke jaringan dalam).
 */

const PAGE_HOST = /^(?:[a-z0-9-]+\.)*pinterest\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/;
const SHORT_HOST = "pin.it";
const IMAGE_HOST = "i.pinimg.com";
const MAX_REDIRECTS = 5;
const MAX_PAGE_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const USER_AGENT = "Mozilla/5.0 (compatible; WeddingMoodboard/1.0)";

const invalid = (message: string) => new AppError(400, "VALIDATION_ERROR", message);
const notSupported = () =>
  invalid(
    "Hanya tautan Pinterest yang bisa diambil fotonya. Untuk situs lain, simpan fotonya lalu unggah.",
  );

export function isAllowedPinHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === SHORT_HOST || h === IMAGE_HOST || PAGE_HOST.test(h);
}

function checkUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw invalid("Tautan tidak valid");
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) {
    throw notSupported();
  }
  if (!isAllowedPinHost(url.hostname)) throw notSupported();
  return url;
}

/** GET dengan pengalihan diikuti manual; setiap tujuan dicek ulang hostnya. */
async function get(start: URL): Promise<{ url: URL; res: Response }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": USER_AGENT, accept: "text/html,image/*;q=0.9,*/*;q=0.5" },
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      if (!location) break;
      url = checkUrl(new URL(location, url).toString());
      continue;
    }
    return { url, res };
  }
  throw invalid("Tautan Pinterest terlalu banyak dialihkan");
}

/** Membaca isi tanggapan dengan batas ukuran (berhenti begitu melewati batas). */
async function readLimited(res: Response, limit: number, tooBig: () => Error): Promise<Buffer> {
  const declared = Number(res.headers.get("content-length") ?? "0");
  if (declared > limit) {
    await res.body?.cancel();
    throw tooBig();
  }
  if (!res.body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw tooBig();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

const imageTooBig = () => invalid(`Ukuran gambar maksimal ${MAX_UPLOAD_MB} MB`);

/** Alamat gambar dari halaman pin: og:image, lalu cadangan gambar i.pinimg.com pertama. */
export function findPinImage(html: string): string | null {
  const meta =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const candidate = meta?.[1] ?? html.match(/https:\/\/i\.pinimg\.com\/[^"'\s\\]+/)?.[0];
  return candidate ? candidate.replace(/&amp;/g, "&") : null;
}

/** Versi resolusi penuh (`/originals/`) dari gambar pinimg yang diperkecil (`/736x/`, …). */
export function originalPinImage(url: string): string {
  return url.replace(/^(https:\/\/i\.pinimg\.com\/)[^/]+\//, "$1originals/");
}

async function fetchImage(url: URL): Promise<Buffer | null> {
  const { res } = await get(url);
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) {
    await res.body?.cancel();
    return null;
  }
  return readLimited(res, MAX_UPLOAD_BYTES, imageTooBig);
}

export async function fetchPinImage(raw: string): Promise<{ buffer: Buffer; name: string }> {
  const start = checkUrl(raw);
  try {
    const { url, res } = await get(start);
    if (!res.ok) {
      await res.body?.cancel();
      throw invalid("Pin tidak bisa dibuka. Pastikan pinnya publik.");
    }
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) {
      return { buffer: await readLimited(res, MAX_UPLOAD_BYTES, imageTooBig), name: url.pathname };
    }
    const html = (
      await readLimited(res, MAX_PAGE_BYTES, () => invalid("Halaman pin terlalu besar"))
    ).toString("utf8");
    const found = findPinImage(html);
    if (!found) throw invalid("Foto di pin ini tidak ditemukan");
    const image = checkUrl(found);
    if (image.hostname !== IMAGE_HOST) throw invalid("Foto di pin ini tidak ditemukan");
    // Utamakan resolusi penuh; bila tidak tersedia atau terlalu besar, pakai yang ada di halaman.
    const original = checkUrl(originalPinImage(image.toString()));
    const buffer = (await fetchImage(original).catch(() => null)) ?? (await fetchImage(image));
    if (!buffer) throw invalid("Foto di pin ini tidak bisa diunduh");
    return { buffer, name: image.pathname };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw invalid("Pinterest tidak bisa dihubungi. Coba lagi nanti.");
  }
}
