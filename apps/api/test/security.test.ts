import { cp, mkdtemp, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type Device,
  type SnapshotResponse,
  SYNC_PROTOCOL_VERSION,
  SYNC_VERSION_HEADER,
} from "@wedding/shared";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { WRONG_GUEST_CODES } from "../src/auth/rate-limit.js";
import { guestbook, guests } from "../src/db/schema.js";
import { redactPath } from "../src/http/middleware.js";
import { deleteMedia, saveMedia, sweepOrphanMedia } from "../src/services/media.js";
import { MAX_REPLIES } from "../src/services/public.js";
import {
  adminClient,
  createTestContext,
  insertAdmin,
  login,
  ORIGIN,
  PASSWORD,
  post,
  resetDb,
  TEST_MEDIA_DIR,
} from "./helpers.js";

/**
 * Tes lintas fitur untuk batas kepercayaan: setiap rute admin wajib sesi + Origin, setiap rute
 * perangkat wajib token dengan jenis yang benar, tautan rahasia dibatasi tebakannya, dan data
 * kontak tamu tidak pernah keluar lewat rute tanpa login. Daftar rute diambil dari router Hono,
 * jadi rute baru otomatis ikut diuji.
 */

const ctx = createTestContext();
afterAll(() => ctx.close());

type App = ReturnType<typeof ctx.makeApp>;
let app: App;
let cookie: string;
let api: ReturnType<typeof adminClient>;
const read = async <T>(res: Response) => (await res.json()) as T;

const UUID = "0190f4c2-6b1e-7a3c-9d2e-1f2a3b4c5d6e";
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

beforeEach(async () => {
  await resetDb(ctx.db);
  await insertAdmin(ctx.db);
  app = ctx.makeApp();
  ({ cookie } = await login(app));
  api = adminClient(app, cookie);
});

