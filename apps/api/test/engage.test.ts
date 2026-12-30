import type {
  AdminGuestbookEntry,
  Dashboard,
  GuestbookEntry,
  GuestListResponse,
  RsvpListResponse,
  TicketResponse,
} from "@wedding/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PUBLIC_REQUESTS_PER_MINUTE } from "../src/app.js";
import { WRONG_GUEST_CODES } from "../src/auth/rate-limit.js";
import { adminClient, createTestContext, loggedInClient } from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

type App = ReturnType<typeof ctx.makeApp>;
type Api = ReturnType<typeof adminClient>;

let api: Api;
let app: App;

const read = async <T>(res: Response) => (await res.json()) as T;

function publicCall(target: App, method: string, path: string, body?: unknown) {
  return target.request(`/api/v1/public${path}`, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const pub = {
  get: (path: string) => publicCall(app, "GET", path),
  post: (path: string, body: unknown) => publicCall(app, "POST", path, body),
};

async function createGuest(overrides: Record<string, unknown>) {
  const res = await api.post("/guests", { phone: "0812-3456-7890", ...overrides });
  expect(res.status).toBe(201);
  return (await read<{ guest: { id: string; code: string } }>(res)).guest;
}

// Jam sesi Surabaya di resepsi: 21 Mei 2027, 10.00–12.00 WIB.
const SESSION = { startsAt: "2027-05-21T03:00:00Z", endsAt: "2027-05-21T05:00:00Z" };

async function setup() {
  api = await loggedInClient(ctx);
  app = ctx.makeApp();

  await api.put("/settings", {
    groomName: "Ramli",
    brideName: "Hasri",
    publicBaseUrl: "https://contoh.com",
  });
  const akad = (
    await read<{ event: { id: string } }>(
      await api.post("/events", {
        slug: "akad",
        name: "Akad",
        startsAt: "2027-05-21T01:00:00Z",
        endsAt: "2027-05-21T02:00:00Z",
        venueName: "Masjid Raya",
      }),
    )
  ).event;
  const resepsi = (
    await read<{ event: { id: string } }>(
      await api.post("/events", {
        slug: "resepsi",
        name: "Resepsi",
        startsAt: "2027-05-21T03:00:00Z",
        endsAt: "2027-05-21T07:00:00Z",
        checkinEnabled: true,
        hasRsvp: true,
      }),
    )
  ).event;
  const group = (
    await read<{ group: { id: string } }>(
      await api.post("/groups", {
        name: "Surabaya",
        eventIds: [akad.id, resepsi.id],
        sessions: [{ eventId: resepsi.id, ...SESSION }],
      }),
    )
  ).group;

  const budi = await createGuest({
    displayName: "Bpk. Budi & Keluarga",
    isRombongan: true,
    groupId: group.id,
  });
  const sari = await createGuest({
    displayName: "Sari",
    phone: "0813-0000-0001",
    eventIds: [resepsi.id],
  });
  const outsider = await createGuest({
    displayName: "Hanya Akad",
    phone: "0813-0000-0002",
    eventIds: [akad.id],
  });
  return { akad, resepsi, group, budi, sari, outsider };
}

let world: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => {
  world = await setup();
});

describe("tiket publik", () => {
  it("memuat tamu, acara yang diundang, jam sesi kelompok, dan nama mempelai, tanpa HP", async () => {
    const res = await pub.get(`/ticket/${world.budi.code}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await read<TicketResponse>(res);

    expect(body.guest).toEqual({
      code: world.budi.code,
      displayName: "Bpk. Budi & Keluarga",
      isRombongan: true,
      groupName: "Surabaya",
    });
    expect(body.couple).toEqual({ groomName: "Ramli", brideName: "Hasri" });
    expect(body.events.map((e) => e.name)).toEqual(["Akad", "Resepsi"]);
    expect(body.events[0]).toMatchObject({
      venueName: "Masjid Raya",
      session: null,
      hasRsvp: false,
    });
    expect(body.events[1]).toMatchObject({
      checkinEnabled: true,
      hasRsvp: true,
      session: { startsAt: "2027-05-21T03:00:00.000Z", endsAt: "2027-05-21T05:00:00.000Z" },
      rsvp: null,
    });
    expect(JSON.stringify(body)).not.toMatch(/0812|phone|instagram/i);
  });

  it("hanya menampilkan acara yang diundang, dan menerima kode huruf kecil", async () => {
    const body = await read<TicketResponse>(
      await pub.get(`/ticket/${world.outsider.code.toLowerCase()}`),
    );
    expect(body.events.map((e) => e.name)).toEqual(["Akad"]);
  });

  it("404 untuk kode tak dikenal atau tamu yang sudah dihapus; 400 untuk kode cacat", async () => {
    expect((await pub.get("/ticket/ZZZZZZ")).status).toBe(404);
    expect((await pub.get("/ticket/abc")).status).toBe(400);
    await api.delete(`/guests/${world.sari.id}`);
    expect((await pub.get(`/ticket/${world.sari.code}`)).status).toBe(404);
  });

  it("memblokir IP yang menebak banyak kode salah (429), tanpa mengganggu IP lain", async () => {
    const attacker = ctx.makeApp();
    for (let i = 0; i < WRONG_GUEST_CODES; i++) {
      expect((await publicCall(attacker, "GET", "/ticket/ZZZZZZ")).status).toBe(404);
    }
    expect((await publicCall(attacker, "GET", "/ticket/ZZZZZZ")).status).toBe(429);
    // Bahkan kode yang benar ikut ditolak selama diblokir.
    expect((await publicCall(attacker, "GET", `/ticket/${world.sari.code}`)).status).toBe(429);
  });
});

describe("RSVP", () => {
  const rsvp = (code: string, eventId: string, extra: Record<string, unknown>) =>
    pub.post("/rsvp", { code, eventId, ...extra });

  it("tamu rombongan menyimpan jumlah orang; tamu biasa selalu 1; tidak hadir = 0", async () => {
    const { budi, sari, resepsi } = world;

    const group = await rsvp(budi.code, resepsi.id, { status: "hadir", pax: 4 });
    expect(group.status).toBe(200);
    expect(await read(group)).toEqual({ rsvp: { status: "hadir", pax: 4 } });

    const single = await rsvp(sari.code, resepsi.id, { status: "hadir", pax: 9 });
    expect(await read(single)).toEqual({ rsvp: { status: "hadir", pax: 1 } });

    const declined = await rsvp(budi.code, resepsi.id, { status: "tidak_hadir", pax: 4 });
    expect(await read(declined)).toEqual({ rsvp: { status: "tidak_hadir", pax: 0 } });
  });

  it("jawaban bisa diubah dan tampil di tiket", async () => {
    const { budi, resepsi } = world;
    await rsvp(budi.code, resepsi.id, { status: "ragu" });
    await rsvp(budi.code, resepsi.id, { status: "hadir", pax: 3 });

    const ticket = await read<TicketResponse>(await pub.get(`/ticket/${budi.code}`));
    expect(ticket.events.find((e) => e.id === resepsi.id)?.rsvp).toEqual({
      status: "hadir",
      pax: 3,
    });
  });

  it("menolak acara tanpa RSVP, acara yang tidak diundang, status ngawur, dan kode asing", async () => {
    const { budi, sari, akad, resepsi, outsider } = world;
    expect((await rsvp(budi.code, akad.id, { status: "hadir" })).status).toBe(400);
    expect((await rsvp(outsider.code, resepsi.id, { status: "hadir" })).status).toBe(400);
    expect((await rsvp(sari.code, resepsi.id, { status: "mungkin" })).status).toBe(400);
    expect((await rsvp("ZZZZZZ", resepsi.id, { status: "hadir" })).status).toBe(404);
    expect((await rsvp(budi.code, resepsi.id, { status: "hadir", pax: 0 })).status).toBe(400);
  });

  it("terbuka sampai sehari sebelum acara (WIB); di hari acara tamu ditolak, admin tetap bisa mencatat", async () => {
    const { budi, resepsi } = world;
    // Tanggal WIB, `days` hari dari hari ini, disimpan 00.00 WIB seperti formulir Acara.
    const moveEvent = async (days: number) => {
      const day = new Date(Date.now() + 7 * 3600_000 + days * 86_400_000);
      const startsAt = `${day.toISOString().slice(0, 10)}T00:00:00+07:00`;
      const res = await api.put(`/events/${resepsi.id}`, {
        name: "Resepsi",
        startsAt,
        checkinEnabled: true,
        hasRsvp: true,
      });
      expect(res.status).toBe(200);
    };

    await moveEvent(1);
    expect((await rsvp(budi.code, resepsi.id, { status: "hadir", pax: 4 })).status).toBe(200);

    await moveEvent(0);
    const late = await rsvp(budi.code, resepsi.id, { status: "tidak_hadir" });
    expect(late.status).toBe(409);
    expect(JSON.stringify(await read(late))).toContain("Konfirmasi kehadiran sudah ditutup");
    const ticket = await read<TicketResponse>(await pub.get(`/ticket/${budi.code}`));
    expect(ticket.events.find((e) => e.id === resepsi.id)?.rsvp).toEqual({
      status: "hadir",
      pax: 4,
    });

    const byAdmin = await api.put("/rsvps", {
      guestId: budi.id,
      eventId: resepsi.id,
      status: "hadir",
      pax: 3,
    });
    expect(await read(byAdmin)).toEqual({ rsvp: { status: "hadir", pax: 3 } });
  });

  it("membanjiri rute tamu dari satu IP dibatasi (429), rute admin tidak", async () => {
    const flooded = ctx.makeApp();
    for (let i = 0; i < PUBLIC_REQUESTS_PER_MINUTE; i++) {
      expect((await publicCall(flooded, "GET", "/invitation")).status).toBe(200);
    }
    const blocked = await publicCall(flooded, "GET", "/guestbook");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect((await flooded.request("/api/health")).status).toBe(200);
    // Admin dan HP penjaga di Wi-Fi yang sama tetap bisa masuk dan dipasang.
    const login = await flooded.request("/api/v1/auth/login", { method: "POST" });
    expect(login.status).not.toBe(429);
  });

  it("menolak body raksasa sebelum dibaca ke memori (413)", async () => {
    const res = await pub.post("/rsvp", {
      code: world.sari.code,
      eventId: world.resepsi.id,
      status: "hadir",
      sampah: "x".repeat(5 * 1024 * 1024),
    });
    expect(res.status).toBe(413);
  });

  it("membatasi jumlah kiriman per kode tamu, tidak per IP (CGNAT, Wi-Fi gedung)", async () => {
    const shared = ctx.makeApp();
    const send = (code: string) =>
      publicCall(shared, "POST", "/rsvp", {
        code,
        eventId: world.resepsi.id,
        status: "hadir",
      });
    for (let i = 0; i < 20; i++) expect((await send(world.sari.code)).status).toBe(200);
    expect((await send(world.sari.code)).status).toBe(429);
    // Tamu lain dari IP yang sama tetap bisa mengirim.
    expect((await send(world.budi.code)).status).toBe(200);
  });
});

describe("ucapan publik", () => {
  const post = (code: string, extra: Record<string, unknown>) =>
    pub.post("/guestbook", { code, ...extra });

  it("menyimpan ucapan dengan nama undangan bawaan atau nama pilihan sendiri", async () => {
    const a = await post(world.sari.code, { message: "  Selamat menempuh hidup baru!  " });
    expect(a.status).toBe(201);
    expect((await read<{ entry: GuestbookEntry }>(a)).entry).toMatchObject({
      name: "Sari",
      message: "Selamat menempuh hidup baru!",
      reply: null,
    });
    const b = await post(world.budi.code, { name: "Keluarga Budi", message: "Barakallah" });
    expect((await read<{ entry: GuestbookEntry }>(b)).entry.name).toBe("Keluarga Budi");
  });

  it("daftar publik terbaru dulu, berhalaman, menampilkan balasan, dan menyembunyikan yang disembunyikan", async () => {
    for (const message of ["satu", "dua", "tiga"]) {
      await post(world.sari.code, { message });
      await new Promise((r) => setTimeout(r, 5));
    }
    const all = await read<{ items: GuestbookEntry[]; total: number }>(await pub.get("/guestbook"));
    expect(all.items.map((e) => e.message)).toEqual(["tiga", "dua", "satu"]);
    expect(all.total).toBe(3);

    const page2 = await read<{ items: GuestbookEntry[] }>(
      await pub.get("/guestbook?page=2&pageSize=2"),
    );
    expect(page2.items.map((e) => e.message)).toEqual(["satu"]);

    const target = all.items[0] as GuestbookEntry;
    await api.post(`/guestbook/${target.id}/reply`, { reply: "Terima kasih!" });
    await api.post(`/guestbook/${all.items[1]?.id}/hide`, { hidden: true });

    const after = await read<{ items: GuestbookEntry[]; total: number }>(
      await pub.get("/guestbook"),
    );
    expect(after.total).toBe(2);
    expect(after.items.map((e) => e.message)).toEqual(["tiga", "satu"]);
    expect(after.items[0]).toMatchObject({ reply: "Terima kasih!" });
    expect(after.items[0]?.repliedAt).not.toBeNull();
  });

  it("tamu saling membalas: balasan tampil di bawah ucapan utamanya, tidak dihitung sebagai ucapan utama", async () => {
    type Thread = GuestbookEntry & { replies: GuestbookEntry[] };
    const root = (
      await read<{ entry: GuestbookEntry }>(await post(world.sari.code, { message: "utama" }))
    ).entry;
    const r1 = await post(world.budi.code, { message: "setuju", parentId: root.id });
    expect(r1.status).toBe(201);
    const reply1 = (await read<{ entry: GuestbookEntry }>(r1)).entry;
    expect(reply1.parentId).toBe(root.id);
    // Membalas sebuah balasan menempel ke ucapan utamanya (satu tingkat saja).
    const reply2 = (
      await read<{ entry: GuestbookEntry }>(
        await post(world.sari.code, { message: "terima kasih", parentId: reply1.id }),
      )
    ).entry;
    expect(reply2.parentId).toBe(root.id);

    const list = await read<{ items: Thread[]; total: number }>(await pub.get("/guestbook"));
    expect(list.total).toBe(1);
    expect(list.items[0]?.replies.map((r) => r.message)).toEqual(["setuju", "terima kasih"]);

    // Balasan yang disembunyikan hilang dari halaman tamu; ucapan utama yang disembunyikan tidak bisa dibalas.
    await api.post(`/guestbook/${reply1.id}/hide`, { hidden: true });
    const after = await read<{ items: Thread[] }>(await pub.get("/guestbook"));
    expect(after.items[0]?.replies.map((r) => r.message)).toEqual(["terima kasih"]);
    expect((await post(world.budi.code, { message: "x", parentId: reply1.id })).status).toBe(404);
    await api.post(`/guestbook/${root.id}/hide`, { hidden: true });
    expect((await post(world.budi.code, { message: "x", parentId: root.id })).status).toBe(404);
    expect(
      (
        await post(world.budi.code, {
          message: "x",
          parentId: "0190a0a0-0000-7000-8000-000000000000",
        })
      ).status,
    ).toBe(404);

    // Admin melihat balasan beserta nama yang dibalas; menghapus ucapan utama ikut menghapus balasannya.
    const admin = await read<{ items: AdminGuestbookEntry[] }>(await api.get("/guestbook"));
    expect(admin.items.find((e) => e.id === reply2.id)?.parentName).toBe("Sari");
    // Pencarian mencocokkan nama dan isi ucapan; tanda % dibaca apa adanya.
    const found = await read<{ items: AdminGuestbookEntry[] }>(
      await api.get(`/guestbook?q=${encodeURIComponent(root.message.slice(0, 6).toUpperCase())}`),
    );
    expect(found.items.map((e) => e.id)).toContain(root.id);
    expect((await read<{ total: number }>(await api.get("/guestbook?q=%25"))).total).toBe(0);
    expect((await api.delete(`/guestbook/${root.id}`)).status).toBe(200);
    expect((await read<{ total: number }>(await api.get("/guestbook"))).total).toBe(0);
  });

  it("pengunjung umum tanpa kode bisa mengirim ucapan bila mengisi nama, dibatasi per IP", async () => {
    expect((await pub.post("/guestbook", { message: "halo" })).status).toBe(400);
    expect((await pub.post("/guestbook", { name: "  ", message: "halo" })).status).toBe(400);
    const res = await pub.post("/guestbook", { name: "Teman SMP", message: "Selamat!" });
    expect(res.status).toBe(201);
    const entry = (await read<{ entry: GuestbookEntry }>(res)).entry;
    expect(entry.name).toBe("Teman SMP");
    const admin = await read<{ items: AdminGuestbookEntry[] }>(await api.get("/guestbook"));
    expect(admin.items.find((e) => e.id === entry.id)?.guestId).toBeNull();
    for (let i = 0; i < 9; i++) await pub.post("/guestbook", { name: "A", message: `m${i}` });
    expect((await pub.post("/guestbook", { name: "A", message: "lagi" })).status).toBe(429);
    // Tamu berkode tidak ikut terblokir oleh batas pengunjung umum.
    expect((await post(world.sari.code, { message: "tetap bisa" })).status).toBe(201);
  });

  it("menolak ucapan kosong, terlalu panjang, dan dari kode asing", async () => {
    expect((await post(world.sari.code, { message: "   " })).status).toBe(400);
    expect((await post(world.sari.code, { message: "x".repeat(501) })).status).toBe(400);
    expect((await post(world.sari.code, { message: "a", name: "n".repeat(81) })).status).toBe(400);
    expect((await post("ZZZZZZ", { message: "halo" })).status).toBe(404);
  });
});

describe("admin: RSVP", () => {
  it("merekap hadir, tidak hadir, belum pasti, dan belum menjawab dengan jumlah orang", async () => {
    const { budi, sari, resepsi } = world;
    await pub.post("/rsvp", { code: budi.code, eventId: resepsi.id, status: "hadir", pax: 4 });
    const spare = await createGuest({
      displayName: "Dewi",
      phone: "0813-0000-0003",
      eventIds: [resepsi.id],
    });
    await pub.post("/rsvp", { code: spare.code, eventId: resepsi.id, status: "tidak_hadir" });
    await pub.post("/rsvp", { code: sari.code, eventId: resepsi.id, status: "ragu" });
    await createGuest({ displayName: "Eko", phone: "0813-0000-0004", eventIds: [resepsi.id] });

    const res = await api.get("/rsvps");
    expect(res.status).toBe(200);
    const body = await read<RsvpListResponse>(res);
    expect(body.event).toEqual({
      id: resepsi.id,
      name: "Resepsi",
      startsAt: "2027-05-21T03:00:00.000Z",
    });
    expect(body.totals).toEqual({
      invited: 4,
      hadir: 1,
      hadirPax: 4,
      tidakHadir: 1,
      ragu: 1,
      belum: 1,
    });
    const budiRow = body.items.find((r) => r.guestId === budi.id);
    expect(budiRow).toMatchObject({
      displayName: "Bpk. Budi & Keluarga",
      groupName: "Surabaya",
      isRombongan: true,
      status: "hadir",
      pax: 4,
    });
    expect(body.items.find((r) => r.displayName === "Eko")).toMatchObject({
      status: null,
      pax: null,
      submittedAt: null,
    });
  });

  it("admin mencatat jawaban atas nama tamu dengan aturan yang sama seperti halaman tamu", async () => {
    const { budi, sari, outsider, akad, resepsi } = world;
    const record = (body: Record<string, unknown>) => api.put("/rsvps", body);

    const group = await record({ guestId: budi.id, eventId: resepsi.id, status: "hadir", pax: 4 });
    expect(group.status).toBe(200);
    expect(await read(group)).toEqual({ rsvp: { status: "hadir", pax: 4 } });
    const single = await record({ guestId: sari.id, eventId: resepsi.id, status: "hadir", pax: 9 });
    expect(await read(single)).toEqual({ rsvp: { status: "hadir", pax: 1 } });

    // Terlihat sama seperti tamu yang menjawab sendiri: di rekap admin dan di tiket tamu.
    const body = await read<RsvpListResponse>(await api.get(`/rsvps?eventId=${resepsi.id}`));
    expect(body.totals).toMatchObject({ hadir: 2, hadirPax: 5 });
    expect(body.items.find((r) => r.guestId === budi.id)?.submittedAt).not.toBeNull();
    const ticket = await read<TicketResponse>(await pub.get(`/ticket/${budi.code}`));
    expect(ticket.events.find((e) => e.id === resepsi.id)?.rsvp).toEqual({
      status: "hadir",
      pax: 4,
    });

    const declined = await record({ guestId: budi.id, eventId: resepsi.id, status: "tidak_hadir" });
    expect(await read(declined)).toEqual({ rsvp: { status: "tidak_hadir", pax: 0 } });

    // Acara tanpa RSVP, tamu tidak diundang, status/pax tidak sah, tamu tidak ada atau dihapus.
    const akadRes = await record({ guestId: budi.id, eventId: akad.id, status: "hadir" });
    expect(akadRes.status).toBe(400);
    expect(JSON.stringify(await read(akadRes))).toContain("tidak memakai konfirmasi kehadiran");
    const notInvited = await record({ guestId: outsider.id, eventId: resepsi.id, status: "hadir" });
    expect(notInvited.status).toBe(400);
    expect(JSON.stringify(await read(notInvited))).toContain("Tamu tidak diundang");
    expect(
      (await record({ guestId: sari.id, eventId: resepsi.id, status: "mungkin" })).status,
    ).toBe(400);
    expect(
      (await record({ guestId: budi.id, eventId: resepsi.id, status: "hadir", pax: 0 })).status,
    ).toBe(400);
    expect(
      (await record({ guestId: crypto.randomUUID(), eventId: resepsi.id, status: "hadir" })).status,
    ).toBe(404);
    await api.delete(`/guests/${sari.id}`);
    expect((await record({ guestId: sari.id, eventId: resepsi.id, status: "ragu" })).status).toBe(
      404,
    );
    expect(
      (await adminClient(app, "").put("/rsvps", { guestId: budi.id, eventId: resepsi.id })).status,
    ).toBe(401);
  });

  it("tamu yang dihapus tidak ikut dihitung", async () => {
    await pub.post("/rsvp", {
      code: world.sari.code,
      eventId: world.resepsi.id,
      status: "hadir",
    });
    await api.delete(`/guests/${world.sari.id}`);
    const body = await read<RsvpListResponse>(await api.get(`/rsvps?eventId=${world.resepsi.id}`));
    expect(body.totals).toMatchObject({ invited: 1, hadir: 0, hadirPax: 0 });
  });

  it("409 bila tidak ada acara dengan RSVP; dan memerlukan login", async () => {
    await api.put(`/events/${world.resepsi.id}`, {
      slug: "resepsi",
      name: "Resepsi",
      hasRsvp: false,
    });
    expect((await api.get("/rsvps")).status).toBe(409);
    expect((await adminClient(app, "").get("/rsvps")).status).toBe(401);
  });

  it("dashboard check-in memuat jumlah orang RSVP hadir, atau null tanpa RSVP", async () => {
    await pub.post("/rsvp", {
      code: world.budi.code,
      eventId: world.resepsi.id,
      status: "hadir",
      pax: 5,
    });
    const withRsvp = await read<Dashboard>(await api.get("/checkins/dashboard"));
    expect(withRsvp.totals.rsvpPax).toBe(5);

    await api.put(`/events/${world.resepsi.id}`, {
      slug: "resepsi",
      name: "Resepsi",
      checkinEnabled: true,
      hasRsvp: false,
    });
    const without = await read<Dashboard>(await api.get("/checkins/dashboard"));
    expect(without.totals.rsvpPax).toBeNull();
  });
});

describe("admin: ucapan", () => {
  async function seed() {
    const ids: string[] = [];
    for (const message of ["pertama", "kedua"]) {
      const res = await pub.post("/guestbook", { code: world.sari.code, message });
      ids.push((await read<{ entry: GuestbookEntry }>(res)).entry.id);
      await new Promise((r) => setTimeout(r, 5));
    }
    return ids as [string, string];
  }

  it("daftar admin memuat yang disembunyikan dan bisa difilter", async () => {
    const [first] = await seed();
    await api.post(`/guestbook/${first}/hide`, { hidden: true });

    const all = await read<{ items: AdminGuestbookEntry[]; total: number }>(
      await api.get("/guestbook"),
    );
    expect(all.total).toBe(2);
    expect(all.items.map((e) => [e.message, e.isHidden])).toEqual([
      ["kedua", false],
      ["pertama", true],
    ]);
    expect(all.items[0]?.guestId).toBe(world.sari.id);

    const hidden = await read<{ items: AdminGuestbookEntry[] }>(
      await api.get("/guestbook?hidden=true"),
    );
    expect(hidden.items.map((e) => e.message)).toEqual(["pertama"]);
    const shown = await read<{ items: AdminGuestbookEntry[] }>(
      await api.get("/guestbook?hidden=false"),
    );
    expect(shown.items.map((e) => e.message)).toEqual(["kedua"]);
  });

  it("membalas, mengubah, dan menghapus balasan; menyembunyikan dan menampilkan lagi", async () => {
    const [first] = await seed();

    const replied = await read<{ entry: AdminGuestbookEntry }>(
      await api.post(`/guestbook/${first}/reply`, { reply: "  Terima kasih ya  " }),
    );
    expect(replied.entry.reply).toBe("Terima kasih ya");
    expect(replied.entry.repliedAt).not.toBeNull();

    const cleared = await read<{ entry: AdminGuestbookEntry }>(
      await api.post(`/guestbook/${first}/reply`, { reply: "" }),
    );
    expect(cleared.entry).toMatchObject({ reply: null, repliedAt: null });

    const hidden = await read<{ entry: AdminGuestbookEntry }>(
      await api.post(`/guestbook/${first}/hide`, { hidden: true }),
    );
    expect(hidden.entry.isHidden).toBe(true);
    const shown = await read<{ entry: AdminGuestbookEntry }>(
      await api.post(`/guestbook/${first}/hide`, { hidden: false }),
    );
    expect(shown.entry.isHidden).toBe(false);
  });

  it("menghapus ucapan, 404 untuk yang tidak ada, dan memerlukan login", async () => {
    const [first] = await seed();
    expect((await api.delete(`/guestbook/${first}`)).status).toBe(200);
    expect((await api.delete(`/guestbook/${first}`)).status).toBe(404);
    expect((await api.post(`/guestbook/${first}/hide`, { hidden: true })).status).toBe(404);
    expect((await adminClient(app, "").get("/guestbook")).status).toBe(401);
    const left = await read<{ total: number }>(await api.get("/guestbook"));
    expect(left.total).toBe(1);
  });
});

describe("wishlist: tamu memilih hadiah", () => {
  type WishView = {
    id: string;
    quantity: number;
    claimed: number;
    isFulfilled: boolean;
  };
  type AdminWishView = WishView & {
    claims: {
      guestId: string;
      guestName: string;
      quantity: number;
      receivedGiftId: string | null;
    }[];
  };

  const addWish = async (body: Record<string, unknown>) =>
    (await read<{ item: AdminWishView }>(await api.post("/invitation/wishes", body))).item;
  const claim = (code: string, wishId: string, quantity: number) =>
    pub.post("/claims", { code, wishId, quantity });
  const publicWish = async (id: string) =>
    (await read<{ wishes: WishView[] }>(await pub.get(`/gifts/${world.budi.code}`))).wishes.find(
      (w) => w.id === id,
    ) as WishView;

  it("memilih, mengubah jumlah, dan melepas; hasilnya tampil ke semua orang", async () => {
    const gelas = await addWish({ name: "Gelas", quantity: 5 });

    const first = await claim(world.sari.code, gelas.id, 2);
    expect(first.status).toBe(200);
    expect(await read<{ wish: WishView; mine: number }>(first)).toMatchObject({
      mine: 2,
      wish: { claimed: 2, isFulfilled: false },
    });
    await claim(world.budi.code, gelas.id, 3);
    expect((await publicWish(gelas.id)).claimed).toBe(5);

    // Sari menambah ke 2 -> 2 (tetap), lalu 3 gagal karena hanya sisa 2 untuk Sari.
    expect((await claim(world.sari.code, gelas.id, 3)).status).toBe(409);
    const full = await claim(world.sari.code, gelas.id, 2);
    expect(full.status).toBe(200);

    const mine = await read<{ claims: { wishId: string; quantity: number }[] }>(
      await pub.get(`/claims/${world.sari.code}`),
    );
    expect(mine.claims).toEqual([{ wishId: gelas.id, quantity: 2 }]);

    const release = await claim(world.sari.code, gelas.id, 0);
    expect((await read<{ mine: number }>(release)).mine).toBe(0);
    expect((await publicWish(gelas.id)).claimed).toBe(3);
  });

  it("tidak melebihi sisa, walau dua tamu memilih unit terakhir bersamaan", async () => {
    const mixer = await addWish({ name: "Mixer", quantity: 1 });
    const results = await Promise.all([
      claim(world.sari.code, mixer.id, 1),
      claim(world.budi.code, mixer.id, 1),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const after = await publicWish(mixer.id);
    expect(after).toMatchObject({ claimed: 1, isFulfilled: true });
    expect((await claim(world.outsider.code, mixer.id, 1)).status).toBe(409);
  });

  it("admin melihat siapa yang memilih, bisa melepas pilihan, dan tidak bisa memangkas kuota di bawahnya", async () => {
    const blender = await addWish({ name: "Blender", quantity: 3 });
    await claim(world.sari.code, blender.id, 2);

    const listed = await read<{ items: AdminWishView[] }>(await api.get("/invitation/wishes"));
    expect(listed.items[0]?.claims).toEqual([
      { guestId: world.sari.id, guestName: "Sari", quantity: 2, receivedGiftId: null },
    ]);
    // Respons publik tidak memuat nama pemilih.
    expect(JSON.stringify(await (await pub.get(`/gifts/${world.budi.code}`)).json())).not.toContain(
      "Sari",
    );

    const shrink = await api.put(`/invitation/wishes/${blender.id}`, {
      name: "Blender",
      quantity: 1,
    });
    expect(shrink.status).toBe(409);

    const removed = await api.delete(`/invitation/wishes/${blender.id}/claims/${world.sari.id}`);
    expect(removed.status).toBe(200);
    expect((await read<{ item: AdminWishView }>(removed)).item.claimed).toBe(0);
    expect(
      (await api.delete(`/invitation/wishes/${blender.id}/claims/${world.sari.id}`)).status,
    ).toBe(404);
  });

  it("menolak kode asing, hadiah tak dikenal, jumlah tak wajar, dan memerlukan kode untuk melihat pilihan", async () => {
    const piring = await addWish({ name: "Piring", quantity: 2 });
    expect((await claim("ZZZZZZ", piring.id, 1)).status).toBe(404);
    expect((await claim(world.sari.code, "00000000-0000-4000-8000-000000000000", 1)).status).toBe(
      404,
    );
    expect((await claim(world.sari.code, piring.id, -1)).status).toBe(400);
    expect((await claim(world.sari.code, piring.id, 3)).status).toBe(409);
    expect((await pub.get("/claims/ZZZZZZ")).status).toBe(404);
  });

  it("barang yang diterima dicatat sebagai hadiah masuk atas nama tamu, sekali saja", async () => {
    const gelas = await addWish({ name: "Gelas", quantity: 6 });
    await claim(world.sari.code, gelas.id, 2);
    const path = `/invitation/wishes/${gelas.id}/claims/${world.sari.id}/received`;

    const res = await api.post(path, {});
    expect(res.status).toBe(200);
    const after = (await read<{ item: AdminWishView }>(res)).item;
    expect(after.claims[0]?.receivedGiftId).toBeTruthy();
    // Pilihan tetap dihitung: barang masih terpenuhi.
    expect(after.claimed).toBe(2);

    type Gift = {
      id: string;
      guestId: string | null;
      giverName: string;
      kind: string;
      itemDescription: string | null;
      amount: number | null;
      recordedBy: string | null;
    };
    const gifts = (await read<{ items: Gift[] }>(await api.get("/received-gifts"))).items;
    expect(gifts).toHaveLength(1);
    expect(gifts[0]).toMatchObject({
      id: after.claims[0]?.receivedGiftId,
      guestId: world.sari.id,
      giverName: "Sari",
      kind: "barang",
      itemDescription: "Gelas × 2",
      amount: null,
    });
    expect(gifts[0]?.recordedBy).toBeTruthy();

    // Kedua kalinya ditolak dan tidak menggandakan catatan.
    expect((await api.post(path, {})).status).toBe(409);
    expect((await read<{ items: Gift[] }>(await api.get("/received-gifts"))).items).toHaveLength(1);

    // Tamu tidak bisa lagi mengubah atau melepas barang yang sudah diterima.
    expect((await claim(world.sari.code, gelas.id, 0)).status).toBe(409);
    expect((await claim(world.sari.code, gelas.id, 5)).status).toBe(409);
    expect(
      (await read<{ claims: { quantity: number }[] }>(await pub.get(`/claims/${world.sari.code}`)))
        .claims[0]?.quantity,
    ).toBe(2);

    // Menghapus catatan hadiah membuka kembali kemungkinan mencatat ulang.
    await api.delete(`/received-gifts/${gifts[0]?.id}`);
    const reopened = (await read<{ items: AdminWishView[] }>(await api.get("/invitation/wishes")))
      .items;
    expect(reopened[0]?.claims[0]?.receivedGiftId).toBeNull();
    expect((await api.post(path, {})).status).toBe(200);
  });

  it("mencatat barang diterima menolak pilihan yang tidak ada dan memerlukan login", async () => {
    const piring = await addWish({ name: "Piring", quantity: 2 });
    const ghost = `/invitation/wishes/${piring.id}/claims/${world.sari.id}/received`;
    expect((await api.post(ghost, {})).status).toBe(404);
    await claim(world.sari.code, piring.id, 1);
    const anonymous = adminClient(ctx.makeApp(), "");
    expect((await anonymous.post(ghost, {})).status).toBe(401);
  });

  it("pilihan ikut terhapus bersama hadiahnya", async () => {
    const sendok = await addWish({ name: "Sendok", quantity: 2 });
    await claim(world.sari.code, sendok.id, 1);
    expect((await api.delete(`/invitation/wishes/${sendok.id}`)).status).toBe(200);
    expect(
      (await read<{ claims: unknown[] }>(await pub.get(`/claims/${world.sari.code}`))).claims,
    ).toEqual([]);
  });
});

describe("pengingat RSVP", () => {
  type Row = {
    guestId: string;
    status: string | null;
    code: string | null;
    phone: string | null;
    remindedAt: string | null;
  };
  const rows = async () =>
    (await read<{ items: Row[] }>(await api.get(`/rsvps?eventId=${world.resepsi.id}`))).items;
  const rowOf = async (guestId: string) => (await rows()).find((r) => r.guestId === guestId);

  it("daftar RSVP memuat kontak dan penanda pengingat, lalu bisa ditandai dan dibatalkan", async () => {
    const before = await rowOf(world.sari.id);
    expect(before).toMatchObject({ status: null, code: world.sari.code, remindedAt: null });
    expect(before?.phone).toBeTruthy();

    const mark = await api.post(`/rsvps/${world.sari.id}/reminded`, { eventId: world.resepsi.id });
    expect(mark.status).toBe(200);
    expect((await rowOf(world.sari.id))?.remindedAt).not.toBeNull();
    // Tamu lain tidak ikut tertandai.
    expect((await rowOf(world.budi.id))?.remindedAt).toBeNull();

    await api.post(`/rsvps/${world.sari.id}/reminded`, {
      eventId: world.resepsi.id,
      reminded: false,
    });
    expect((await rowOf(world.sari.id))?.remindedAt).toBeNull();
  });

  it("menolak tamu yang tidak diundang ke acara itu, id ngawur, dan akses tanpa login", async () => {
    const notInvited = await api.post(`/rsvps/${world.outsider.id}/reminded`, {
      eventId: world.resepsi.id,
    });
    expect(notInvited.status).toBe(400);
    expect(
      (await api.post("/rsvps/bukan-uuid/reminded", { eventId: world.resepsi.id })).status,
    ).toBe(400);
    const anonymous = adminClient(ctx.makeApp(), "");
    expect(
      (await anonymous.post(`/rsvps/${world.sari.id}/reminded`, { eventId: world.resepsi.id }))
        .status,
    ).toBe(401);
  });

  it("kontak dan penanda pengingat tidak pernah muncul di halaman tamu", async () => {
    await api.post(`/rsvps/${world.sari.id}/reminded`, { eventId: world.resepsi.id });
    const ticket = JSON.stringify(await (await pub.get(`/ticket/${world.sari.code}`)).json());
    expect(ticket).not.toContain("remindedAt");
    expect(ticket).not.toContain("0813");
  });
});

describe("tab daftar tamu", () => {
  type List = GuestListResponse;
  const list = async (query = "") => read<List>(await api.get(`/guests${query}`));
  const names = async (tab: string) =>
    (await list(`?tab=${tab}`)).items.map((guest) => guest.displayName);
  const sent = (id: string, eventId: string) => api.post(`/guests/${id}/sent`, { eventId });
  const answer = (id: string, body: Record<string, unknown>) =>
    api.put("/rsvps", { guestId: id, eventId: world.resepsi.id, ...body });

  it("membagi tamu menurut undangan terkirim dan jawabannya, dengan jumlah tiap tab", async () => {
    const { budi, sari, outsider, akad, resepsi } = world;
    expect(await names("belum_dikirim")).toEqual(["Bpk. Budi & Keluarga", "Hanya Akad", "Sari"]);

    await sent(outsider.id, akad.id);
    await sent(sari.id, resepsi.id);
    // Menjawab tanpa ditandai terkirim: tautannya jelas sudah diterima.
    await answer(budi.id, { status: "hadir", pax: 4 });

    const all = await list();
    expect(all.rsvpEvent).toMatchObject({ id: resepsi.id, name: "Resepsi" });
    expect(all.counts).toEqual({
      semua: 3,
      belum_dikirim: 0,
      belum_jawab: 1,
      hadir: 1,
      ragu: 0,
      tidak_hadir: 0,
    });
    expect(await names("belum_jawab")).toEqual(["Sari"]);
    const [guest] = (await list("?tab=hadir")).items;
    expect(guest?.events.find((e) => e.eventId === resepsi.id)?.rsvp).toMatchObject({
      status: "hadir",
      pax: 4,
    });
    // Saringan lain ikut menyempitkan jumlah tab.
    expect((await list("?q=sari&tab=hadir")).counts).toMatchObject({ semua: 1, hadir: 0 });
  });

  it("menghapus jawaban mengembalikan tamu ke belum jawab, dan bisa diurungkan", async () => {
    const { sari, resepsi } = world;
    await sent(sari.id, resepsi.id);
    await answer(sari.id, { status: "ragu" });
    expect(await names("ragu")).toEqual(["Sari"]);

    const path = `/rsvps/${sari.id}/${resepsi.id}`;
    const { undoId } = await read<{ undoId: string }>(await api.delete(path));
    expect(await names("belum_jawab")).toEqual(["Sari"]);
    expect((await api.delete(path)).status).toBe(404);

    expect((await api.post(`/undo/${undoId}`)).status).toBe(200);
    expect(await names("ragu")).toEqual(["Sari"]);
  });

  it("tanpa acara RSVP, tab jawaban kosong dan acaranya null", async () => {
    await api.put(`/events/${world.resepsi.id}`, { name: "Resepsi", hasRsvp: false });
    const body = await list("?tab=hadir");
    expect(body.rsvpEvent).toBeNull();
    expect(body.items).toEqual([]);
    expect(body.counts).toMatchObject({ semua: 3, hadir: 0, belum_jawab: 0 });
  });
});
