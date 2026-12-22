import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  GUEST_UPLOAD_MAX,
  type Guest,
  type GuestUploadList,
  type GuestUploadResponse,
  hasWeddingStarted,
  isWeddingOver,
  type MyUploadsResponse,
} from "@wedding/shared";
import { unzipSync } from "fflate";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { guestUploads, media } from "../src/db/schema.js";
import { splitZip } from "../src/services/guest-uploads.js";
import { sweepOrphanMedia } from "../src/services/media.js";
import {
  type adminClient,
  createTestContext,
  expireUndo,
  loggedInClient,
  TEST_MEDIA_DIR,
} from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());
let api: ReturnType<typeof adminClient>;
let app: ReturnType<typeof ctx.makeApp>;
let sari: Guest;
const read = async <T>(res: Response) => (await res.json()) as T;

const image = (width = 120, height = 80) =>
  sharp({ create: { width, height, channels: 3, background: "#c8a27a" } });
let jpeg: Uint8Array<ArrayBuffer>;

const guest = async (displayName: string, phone: string) =>
  (await read<{ guest: Guest }>(await api.post("/guests", { displayName, phone }))).guest;
const upload = (code: string | null, body: Uint8Array<ArrayBuffer>, type = "image/jpeg") =>
  app.request(`/api/v1/public/uploads/${code}`, {
    method: "POST",
    headers: { "content-type": type },
    body,
  });
const mine = async (code: string | null) =>
  read<MyUploadsResponse>(await app.request(`/api/v1/public/uploads/${code}`));
const list = async () => read<GuestUploadList>(await api.get("/guest-uploads"));

beforeEach(async () => {
  api = await loggedInClient(ctx);
  app = ctx.makeApp();
  sari = await guest("Sari", "081299990000");
  jpeg = new Uint8Array(await image().jpeg().toBuffer());
});