/** Semua rute (bukan middleware) dengan awalan tertentu, parameter diisi nilai contoh. */
function routesUnder(prefix: string) {
  const seen = new Set<string>();
  return app.routes
    .filter((r) => r.method !== "ALL" && r.path.startsWith(prefix) && !r.path.endsWith("*"))
    .map((r) => ({ method: r.method, path: r.path.replace(/:[A-Za-z]+/g, UUID) }))
    .filter((r) => {
      const key = `${r.method} ${r.path}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function call(method: string, path: string, headers: Record<string, string> = {}) {
  return app.request(path, {
    method,
    headers: MUTATING.has(method) ? { "content-type": "application/json", ...headers } : headers,
    body: MUTATING.has(method) ? "{}" : undefined,
  });
}

async function pair(kind: "scanner" | "booth" | "buwuh" | "layar") {
  const created = await read<{ pairingCode: string; device: Device }>(
    await api.post("/devices", { name: `Perangkat ${kind}`, kind }),
  );
  const res = await app.request("/api/v1/device/pair", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [SYNC_VERSION_HEADER]: String(SYNC_PROTOCOL_VERSION),
    },
    body: JSON.stringify({ code: created.pairingCode, kind }),
  });
  expect(res.status).toBe(200);
  return { id: created.device.id, token: (await read<{ token: string }>(res)).token };
}

describe("rute admin", () => {
  it("daftar rute admin tidak kosong (penjaga tes ini sendiri)", () => {
    expect(routesUnder("/api/v1/admin/").length).toBeGreaterThan(100);
  });

  it("setiap rute admin menolak permintaan tanpa sesi dengan 401", async () => {
    const leaks: string[] = [];
    for (const r of routesUnder("/api/v1/admin/")) {
      const res = await call(r.method, r.path, { origin: ORIGIN });
      if (res.status !== 401) leaks.push(`${r.method} ${r.path} -> ${res.status}`);
    }
    expect(leaks).toEqual([]);
  });

  it("setiap rute admin menolak cookie sesi palsu", async () => {
    const leaks: string[] = [];
    for (const r of routesUnder("/api/v1/admin/").filter((x) => x.method === "GET")) {
      const res = await call(r.method, r.path, { cookie: "session=palsu", origin: ORIGIN });
      if (res.status !== 401) leaks.push(`${r.method} ${r.path} -> ${res.status}`);
    }
    expect(leaks).toEqual([]);
  });

  it("setiap rute admin yang mengubah data menolak Origin asing atau tanpa Origin (CSRF)", async () => {
    const leaks: string[] = [];
    for (const r of routesUnder("/api/v1/admin/").filter((x) => MUTATING.has(x.method))) {
      for (const origin of ["https://jahat.example", undefined]) {
        const res = await call(r.method, r.path, {
          cookie,
          ...(origin ? { origin } : {}),
        });
        if (res.status !== 403) leaks.push(`${r.method} ${r.path} (${origin}) -> ${res.status}`);
      }
    }
    expect(leaks).toEqual([]);
  });

  it("Origin yang mirip (awalan sama) tidak dianggap sah", async () => {
    for (const origin of [`${ORIGIN}.jahat.example`, `${ORIGIN}/`, "null"]) {
      const res = await call("POST", "/api/v1/admin/events", { cookie, origin });
      expect(res.status, origin).toBe(403);
    }
  });

  it("logout dan ganti sandi juga butuh Origin sah", async () => {
    for (const path of ["/api/v1/auth/logout", "/api/v1/auth/change-password"]) {
      const res = await call("POST", path, { cookie, origin: "https://jahat.example" });
      expect(res.status, path).toBe(403);
    }
    expect((await api.get("/home")).status).not.toBe(401);
  });
});

describe("rute perangkat", () => {
  const KIND_PREFIX = {
    scanner: "/api/v1/sync/",
    booth: "/api/v1/booth/",
    buwuh: "/api/v1/buwuh/",
    layar: "/api/v1/layar/",
  } as const;
  const syncHeader = { [SYNC_VERSION_HEADER]: String(SYNC_PROTOCOL_VERSION) };

  it("tanpa token atau dengan token palsu ditolak 401", async () => {
    const leaks: string[] = [];
    for (const prefix of Object.values(KIND_PREFIX)) {
      for (const r of routesUnder(prefix)) {
        for (const auth of [undefined, "Bearer palsu", "Basic abc", "Bearer "]) {
          const res = await call(r.method, r.path, {
            ...syncHeader,
            ...(auth ? { authorization: auth } : {}),
          });
          if (res.status !== 401) leaks.push(`${r.method} ${r.path} (${auth}) -> ${res.status}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("token perangkat jenis lain ditolak 403 di setiap rute", async () => {
    const tokens = {
      scanner: (await pair("scanner")).token,
      booth: (await pair("booth")).token,
      buwuh: (await pair("buwuh")).token,
      layar: (await pair("layar")).token,
    };
    const leaks: string[] = [];
    for (const [kind, prefix] of Object.entries(KIND_PREFIX)) {
      for (const r of routesUnder(prefix)) {
        for (const [other, token] of Object.entries(tokens)) {
          if (other === kind) continue;
          const res = await call(r.method, r.path, {
            ...syncHeader,
            authorization: `Bearer ${token}`,
          });
          if (res.status !== 403) leaks.push(`${other} -> ${r.method} ${r.path}: ${res.status}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("perangkat yang dicabut ditolak di semua jenis", async () => {
    for (const [kind, prefix] of Object.entries(KIND_PREFIX)) {
      const device = await pair(kind as keyof typeof KIND_PREFIX);
      expect((await api.post(`/devices/${device.id}/revoke`)).status).toBe(200);
      const route = routesUnder(prefix).find((r) => r.method === "GET");
      if (!route) continue;
      const res = await call(route.method, route.path, {
        ...syncHeader,
        authorization: `Bearer ${device.token}`,
      });
      expect(res.status, kind).toBe(401);
      expect(await read(res)).toMatchObject({ error: { code: "DEVICE_REVOKED" } });
    }
  });

  it("token sesi admin tidak berlaku sebagai token perangkat", async () => {
    const token = cookie.split("=")[1] as string;
    const res = await call("GET", "/api/v1/sync/snapshot?sinceRev=0&sinceSeq=0", {
      ...syncHeader,
      authorization: `Bearer ${token}`,
    });
    expect(res.status).toBe(401);
  });

  it("token perangkat tidak membuka rute admin", async () => {
    const { token } = await pair("scanner");
    const res = await app.request("/api/v1/admin/guests", {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(401);
  });
});

describe("tautan rahasia tanpa login", () => {
  const PAGES = ["tugas", "rundown", "moodboard", "vip"] as const;
  const wrong = "A".repeat(22);

  it("token salah 404, token format aneh 400, dan setelah 30 tebakan IP itu diblokir", async () => {
    for (const page of PAGES) {
      const fresh = ctx.makeApp();
      const malformed = await fresh.request(`/api/v1/public/${page}/..%2F..%2Fetc%2Fpasswd`);
      expect([400, 404], `${page} malformed`).toContain(malformed.status);
      for (let i = 0; i < 30; i++) {
        const res = await fresh.request(`/api/v1/public/${page}/${wrong}`);
        expect(res.status, `${page} tebakan ${i}`).toBe(404);
      }
      const blocked = await fresh.request(`/api/v1/public/${page}/${wrong}`);
      expect(blocked.status, `${page} diblokir`).toBe(429);
    }
  });

  it("tanpa TRUST_PROXY, header X-Client-Ip palsu tidak bisa melewati blokir", async () => {
    const fresh = ctx.makeApp();
    for (let i = 0; i < 30; i++) {
      await fresh.request(`/api/v1/public/vip/${wrong}`, {
        headers: { "x-client-ip": `10.0.0.${i}` },
      });
    }
    const res = await fresh.request(`/api/v1/public/vip/${wrong}`, {
      headers: { "x-client-ip": "10.9.9.9" },
    });
    expect(res.status).toBe(429);
  });

  it("token yang benar tetap diblokir dari IP yang sudah menebak 30 kali", async () => {
    const { token } = await read<{ token: string }>(await api.get("/vip"));
    const fresh = ctx.makeApp();
    for (let i = 0; i < 30; i++) await fresh.request(`/api/v1/public/vip/${wrong}`);
    expect((await fresh.request(`/api/v1/public/vip/${token}`)).status).toBe(429);
  });
});

describe("kode tamu", () => {
  async function addGuest() {
    const [guest] = await ctx.db
      .insert(guests)
      .values({
        displayName: "Bu Rahasia",
        code: "ABC234",
        phone: "6281234567890",
        instagram: "rahasia.ig",
      })
      .returning();
    return guest;
  }

  it("tebakan kode berulang diblokir per IP di semua rute berkode", async () => {
    const fresh = ctx.makeApp();
    for (let i = 0; i < WRONG_GUEST_CODES; i++) {
      expect((await fresh.request("/api/v1/public/ticket/ZZZZZZ")).status).toBe(404);
    }
    await addGuest();
    for (const path of ["/ticket/ABC234", "/gifts/ABC234", "/claims/ABC234"]) {
      expect((await fresh.request(`/api/v1/public${path}`)).status, path).toBe(429);
    }
  });

  it("nomor HP dan Instagram tamu tidak pernah keluar dari rute tanpa login", async () => {
    await addGuest();
    await api.put("/settings", { groomName: "Ramli", brideName: "Hasri" });
    await app.request("/api/v1/public/guestbook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: "ABC234", message: "Selamat ya" }),
    });
    const paths = [
      "/api/v1/public/ticket/ABC234",
      "/api/v1/public/gifts/ABC234",
      "/api/v1/public/claims/ABC234",
      "/api/v1/public/invitation",
      "/api/v1/public/guestbook?page=1&pageSize=20",
      "/api/v1/public/site",
    ];
    for (const path of paths) {
      const res = await app.request(path);
      expect(res.status, path).toBe(200);
      const text = await res.text();
      expect(text, path).not.toContain("6281234567890");
      expect(text, path).not.toContain("rahasia.ig");
    }
  });

  it("data tamu berkode tidak boleh di-cache (no-store)", async () => {
    await addGuest();
    for (const path of ["/ticket/ABC234", "/gifts/ABC234", "/claims/ABC234"]) {
      const res = await app.request(`/api/v1/public${path}`);
      expect(res.headers.get("cache-control"), path).toBe("no-store");
    }
  });

  it("rekening dan alamat kado tidak ada di undangan publik", async () => {
    await api.put("/settings", { groomName: "Ramli", brideName: "Hasri" });
    const created = await api.post("/invitation/gifts", {
      kind: "bank",
      provider: "BCA",
      accountName: "Ramli",
      accountNumber: "9876543210",
    });
    expect(created.status).toBeLessThan(300);
    const text = await (await app.request("/api/v1/public/invitation")).text();
    expect(text).not.toContain("9876543210");
  });
});

describe("media dan batas ukuran", () => {
  it("nama berkas media di luar daftar ditolak (tidak bisa keluar folder)", async () => {
    for (const file of ["..%2F..%2F.env", "large.png", "original.jpg", "voice.webm", "x"]) {
      const res = await app.request(`/media/${UUID}/${file}`);
      expect([400, 404], file).toContain(res.status);
    }
    expect((await app.request("/media/..%2F..%2Fetc/large.webp")).status).toBe(400);
  });

  it("body JSON di atas 4 MB ditolak 413 sebelum diproses, juga tanpa login", async () => {
    const big = JSON.stringify({ message: "x".repeat(5 * 1024 * 1024) });
    const res = await app.request("/api/v1/public/guestbook", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": String(big.length) },
      body: big,
    });
    expect(res.status).toBe(413);
  });

  it("pesan suara berisi HTML (bukan audio) ditolak", async () => {
    await ctx.db
      .insert(guests)
      .values({ displayName: "Tamu", code: "ABC234", phone: "6281234567890" });
    const form = new FormData();
    form.append("code", "ABC234");
    form.append("durationMs", "3000");
    form.append(
      "audio",
      new File(["<html><script>alert(1)</script></html>"], "a.webm", { type: "audio/webm" }),
    );
    const res = await app.request("/api/v1/public/voice", { method: "POST", body: form });
    expect(res.status).toBe(400);
  });
});

describe("ekspor data", () => {
  it("tidak memuat hash kata sandi, sesi, token perangkat, atau token tautan rahasia", async () => {
    await pair("scanner");
    await api.get("/vip");
    await api.get("/rundown");
    await api.get("/moodboard");
    const res = await api.get("/export/data.json");
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/passwordHash|password_hash|tokenHash|token_hash/);
    const vip = await read<{ token: string }>(await api.get("/vip"));
    const rundown = await read<{ token: string }>(await api.get("/rundown"));
    expect(text).not.toContain(vip.token);
    expect(text).not.toContain(rundown.token);
  });
});

describe("cookie sesi", () => {
  it("HttpOnly, SameSite, dan Path=/", async () => {
    const fresh = ctx.makeApp();
    const { res } = await login(fresh);
    const raw = res.headers.get("set-cookie") ?? "";
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=(Lax|Strict)/i);
    expect(raw).toMatch(/Path=\//i);
  });
});

describe("regresi temuan audit", () => {
  const LOGIN = "/api/v1/auth/login";
  const EMAIL = "ramli@example.com";
  const tally = (statuses: number[], code: number) => statuses.filter((s) => s === code).length;

  it("login serentak tetap dibatasi 5 percobaan per email", async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        post(app, LOGIN, { email: EMAIL, password: `salah-${i}` }),
      ),
    );
    const statuses = results.map((r) => r.status);
    expect(tally(statuses, 401)).toBeLessThanOrEqual(5);
    expect(tally(statuses, 429)).toBeGreaterThanOrEqual(7);
  });

  it("kata sandi benar di tengah serbuan tebakan serentak tidak lolos melewati batas", async () => {
    const passwords = [...Array.from({ length: 11 }, (_, i) => `salah-${i}`), PASSWORD];
    const results = await Promise.all(
      passwords.map((password) => post(app, LOGIN, { email: EMAIL, password })),
    );
    expect(results[11]?.status).toBe(429);
  });

  it("login berhasil berulang tidak menghabiskan jatah IP", async () => {
    for (let i = 0; i < 25; i++) expect((await login(app)).cookie).toBeTruthy();
  });

  it("pairing serentak dengan kode salah tetap dibatasi 10 per IP", async () => {
    const results = await Promise.all(
      Array.from({ length: 15 }, () =>
        app.request("/api/v1/device/pair", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [SYNC_VERSION_HEADER]: String(SYNC_PROTOCOL_VERSION),
          },
          body: JSON.stringify({ code: "ZZZZ-ZZZZ" }),
        }),
      ),
    );
    const statuses = results.map((r) => r.status);
    expect(tally(statuses, 401)).toBeLessThanOrEqual(10);
    expect(tally(statuses, 429)).toBeGreaterThanOrEqual(5);
  });

  it("pairing yang berhasil tidak menghabiskan jatah IP", async () => {
    for (let i = 0; i < 12; i++) expect((await pair("booth")).token).toBeTruthy();
  });

  it("snapshot delta tidak memuat kode tamu yang tidak diundang ke acara check-in", async () => {
    const ev = await api.post("/events", {
      slug: "resepsi",
      name: "Resepsi",
      startsAt: "2027-05-21T03:00:00Z",
      endsAt: "2027-05-21T07:00:00Z",
      checkinEnabled: true,
    });
    const event = (await read<{ event: { id: string } }>(ev)).event;
    const mk = async (body: Record<string, unknown>) =>
      (await read<{ guest: { id: string; code: string } }>(await api.post("/guests", body))).guest;
    const invited = await mk({ displayName: "Diundang", eventIds: [event.id] });
    const outsider = await mk({ displayName: "Tidak Diundang", usherNote: "rahasia" });
    const { token } = await pair("scanner");
    const snap = async (q: string) =>
      read<SnapshotResponse>(
        await app.request(`/api/v1/sync/snapshot${q}`, {
          headers: {
            authorization: `Bearer ${token}`,
            [SYNC_VERSION_HEADER]: String(SYNC_PROTOCOL_VERSION),
          },
        }),
      );
    const delta = await snap("?sinceRev=1&sinceSeq=0");
    const row = delta.guests.find((g) => g.id === outsider.id);
    expect(row).toMatchObject({ invited: false, code: null, displayName: "", usherNote: null });
    expect(JSON.stringify(delta)).not.toContain(outsider.code);
    expect(delta.guests.find((g) => g.id === invited.id)?.code).toBe(invited.code);
  });

  it("balasan buku tamu dibatasi per ucapan, saat menulis dan saat membaca", async () => {
    const [root] = await ctx.db
      .insert(guestbook)
      .values({ name: "Akar", message: "Selamat!" })
      .returning();
    if (!root) throw new Error("akar gagal");
    const reply = (i: number) => ({
      name: "Spam",
      message: `balasan ${i}`,
      parentId: root.id,
      createdAt: new Date(Date.now() + i),
    });
    await ctx.db.insert(guestbook).values(Array.from({ length: MAX_REPLIES }, (_, i) => reply(i)));
    const posted = await post(app, "/api/v1/public/guestbook", {
      name: "Spam",
      message: "lagi",
      parentId: root.id,
    });
    expect(posted.status).toBe(409);

    // Data lama yang sudah melebihi batas tetap dipotong saat dibaca (balasan terbaru).
    await ctx.db
      .insert(guestbook)
      .values(Array.from({ length: 20 }, (_, i) => reply(MAX_REPLIES + i)));
    const list = await read<{ items: { replies: { message: string }[] }[] }>(
      await app.request("/api/v1/public/guestbook?pageSize=1"),
    );
    const replies = list.items[0]?.replies ?? [];
    expect(replies).toHaveLength(MAX_REPLIES);
    expect(replies.at(-1)?.message).toBe(`balasan ${MAX_REPLIES + 19}`);
  });

  it("gambar yang dihapus tidak tersaji lagi walau folder-nya dipulihkan dari cadangan", async () => {
    const jpeg = await sharp({
      create: { width: 32, height: 32, channels: 3, background: { r: 200, g: 10, b: 10 } },
    })
      .jpeg()
      .toBuffer();
    const saved = await saveMedia(ctx.db, TEST_MEDIA_DIR, { buffer: jpeg, originalName: "x.jpg" });
    expect((await app.request(`/media/${saved.id}/large.jpg`)).status).toBe(200);

    const folder = join(TEST_MEDIA_DIR, saved.id);
    const backup = await mkdtemp(join(tmpdir(), "cadangan-"));
    await cp(folder, join(backup, saved.id), { recursive: true });
    await deleteMedia(ctx.db, TEST_MEDIA_DIR, saved.id);
    await cp(join(backup, saved.id), folder, { recursive: true });

    expect((await app.request(`/media/${saved.id}/large.jpg`)).status).toBe(404);
    expect(await sweepOrphanMedia(ctx.db, TEST_MEDIA_DIR, Date.now() + 2 * 60 * 60 * 1000)).toBe(1);
    await expect(stat(folder)).rejects.toThrow();
  });
});

describe("hardening", () => {
  it("ekspor CSV admin tidak boleh disimpan cache bersama", async () => {
    for (const path of [
      "/guests/export.csv",
      "/guests/template.csv",
      "/received-gifts/export.csv",
    ]) {
      const res = await api.get(path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("cache-control"), path).toBe("no-store");
    }
  });

  it("path berisi kode tamu, token, atau id foto disamarkan di log", () => {
    expect(redactPath("/u/ABC234/undangan")).toBe("/u/:rahasia/undangan");
    expect(redactPath("/foto/0190f4c2-6b1e-7a3c-9d2e-1f2a3b4c5d6e")).toBe("/foto/:rahasia");
    expect(redactPath("/api/v1/public/gifts/ABC234")).toBe("/api/v1/public/gifts/:rahasia");
    expect(redactPath("/api/v1/public/tugas/abcdefghijklmnopqrstuv")).toBe(
      "/api/v1/public/tugas/:rahasia",
    );
    expect(redactPath("/api/v1/public/invitation")).toBe("/api/v1/public/invitation");
    expect(redactPath("/api/v1/admin/guests")).toBe("/api/v1/admin/guests");
  });

  it("unggahan selain JPEG/PNG/WebP ditolak", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
    );
    await expect(
      saveMedia(ctx.db, TEST_MEDIA_DIR, { buffer: svg, originalName: "x.svg" }),
    ).rejects.toThrow();
  });

  it("pencarian hadiah memperlakukan % dan _ sebagai huruf biasa", async () => {
    const created = await api.post("/received-gifts", {
      giverName: "Budi",
      kind: "amplop",
      amount: 100_000,
    });
    expect(created.status).toBe(201);
    const search = async (q: string) =>
      (
        await read<{ items: unknown[] }>(
          await api.get(`/received-gifts?q=${encodeURIComponent(q)}`),
        )
      ).items;
    expect(await search("Bud")).toHaveLength(1);
    expect(await search("%")).toHaveLength(0);
    expect(await search("B_di")).toHaveLength(0);
  });
});
