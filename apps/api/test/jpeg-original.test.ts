import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Media } from "@wedding/shared";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { orientationSegment, stripJpegMetadata } from "../src/services/jpeg-clean.js";
import {
  createTestContext,
  insertAdmin,
  login,
  ORIGIN,
  resetDb,
  TEST_MEDIA_DIR,
} from "./helpers.js";

/** JPEG uji 300 × 200 bergradasi, dengan EXIF berisi lokasi GPS dan orientasi. */
async function cameraJpeg(orientation = 1, progressive = false) {
  const raw = Buffer.alloc(300 * 200 * 3);
  for (let i = 0; i < raw.length; i += 1) raw[i] = (i * 7) % 251;
  return sharp(raw, { raw: { width: 300, height: 200, channels: 3 } })
    .jpeg({ quality: 90, progressive })
    .withExif({
      IFD0: { Make: "KameraUji", Model: "DSC-RAHASIA" },
      IFD3: { GPSLatitudeRef: "S", GPSLatitude: "8/1 7/1 0/1" },
    })
    .withMetadata({ orientation })
    .toBuffer();
}

const pixels = (buf: Buffer) => sharp(buf).raw().toBuffer();

describe("stripJpegMetadata", () => {
  it("membuang EXIF dan GPS tanpa mengubah piksel", async () => {
    for (const progressive of [false, true]) {
      const input = await cameraJpeg(1, progressive);
      expect(input.includes("DSC-RAHASIA")).toBe(true);
      const out = stripJpegMetadata(input);
      if (!out) throw new Error("gagal diurai");
      expect(out.includes("DSC-RAHASIA")).toBe(false);
      expect(out.includes("KameraUji")).toBe(false);
      expect((await sharp(out).metadata()).exif).toBeUndefined();
      expect((await pixels(out)).equals(await pixels(input))).toBe(true);
    }
  });

  it("menyisakan orientasi saja", async () => {
    const input = await cameraJpeg(6);
    const out = stripJpegMetadata(input, 6);
    if (!out) throw new Error("gagal diurai");
    const meta = await sharp(out).metadata();
    expect(meta.orientation).toBe(6);
    expect(out.includes("DSC-RAHASIA")).toBe(false);
    expect(orientationSegment(6).length).toBe(36);
  });

  it("membuang data sesudah akhir gambar dan menolak yang bukan JPEG", async () => {
    const input = await cameraJpeg();
    const trailing = Buffer.concat([input, Buffer.from("pratinjau-tertempel")]);
    const out = stripJpegMetadata(trailing);
    expect(out?.includes("pratinjau-tertempel")).toBe(false);
    expect(stripJpegMetadata(Buffer.from("bukan jpeg"))).toBeNull();
    expect(stripJpegMetadata(input.subarray(0, 200))).toBeNull();
  });
});

describe("unggahan JPEG disimpan apa adanya", () => {
  const ctx = createTestContext();
  afterAll(() => ctx.close());
  let app: ReturnType<typeof ctx.makeApp>;
  let cookie: string;

  beforeEach(async () => {
    await resetDb(ctx.db);
    await insertAdmin(ctx.db);
    app = ctx.makeApp();
    ({ cookie } = await login(app));
  });

  async function upload(data: Buffer, name: string) {
    const form = new FormData();
    form.append("file", new File([new Uint8Array(data)], name));
    const res = await app.request("/api/v1/admin/media", {
      method: "POST",
      headers: { origin: ORIGIN, cookie },
      body: form,
    });
    expect(res.status).toBe(201);
    return ((await res.json()) as { media: Media }).media;
  }

  it("large.jpg berpiksel identik, tanpa GPS, ukuran tampil mengikuti orientasi", async () => {
    const input = await cameraJpeg(6);
    const media = await upload(input, "DSC0001.JPG");
    expect(media.large).toBe(`/media/${media.id}/large.jpg`);
    // Orientasi 6 = diputar 90°: tampil 200 × 300.
    expect([media.width, media.height]).toEqual([200, 300]);

    const stored = readFileSync(join(TEST_MEDIA_DIR, media.id, "large.jpg"));
    expect(stored.includes("DSC-RAHASIA")).toBe(false);
    expect((await pixels(stored)).equals(await pixels(input))).toBe(true);

    const served = await app.request(media.large);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/jpeg");
    expect(Buffer.from(await served.arrayBuffer()).equals(stored)).toBe(true);
    expect((await app.request(media.thumb)).status).toBe(200);
    // Kartu tautan dibuat dari JPEG asli, sudah ditegakkan.
    const og = await app.request(`/media/${media.id}/og.jpg`);
    expect(og.status).toBe(200);
    // Salinan unduhan = JPEG asli.
    const jpeg = await app.request(`/media/${media.id}/photo.jpg`);
    expect(Buffer.from(await jpeg.arrayBuffer()).equals(stored)).toBe(true);
  });

  it("PNG tetap lewat WebP", async () => {
    const png = await sharp({
      create: { width: 40, height: 30, channels: 3, background: "#a8bba0" },
    })
      .png()
      .toBuffer();
    const media = await upload(png, "a.png");
    expect(media.large).toBe(`/media/${media.id}/large.webp`);
    expect((await app.request(media.large)).headers.get("content-type")).toBe("image/webp");
  });
});
