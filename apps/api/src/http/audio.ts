import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import type { Context } from "hono";
import type { AppEnv } from "./env.js";

/**
 * Mengirim berkas audio dari disk dengan dukungan Range: Safari hanya memutar audio bila server
 * menjawab permintaan Range (206).
 */
export function sendAudio(
  c: Context<AppEnv>,
  file: { path: string; size: number; mimeType: string },
  cacheControl: string,
) {
  c.header("content-type", file.mimeType);
  c.header("accept-ranges", "bytes");
  c.header("cache-control", cacheControl);
  const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range") ?? "");
  let start = 0;
  let end = file.size - 1;
  if (range) {
    if (range[1]) start = Number(range[1]);
    if (range[2]) end = Math.min(end, Number(range[2]));
    if (!range[1] && range[2]) {
      start = Math.max(0, file.size - Number(range[2]));
      end = file.size - 1;
    }
    if (start > end || start >= file.size) {
      c.header("content-range", `bytes */${file.size}`);
      return c.body(null, 416);
    }
    c.header("content-range", `bytes ${start}-${end}/${file.size}`);
    c.status(206);
  }
  c.header("content-length", String(end - start + 1));
  const stream = Readable.toWeb(createReadStream(file.path, { start, end }));
  return c.body(stream as ReadableStream<Uint8Array>);
}