describe("foto dari tamu", () => {
  it("dikirim apa adanya, dilihat admin, diunduh ZIP, dan dihapus beserta berkasnya", async () => {
    const sent = await upload(sari.code, jpeg);
    expect(sent.status).toBe(201);
    const { item, remaining } = await read<GuestUploadResponse>(sent);
    expect(remaining).toBe(GUEST_UPLOAD_MAX - 1);
    expect(await mine(sari.code)).toEqual({ items: [item], remaining: GUEST_UPLOAD_MAX - 1 });
    expect((await app.request(item.thumb)).status).toBe(200);

    const body = await list();
    expect(body).toMatchObject({ total: 1, zipParts: 1 });
    const photo = body.items[0];
    expect(photo).toMatchObject({ id: item.id, guestName: "Sari", media: { width: 120 } });
    const large = await app.request(photo?.media.large ?? "");
    expect(new Uint8Array(await large.arrayBuffer())).toEqual(jpeg);

    const zip = await api.get("/guest-uploads/export.zip?part=1");
    expect(zip.headers.get("content-disposition")).toMatch(/foto-tamu-\d{4}-\d{2}-\d{2}\.zip/);
    const files = Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer())));
    expect(files).toHaveLength(1);
    expect(files[0]?.[0]).toMatch(/ Sari\.jpg$/);
    // Punya ZIP sendiri, jadi tidak ikut di "Semua foto".
    const all = unzipSync(new Uint8Array(await (await api.get("/export/media.zip")).arrayBuffer()));
    expect(Object.keys(all).some((name) => name.startsWith(photo?.media.id ?? "-"))).toBe(false);

    // Foto yang sudah lama tersimpan bukan sampah bagi penyapu gambar.
    expect(await sweepOrphanMedia(ctx.db, TEST_MEDIA_DIR, Date.now() + 86_400_000)).toBe(0);

    expect((await api.delete(`/guest-uploads/${item.id}`)).status).toBe(200);
    await expireUndo(ctx.db);
    expect(await mine(sari.code)).toEqual({ items: [], remaining: GUEST_UPLOAD_MAX });
    expect(existsSync(join(TEST_MEDIA_DIR, photo?.media.id ?? "-"))).toBe(false);
    expect((await api.delete(`/guest-uploads/${item.id}`)).status).toBe(404);
  });

  it("menolak kode salah, berkas bukan JPEG, kosong, dan terlalu besar", async () => {
    expect((await upload("ZZZZZZ", jpeg)).status).toBe(404);
    const png = new Uint8Array(await image().png().toBuffer());
    const wrong = await upload(sari.code, png);
    expect(wrong.status).toBe(400);
    expect(JSON.stringify(await read(wrong))).toContain("Kirim foto JPEG");
    expect((await upload(sari.code, new Uint8Array(500).fill(3))).status).toBe(400);
    expect((await upload(sari.code, new Uint8Array(0))).status).toBe(400);
    const big = await app.request(`/api/v1/public/uploads/${sari.code}`, {
      method: "POST",
      headers: { "content-type": "image/jpeg", "content-length": String(26 * 1024 * 1024) },
      body: jpeg,
    });
    expect(big.status).toBe(413);
    expect(await ctx.db.select().from(media)).toHaveLength(0);
  });

  it("dibatasi per tamu, juga saat dikirim bersamaan, dan tidak memakan jatah tamu lain", async () => {
    const results = await Promise.all(
      Array.from({ length: GUEST_UPLOAD_MAX + 4 }, () => upload(sari.code, jpeg)),
    );
    const status = results.map((r) => r.status);
    expect(status.filter((s) => s === 201)).toHaveLength(GUEST_UPLOAD_MAX);
    expect(status.filter((s) => s === 409)).toHaveLength(4);
    expect(await ctx.db.select().from(guestUploads)).toHaveLength(GUEST_UPLOAD_MAX);
    // Yang ditolak tidak meninggalkan gambar.
    expect(await ctx.db.select().from(media)).toHaveLength(GUEST_UPLOAD_MAX);

    const joko = await guest("Joko", "081299990001");
    expect((await upload(joko.code, jpeg)).status).toBe(201);
    expect((await mine(joko.code)).items).toHaveLength(1);
  });

  it("daftar, ZIP, dan hapus hanya untuk admin", async () => {
    const { item } = await read<GuestUploadResponse>(await upload(sari.code, jpeg));
    const base = "/api/v1/admin/guest-uploads";
    expect((await app.request(base)).status).toBe(401);
    expect((await app.request(`${base}/export.zip`)).status).toBe(401);
    const del = await app.request(`${base}/${item.id}`, { method: "DELETE" });
    expect(del.status).toBeGreaterThanOrEqual(401);
    expect((await list()).total).toBe(1);
  });

  it("ZIP dipecah sebelum melewati batas ukuran", () => {
    const rows = [4, 4, 4, 9, 1, 1].map((bytes) => ({ bytes }));
    expect(splitZip(rows, 8).map((part) => part.map((r) => r.bytes))).toEqual([
      [4, 4],
      [4],
      [9],
      [1, 1],
    ]);
    expect(splitZip([], 8)).toEqual([]);
  });
});

describe("hari acara", () => {
  const at = (iso: string | null) => ({ startsAt: iso });
  const akad = at("2027-05-20T02:00:00Z");
  const resepsi = at("2027-05-21T03:00:00Z");
  const now = (iso: string) => Date.parse(iso);

  it("dimulai pada hari acara pertama, selesai sehari setelah acara terakhir (WIB)", () => {
    const all = [resepsi, akad, at(null)];
    expect(hasWeddingStarted(all, now("2027-05-19T16:59:00Z"))).toBe(false);
    expect(hasWeddingStarted(all, now("2027-05-19T17:00:00Z"))).toBe(true);
    expect(isWeddingOver(all, now("2027-05-21T16:59:00Z"))).toBe(false);
    expect(isWeddingOver(all, now("2027-05-21T17:00:00Z"))).toBe(true);
  });

  it("tanpa tanggal: tidak pernah dimulai atau selesai", () => {
    expect(hasWeddingStarted([at(null)])).toBe(false);
    expect(isWeddingOver([at(null)])).toBe(false);
    expect(isWeddingOver([])).toBe(false);
  });
});
