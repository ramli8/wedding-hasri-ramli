import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Media, Moodboard, MoodboardAdminResponse } from "@wedding/shared";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { findPinImage, isAllowedPinHost, originalPinImage } from "../src/services/pin-fetch.js";
import {
  adminClient,
  createTestContext,
  insertAdmin,
  login,
  ORIGIN,
  resetDb,
  TEST_MEDIA_DIR,
} from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

let app: ReturnType<typeof ctx.makeApp>;
let cookie: string;
let api: ReturnType<typeof adminClient>;
const read = async <T>(res: Response) => (await res.json()) as T;

beforeEach(async () => {
  await resetDb(ctx.db);
  await insertAdmin(ctx.db);
  app = ctx.makeApp();
  ({ cookie } = await login(app));
  api = adminClient(app, cookie);
});

async function uploadPhoto(name = "foto.png"): Promise<Media> {
  const png = await sharp({
    create: { width: 200, height: 250, channels: 3, background: "#a8bba0" },
  })
    .png()
    .toBuffer();
  const form = new FormData();
  form.append("file", new File([new Uint8Array(png)], name));
  const res = await app.request("/api/v1/admin/media", {
    method: "POST",
    headers: { origin: ORIGIN, cookie },
    body: form,
  });
  expect(res.status).toBe(201);
  return (await read<{ media: Media }>(res)).media;
}

const board = async () => read<MoodboardAdminResponse>(await api.get("/moodboard"));
const onDisk = (id: string) => existsSync(join(TEST_MEDIA_DIR, id, "large.webp"));

const SECTION = { kind: "gaya", title: "Dekorasi", match: "vibe" };

