import type { HomeResponse } from "@wedding/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { adminClient, createTestContext, loggedInClient } from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

type Api = ReturnType<typeof adminClient>;
let api: Api;
const read = async <T>(res: Response) => (await res.json()) as T;
const home = async () => read<HomeResponse>(await api.get("/home"));

beforeEach(async () => {
  api = await loggedInClient(ctx);
});

describe("beranda admin", () => {
  it("kosong: angka nol, tanpa RSVP dan check-in, dan tidak galat", async () => {
    expect(await home()).toMatchObject({
      events: [],
      guests: { total: 0, neverSent: 0 },
      rsvp: null,
      checkin: null,
      vendors: { due: [], unbooked: [], summary: { selectedCount: 0, overdueCount: 0 } },
      panitia: { total: 0, due: [] },
      gifts: { count: 0, notThanked: 0 },
      guestbookUnreplied: 0,
      coupleFilled: false,
    });
  });

  it("merangkum tamu, RSVP, check-in, vendor, hadiah, ucapan, dan profil mempelai", async () => {
    const event = (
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
    const mk = async (displayName: string, phone: string) =>
      (
        await read<{ guest: { id: string } }>(
          await api.post("/guests", { displayName, phone, eventIds: [event.id] }),
        )
      ).guest;
    const a = await mk("Pak Joko", "0812-3456-7890");
    await mk("Bu Tini", "0812-3456-7891");
    await mk("Mas Andi", "0812-3456-7892");
    await api.post(`/guests/${a.id}/sent`, { eventId: event.id, via: "whatsapp" });

    // Vendor terpilih yang terlambat.
    const cat = (
      await read<{ category: { id: string } }>(
        await api.post("/vendors/categories", { name: "Katering" }),
      )
    ).category;
    const vendor = (
      await read<{ vendor: { id: string } }>(
        await api.post("/vendors", {
          categoryId: cat.id,
          name: "Dapur Bunda",
          price: 10_000_000,
          dueOn: "2020-01-01",
        }),
      )
    ).vendor;
    await api.post(`/vendors/${vendor.id}/select`, { selected: true });
    await api.post("/received-gifts", { giverName: "Pak Joko", kind: "amplop", amount: 500_000 });
    await api.put("/invitation/couple/groom", { fullName: "Ramli" });

    const result = await home();
    expect(result.events).toEqual([{ name: "Resepsi", startsAt: "2027-05-21T03:00:00.000Z" }]);
    expect(result.guests).toEqual({ total: 3, neverSent: 2 });
    expect(result.rsvp).toMatchObject({ eventName: "Resepsi", invited: 3, belum: 3 });
    expect(result.checkin).toMatchObject({ eventName: "Resepsi", invited: 3, arrived: 0 });
    expect(result.vendors.summary).toMatchObject({ overdueCount: 1, contractTotal: 10_000_000 });
    expect(result.vendors.due).toEqual([
      expect.objectContaining({
        name: "Dapur Bunda",
        categoryName: "Katering",
        remaining: 10_000_000,
        state: "terlambat",
      }),
    ]);
    expect(result.gifts).toMatchObject({ count: 1, amplopTotal: 500_000, notThanked: 1 });
    expect(result.coupleFilled).toBe(false);

    await api.put("/invitation/couple/bride", { fullName: "Hasri" });
    expect((await home()).coupleFilled).toBe(true);
  });

  it("menyebut kategori vendor yang belum dipesan dan tugas panitia yang dekat tenggat", async () => {
    const category = async (name: string) =>
      (await read<{ category: { id: string } }>(await api.post("/vendors/categories", { name })))
        .category.id;
    await category("Gedung");
    const katering = await category("Katering");
    const { vendor } = await read<{ vendor: { id: string } }>(
      await api.post("/vendors", { categoryId: katering, name: "Dapur Bunda" }),
    );
    // Kandidat saja belum dihitung dipesan.
    expect((await home()).vendors.unbooked).toEqual(["Gedung", "Katering"]);
    await api.post(`/vendors/${vendor.id}/select`, { selected: true });
    expect((await home()).vendors.unbooked).toEqual(["Gedung"]);

    const day = (offset: number) =>
      new Date(Date.now() + 7 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);
    const task = async (title: string, dueOn: string | null) =>
      (await read<{ task: { id: string } }>(await api.post("/panitia/tasks", { title, dueOn })))
        .task.id;
    await task("Dua minggu lagi", day(14));
    await task("Masih jauh", day(15));
    await task("Tanpa tenggat", null);
    await task("Terlambat", day(-3));
    const done = await task("Sudah selesai", day(-1));
    await api.post(`/panitia/tasks/${done}/done`, { done: true });
    expect((await home()).panitia).toEqual({
      total: 5,
      due: [
        { title: "Terlambat", dueOn: day(-3) },
        { title: "Dua minggu lagi", dueOn: day(14) },
      ],
    });
  });

  it("merangkum tamu per pihak kelompok", async () => {
    const event = (
      await read<{ event: { id: string } }>(
        await api.post("/events", {
          slug: "resepsi",
          name: "Resepsi",
          startsAt: "2027-05-21T03:00:00Z",
          checkinEnabled: true,
          hasRsvp: true,
        }),
      )
    ).event;
    const group = async (name: string, side: string) =>
      (
        await read<{ group: { id: string } }>(
          await api.post("/groups", { name, side, eventIds: [event.id] }),
        )
      ).group;
    const hasri = await group("Teman Hasri", "bride");
    const ramli = await group("Teman Ramli", "groom");
    let n = 0;
    const guest = (groupId: string) =>
      api.post("/guests", { displayName: `Tamu ${++n}`, phone: `0812-3456-78${10 + n}`, groupId });
    await guest(hasri.id);
    await guest(hasri.id);
    await guest(ramli.id);

    // Tanpa kelompok "bersama", baris Bersama tidak ada.
    expect((await home()).sides).toEqual([
      { side: "bride", guests: 2, rsvpHadir: 0, arrived: 0 },
      { side: "groom", guests: 1, rsvpHadir: 0, arrived: 0 },
    ]);
  });

  it("tamu yang dihapus tidak dihitung, dan memerlukan login", async () => {
    const guest = (
      await read<{ guest: { id: string } }>(
        await api.post("/guests", { displayName: "Dihapus", phone: "0812-3456-7899" }),
      )
    ).guest;
    expect((await home()).guests.total).toBe(1);
    await api.delete(`/guests/${guest.id}`);
    expect((await home()).guests.total).toBe(0);
    expect((await adminClient(ctx.makeApp(), "").get("/home")).status).toBe(401);
  });
});
