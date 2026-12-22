import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { InvitationResponse, LayoutResponse, Music } from "@wedding/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  type adminClient,
  createTestContext,
  expireUndo,
  loggedInClient,
  login,
  ORIGIN,
  TEST_MEDIA_DIR,
} from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());
let api: ReturnType<typeof adminClient>;
let app: ReturnType<typeof ctx.makeApp>;
let cookie: string;
const read = async <T>(res: Response) => (await res.json()) as T;

const bytes = (head: number[]) => new Uint8Array([...head, ...new Array(1000).fill(5)]);
const MP3_ID3 = bytes([0x49, 0x44, 0x33, 4, 0]);
const MP3_FRAME = bytes([0xff, 0xfb, 0x90, 0x44]);
const M4A = bytes([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41]);

const upload = (data: Uint8Array<ArrayBuffer>, name = "lagu.mp3") => {
  const form = new FormData();
  form.set("file", new File([data], name));
  return app.request("/api/v1/admin/invitation/music", {
    method: "PUT",
    headers: { origin: ORIGIN, cookie },
    body: form,
  });
};
const stored = () => readdir(join(TEST_MEDIA_DIR, "music")).catch(() => [] as string[]);
const publicUrl = async () =>
  (await read<InvitationResponse>(await app.request("/api/v1/public/invitation"))).musicUrl;

beforeEach(async () => {
  api = await loggedInClient(ctx);
  app = ctx.makeApp();
  ({ cookie } = await login(app));
  await api.delete("/invitation/music");
});

describe("musik latar", () => {
  it("diunggah admin, tampil di undangan, diputar sebagian, diganti, lalu dihapus", async () => {
    expect(await publicUrl()).toBeNull();
    const before = (await stored()).length;

    const res = await upload(MP3_ID3, "Akad.mp3");
    expect(res.status).toBe(200);
    const { music } = await read<{ music: Music }>(res);
    expect(music.name).toBe("Akad.mp3");
    expect(await publicUrl()).toBe(music.url);
    expect((await read<LayoutResponse>(await api.get("/invitation/layout"))).music).toEqual(music);

    const full = await app.request(music.url);
    expect(full.headers.get("content-type")).toBe("audio/mpeg");
    expect(new Uint8Array(await full.arrayBuffer())).toEqual(MP3_ID3);
    const part = await app.request(music.url, { headers: { range: "bytes=0-1" } });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe(`bytes 0-1/${MP3_ID3.length}`);

    // Mengganti lagu menghapus berkas lama.
    const next = await read<{ music: Music }>(await upload(M4A, "Resepsi.m4a"));
    expect(next.music.url).toMatch(/\.m4a$/);
    expect((await app.request(next.music.url)).headers.get("content-type")).toBe("audio/mp4");
    expect((await app.request(music.url)).status).toBe(404);
    expect(await stored()).toHaveLength(before + 1);

    expect((await api.delete("/invitation/music")).status).toBe(200);
    await expireUndo(ctx.db);
    expect(await publicUrl()).toBeNull();
    expect((await app.request(next.music.url)).status).toBe(404);
    expect(await stored()).toHaveLength(before);
  });

  it("mengenali isi berkas, bukan namanya, dan perlu login admin", async () => {
    expect((await upload(MP3_FRAME)).status).toBe(200);
    const wrong = await upload(bytes([0x25, 0x50, 0x44, 0x46]), "palsu.mp3");
    expect(wrong.status).toBe(400);
    expect(JSON.stringify(await read(wrong))).toContain("bukan musik MP3 atau M4A");
    expect(await publicUrl()).not.toBeNull();

    const anonymous = await app.request("/api/v1/admin/invitation/music", {
      method: "DELETE",
      headers: { origin: ORIGIN },
    });
    expect(anonymous.status).toBe(401);
    // Nama berkas lain di folder media tidak bisa dibaca lewat alamat musik.
    expect((await app.request("/media/music/..%2F..%2Fpackage.json")).status).not.toBe(200);
  });
});