describe("moodboard", () => {
  it("dibuka pertama kali berisi bagian awal; yang dihapus tidak muncul lagi", async () => {
    const first = await board();
    expect(first.sections.filter((s) => s.kind === "gaya").map((s) => s.title)).toEqual([
      "Dekorasi pelaminan",
      "Attire",
      "Make up & hijab",
      "Detail & bouquet",
    ]);
    expect(first.sections.filter((s) => s.kind === "momen")).toHaveLength(4);
    for (const section of first.sections) {
      expect((await api.delete(`/moodboard/sections/${section.id}`)).status).toBe(200);
    }
    expect((await board()).sections).toEqual([]);
  });

  it("bagian, foto, palet, dan tautan baca-saja untuk vendor", async () => {
    const start = await board();
    for (const section of start.sections) await api.delete(`/moodboard/sections/${section.id}`);

    const akad = await read<{ id: string }>(
      await api.post("/moodboard/sections", {
        kind: "momen",
        title: "Akad",
        time: "08:00",
        match: "mirip",
        notes: "1. Angle samping\n\n- Wajib momen sah",
        songTitle: "Risk It All",
        songArtist: "Bruno Mars",
        songPart: "reff",
      }),
    );
    // Bagian gaya tidak menyimpan jam dan lagu.
    const dekor = await read<{ id: string }>(
      await api.post("/moodboard/sections", { ...SECTION, time: "09:00", songTitle: "x" }),
    );
    expect(
      (await api.post("/moodboard/sections", { ...SECTION, kind: "momen", time: "25:00" })).status,
    ).toBe(400);
    expect((await api.post("/moodboard/sections", { ...SECTION, title: " " })).status).toBe(400);

    const a = await uploadPhoto("a.png");
    const b = await uploadPhoto("b.png");
    const pa = await read<{ id: string }>(
      await api.post(`/moodboard/sections/${dekor.id}/photos`, { mediaId: a.id }),
    );
    const pb = await read<{ id: string }>(
      await api.post(`/moodboard/sections/${dekor.id}/photos`, { mediaId: b.id }),
    );
    // Satu gambar hanya untuk satu foto.
    expect(
      (await api.post(`/moodboard/sections/${akad.id}/photos`, { mediaId: a.id })).status,
    ).toBe(409);
    expect((await api.put(`/moodboard/photos/${pa.id}`, { caption: "suka bunganya" })).status).toBe(
      200,
    );
    expect(
      (await api.put(`/moodboard/sections/${dekor.id}/photos/order`, { ids: [pb.id, pa.id] }))
        .status,
    ).toBe(200);
    expect(
      (await api.put(`/moodboard/sections/${dekor.id}/photos/order`, { ids: [pb.id] })).status,
    ).toBe(400);

    expect((await api.post("/moodboard/colors", { name: "Sage", hex: "#a8bba0" })).status).toBe(
      201,
    );
    expect((await api.post("/moodboard/colors", { name: "X", hex: "hijau" })).status).toBe(400);
    expect(
      (await api.put("/moodboard/concept", { concept: "Adat Jawa modern", coverMediaId: null }))
        .status,
    ).toBe(200);

    const admin = await board();
    const dekorSection = admin.sections.find((s) => s.id === dekor.id);
    expect(dekorSection?.time).toBeNull();
    expect(dekorSection?.songTitle).toBeNull();
    expect(dekorSection?.photos.map((p) => p.id)).toEqual([pb.id, pa.id]);
    expect(dekorSection?.photos[1]?.caption).toBe("suka bunganya");
    expect(admin.colors).toEqual([expect.objectContaining({ name: "Sage", hex: "#A8BBA0" })]);

    // Vendor: tanpa login, tanpa token di isi.
    const pub = await app.request(`/api/v1/public/moodboard/${admin.token}`);
    expect(pub.status).toBe(200);
    const data = await read<Moodboard & { token?: string }>(pub);
    expect(data.token).toBeUndefined();
    expect(data.concept).toBe("Adat Jawa modern");
    expect(data.sections.find((s) => s.id === akad.id)).toMatchObject({
      time: "08:00",
      match: "mirip",
      songArtist: "Bruno Mars",
    });

    // Ganti tautan: yang lama mati.
    const reset = await read<{ token: string }>(await api.post("/moodboard/token"));
    expect((await app.request(`/api/v1/public/moodboard/${admin.token}`)).status).toBe(404);
    expect((await app.request(`/api/v1/public/moodboard/${reset.token}`)).status).toBe(200);

    // Gambar yang dipakai moodboard tidak boleh dihapus dari pustaka media.
    expect((await api.delete(`/media/${a.id}`)).status).toBe(409);
    // Hapus bagian: foto dan berkasnya ikut terhapus.
    expect(onDisk(a.id)).toBe(true);
    expect((await api.delete(`/moodboard/sections/${dekor.id}`)).status).toBe(200);
    expect(onDisk(a.id)).toBe(false);
    expect(onDisk(b.id)).toBe(false);
  });

  it("urutan bagian per jenis, pindah jenis, hapus foto, ganti sampul", async () => {
    const start = await board();
    const gaya = start.sections.filter((s) => s.kind === "gaya").map((s) => s.id);
    const reversed = [...gaya].reverse();
    expect((await api.put("/moodboard/sections/order/gaya", { ids: reversed })).status).toBe(200);
    expect((await api.put("/moodboard/sections/order/gaya", { ids: gaya.slice(1) })).status).toBe(
      400,
    );
    expect((await board()).sections.filter((s) => s.kind === "gaya").map((s) => s.id)).toEqual(
      reversed,
    );

    const [first] = reversed;
    if (!first) throw new Error("bagian awal tidak ada");
    await api.put(`/moodboard/sections/${first}`, { ...SECTION, kind: "momen", time: "07:00" });
    const momen = (await board()).sections.filter((s) => s.kind === "momen");
    expect(momen.at(-1)).toMatchObject({ id: first, time: "07:00" });

    const photo = await uploadPhoto();
    const added = await read<{ id: string }>(
      await api.post(`/moodboard/sections/${first}/photos`, { mediaId: photo.id }),
    );
    expect((await api.delete(`/moodboard/photos/${added.id}`)).status).toBe(200);
    expect(onDisk(photo.id)).toBe(false);

    const c1 = await uploadPhoto("s1.png");
    const c2 = await uploadPhoto("s2.png");
    await api.put("/moodboard/concept", { concept: null, coverMediaId: c1.id });
    expect((await board()).cover?.id).toBe(c1.id);
    await api.put("/moodboard/concept", { concept: null, coverMediaId: c2.id });
    expect(onDisk(c1.id)).toBe(false);
    expect(onDisk(c2.id)).toBe(true);
  });

  it("tautan bukan Pinterest ditolak sebelum dihubungi", async () => {
    const [section] = (await board()).sections;
    for (const url of [
      "https://example.com/a.jpg",
      "http://pinterest.com/pin/1",
      "https://pinterest.com.evil.test/pin/1",
      "https://127.0.0.1/pin",
      "https://pinterest.com:8443/pin/1",
    ]) {
      const res = await api.post(`/moodboard/sections/${section?.id}/photos/from-url`, { url });
      expect(res.status, url).toBe(400);
    }
  });

  it("tautan vendor salah: 404", async () => {
    expect((await app.request("/api/v1/public/moodboard/AAAAAAAAAAAAAAAAAAAAAA")).status).toBe(404);
  });
});

describe("pengambil foto Pinterest", () => {
  it("host yang boleh", () => {
    expect(isAllowedPinHost("id.pinterest.com")).toBe(true);
    expect(isAllowedPinHost("www.pinterest.co.uk")).toBe(true);
    expect(isAllowedPinHost("pin.it")).toBe(true);
    expect(isAllowedPinHost("i.pinimg.com")).toBe(true);
    expect(isAllowedPinHost("pinterest.com.evil.test")).toBe(false);
    expect(isAllowedPinHost("evilpinterest.com")).toBe(false);
    expect(isAllowedPinHost("localhost")).toBe(false);
  });

  it("gambar dari halaman pin dan versi resolusi penuh", () => {
    const html =
      '<meta data-x="1" property="og:image" content="https://i.pinimg.com/736x/ab/cd/ef.jpg?a=1&amp;b=2">';
    expect(findPinImage(html)).toBe("https://i.pinimg.com/736x/ab/cd/ef.jpg?a=1&b=2");
    expect(findPinImage('"url":"https://i.pinimg.com/236x/aa/bb.jpg"')).toBe(
      "https://i.pinimg.com/236x/aa/bb.jpg",
    );
    expect(findPinImage("<html></html>")).toBeNull();
    expect(originalPinImage("https://i.pinimg.com/736x/ab/cd/ef.jpg")).toBe(
      "https://i.pinimg.com/originals/ab/cd/ef.jpg",
    );
  });
});
