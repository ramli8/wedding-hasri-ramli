import {
  DEFAULT_DATE_TEMPLATE,
  DEFAULT_PORTION_CONFIG,
  type Event,
  type Group,
  type Guest,
  type GuestListResponse,
  type HomeResponse,
  type PanitiaResponse,
  type RsvpListResponse,
} from "@wedding/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  adminClient,
  createTestContext,
  insertAdmin,
  loggedInClient,
  login,
  PASSWORD,
} from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

let api: ReturnType<typeof adminClient>;
const read = async <T>(res: Response) => (await res.json()) as T;

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

async function makeEvent(name: string, startsAt: string, hasRsvp: boolean) {
  const res = await api.post("/events", { name, startsAt, hasRsvp });
  expect(res.status).toBe(201);
  return (await read<{ event: Event }>(res)).event;
}
async function makeGuest(displayName: string, groupId: string, contact = {}) {
  const res = await api.post("/guests", { displayName, groupId, ...contact });
  expect(res.status).toBe(201);
  return (await read<{ guest: Guest }>(res)).guest;
}
const names = async (query: string) =>
  (await read<GuestListResponse>(await api.get(`/guests?${query}`))).items.map(
    (g) => g.displayName,
  );
const sentToday = async (client = api) =>
  (await read<{ count: number }>(await client.get("/guests/sent-today"))).count;
const mark = (guest: Guest, body: Record<string, unknown>) =>
  api.post(`/guests/${guest.id}/sent`, body);

let akad: Event;
let resepsi: Event;
let ani: Guest;
let budi: Guest;

beforeEach(async () => {
  api = await loggedInClient(ctx);
  akad = await makeEvent("Akad", inDays(3), false);
  resepsi = await makeEvent("Resepsi", inDays(4), true);
  const group = (
    await read<{ group: Group }>(
      await api.post("/groups", { name: "Teman", eventIds: [akad.id, resepsi.id] }),
    )
  ).group;
  ani = await makeGuest("Ani", group.id, { phone: "0812-3456-7890" });
  budi = await makeGuest("Budi", group.id, { instagram: "budi" });
});

describe("antrean pesan", () => {
  it("kabar tanggal: hilang dari antrean setelah dikabari atau setelah menerima undangan", async () => {
    const queue = `eventId=${resepsi.id}&queue=tanggal`;
    expect(await names(queue)).toEqual(["Ani", "Budi"]);

    const res = await mark(ani, { eventId: resepsi.id, kind: "tanggal" });
    expect(res.status).toBe(200);
    // Kabar tanggal bukan undangan: status undangannya tidak berubah.
    expect((await read<{ guest: Guest }>(res)).guest.events.every((e) => !e.sentAt)).toBe(true);
    expect(await names(queue)).toEqual(["Budi"]);
    expect(await names(`eventId=${resepsi.id}&queue=undangan`)).toEqual(["Ani", "Budi"]);
    // Per acara: kabar tanggal akad belum dikirim.
    expect(await names(`eventId=${akad.id}&queue=tanggal`)).toEqual(["Ani", "Budi"]);

    await mark(ani, { eventId: resepsi.id, kind: "tanggal", sent: false });
    expect(await names(queue)).toEqual(["Ani", "Budi"]);

    await mark(budi, { eventId: akad.id, via: "instagram" });
    expect(await names(queue)).toEqual(["Ani"]);
  });

  it("jelang acara: hanya yang menjawab hadir; acara tanpa RSVP memakai yang sudah diundang", async () => {
    const queue = `eventId=${resepsi.id}&queue=jelang`;
    expect(await names(queue)).toEqual([]);
    await api.put("/rsvps", { guestId: ani.id, eventId: resepsi.id, status: "hadir" });
    await api.put("/rsvps", { guestId: budi.id, eventId: resepsi.id, status: "ragu" });
    expect(await names(queue)).toEqual(["Ani"]);
    await mark(ani, { eventId: resepsi.id, kind: "jelang" });
    expect(await names(queue)).toEqual([]);

    expect(await names(`eventId=${akad.id}&queue=jelang`)).toEqual([]);
    await mark(budi, { eventId: akad.id, via: "instagram" });
    expect(await names(`eventId=${akad.id}&queue=jelang`)).toEqual(["Budi"]);
  });

  it("menolak tamu yang tidak diundang ke acara itu dan jenis pesan ngawur", async () => {
    const lain = await makeEvent("Ngunduh mantu", inDays(20), false);
    expect((await mark(ani, { eventId: lain.id, kind: "tanggal" })).status).toBe(400);
    expect((await mark(ani, { eventId: resepsi.id, kind: "pengingat" })).status).toBe(400);
    expect((await api.get(`/guests?eventId=${resepsi.id}&queue=lain`)).status).toBe(400);
    expect(await sentToday()).toBe(0);
  });
});

describe("pesan WhatsApp hari ini", () => {
  it("menghitung semua jenis pesan lewat WhatsApp; yang dibatalkan tidak dihitung", async () => {
    expect(await sentToday()).toBe(0);
    await mark(ani, { eventId: resepsi.id, kind: "tanggal" });
    await mark(ani, { eventId: resepsi.id });
    await api.post(`/rsvps/${ani.id}/reminded`, { eventId: resepsi.id });
    // Kirim ulang tetap satu pesan lagi.
    await mark(ani, { eventId: resepsi.id });
    expect(await sentToday()).toBe(4);
    // Instagram dan yang hanya ditandai manual bukan pesan WhatsApp.
    await mark(budi, { eventId: resepsi.id, via: "instagram" });
    await mark(budi, { eventId: resepsi.id, via: "other" });
    expect(await sentToday()).toBe(4);

    await mark(ani, { eventId: resepsi.id, sent: false });
    await api.post(`/rsvps/${ani.id}/reminded`, { eventId: resepsi.id, reminded: false });
    expect(await sentToday()).toBe(1);
  });

  it("dihitung per admin dan mulai dari nol tiap hari", async () => {
    await mark(ani, { eventId: resepsi.id });
    await insertAdmin(ctx.db, { email: "hasri@example.com", name: "Hasri" });
    const app = ctx.makeApp();
    const other = adminClient(app, (await login(app, "hasri@example.com", PASSWORD)).cookie);
    expect(await sentToday(other)).toBe(0);
    expect(await sentToday()).toBe(1);

    await ctx.db.execute(sql`update guest_messages set sent_at = sent_at - interval '1 day'`);
    expect(await sentToday()).toBe(0);
    expect((await adminClient(app, "").get("/guests/sent-today")).status).toBe(401);
  });
});

describe("isi pesan per acara", () => {
  it("menyimpan kabar tanggal dan jelang acara terpisah; bawaan tidak disimpan", async () => {
    expect(resepsi).toMatchObject({ dateTemplate: "", upcomingTemplate: "" });
    const save = async (kind: string, body: string) =>
      (
        await read<{ event: Event }>(
          await api.put(`/events/${resepsi.id}/template`, { kind, body }),
        )
      ).event;
    expect(await save("tanggal", "Catat {tanggal}")).toMatchObject({
      dateTemplate: "Catat {tanggal}",
      upcomingTemplate: "",
      messageTemplate: "",
    });
    expect(await save("jelang", "Besok ya")).toMatchObject({
      dateTemplate: "Catat {tanggal}",
      upcomingTemplate: "Besok ya",
    });
    expect((await save("tanggal", DEFAULT_DATE_TEMPLATE)).dateTemplate).toBe("");
    const list = await read<{ items: Event[] }>(await api.get("/events"));
    expect(list.items.map((e) => e.upcomingTemplate)).toEqual(["", "Besok ya"]);
  });

  it("ikut kembali saat acara yang dihapus diurungkan", async () => {
    await api.put(`/events/${resepsi.id}/template`, { kind: "jelang", body: "Besok ya" });
    await mark(ani, { eventId: resepsi.id, kind: "tanggal" });
    const { undoId } = await read<{ undoId: string }>(await api.delete(`/events/${resepsi.id}`));
    expect((await api.post(`/undo/${undoId}`)).status).toBe(200);
    const back = await read<{ event: Event }>(await api.get(`/events/${resepsi.id}`));
    expect(back.event.upcomingTemplate).toBe("Besok ya");
    expect(await names(`eventId=${resepsi.id}&queue=tanggal`)).toEqual(["Budi"]);
  });
});

describe("Beranda menagih pesan jelang acara", () => {
  const upcoming = async () => (await read<HomeResponse>(await api.get("/home"))).upcoming;

  it("hanya acara dalam 7 hari dan tamu yang punya kontak", async () => {
    expect(await upcoming()).toEqual([]);
    await api.put("/rsvps", { guestId: ani.id, eventId: resepsi.id, status: "hadir" });
    await api.put("/rsvps", { guestId: budi.id, eventId: resepsi.id, status: "hadir" });
    expect(await upcoming()).toMatchObject([
      { eventId: resepsi.id, eventName: "Resepsi", count: 2 },
    ]);
    await mark(ani, { eventId: resepsi.id, kind: "jelang" });
    expect(await upcoming()).toMatchObject([{ count: 1 }]);
    await api.put(`/guests/${budi.id}`, { ...budi, instagram: "", groupId: budi.groupId });
    expect(await upcoming()).toEqual([]);

    await mark(ani, { eventId: resepsi.id, kind: "jelang", sent: false });
    expect(await upcoming()).toMatchObject([{ count: 1 }]);
    await api.put(`/events/${resepsi.id}`, {
      name: "Resepsi",
      startsAt: inDays(30),
      hasRsvp: true,
    });
    expect(await upcoming()).toEqual([]);
  });
});

describe("anggapan porsi", () => {
  it("bawaan sampai disimpan, lalu dipakai bersama; angka di luar batas ditolak", async () => {
    const portions = async () => (await read<RsvpListResponse>(await api.get("/rsvps"))).portions;
    expect(await portions()).toEqual(DEFAULT_PORTION_CONFIG);
    const next = { peoplePerGuest: 1.8, unansweredPercent: 70, extraPeople: 120 };
    expect((await api.put("/rsvps/portions", next)).status).toBe(200);
    expect(await portions()).toEqual(next);
    await api.put("/rsvps/portions", { ...next, extraPeople: 0 });
    expect(await portions()).toEqual({ ...next, extraPeople: 0 });
    for (const bad of [{ peoplePerGuest: 0 }, { unansweredPercent: 101 }, { extraPeople: -1 }]) {
      expect((await api.put("/rsvps/portions", { ...next, ...bad })).status).toBe(400);
    }
  });
});

describe("tugas siap pakai", () => {
  it("menambah banyak tugas sekaligus, semua atau tidak sama sekali", async () => {
    const tasks = [
      { title: "Pesan katering", dueOn: "2027-01-22" },
      { title: "Gladi bersih", note: "Pukul 15.00" },
    ];
    const res = await api.post("/panitia/tasks/bulk", { tasks });
    expect(res.status).toBe(201);
    expect(await read(res)).toEqual({ count: 2 });
    const list = await read<PanitiaResponse>(await api.get("/panitia"));
    expect(list.tasks.map((t) => [t.title, t.dueOn, t.note, t.doneAt])).toEqual([
      ["Pesan katering", "2027-01-22", null, null],
      ["Gladi bersih", null, "Pukul 15.00", null],
    ]);

    expect((await api.post("/panitia/tasks/bulk", { tasks: [] })).status).toBe(400);
    const bad = [{ title: "Baru" }, { title: "" }];
    expect((await api.post("/panitia/tasks/bulk", { tasks: bad })).status).toBe(400);
    expect((await read<PanitiaResponse>(await api.get("/panitia"))).tasks).toHaveLength(2);
  });
});
