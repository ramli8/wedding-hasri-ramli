import type {
  GuestListResponse,
  HomeResponse,
  RsvpListResponse,
  TicketResponse,
} from "@wedding/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { guestEvents, invitationOpens } from "../src/db/schema.js";
import { type adminClient, createTestContext, loggedInClient, login, post } from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

type Api = ReturnType<typeof adminClient>;
type App = ReturnType<typeof ctx.makeApp>;
type Created = { id: string; code: string };

let api: Api;
let app: App;
let event: { id: string };
let sari: Created;
let joko: Created;
let dewi: Created;

const read = async <T>(res: Response) => (await res.json()) as T;
const open = (code: string, headers: Record<string, string> = {}) =>
  post(app, "/api/v1/public/opened", { code }, headers);
const list = async (query = "") =>
  (await read<GuestListResponse>(await api.get(`/guests${query}`))).items;
const names = async (query: string) => (await list(query)).map((g) => g.displayName);
const openedAt = async (id: string) => (await list()).find((g) => g.id === id)?.openedAt;
const DAY = 86_400_000;
const sentDaysAgo = (id: string, days: number) =>
  ctx.db
    .update(guestEvents)
    .set({ sentAt: new Date(Date.now() - days * DAY), sentVia: "whatsapp" })
    .where(eq(guestEvents.guestId, id));

beforeEach(async () => {
  api = await loggedInClient(ctx);
  app = ctx.makeApp();
  event = (
    await read<{ event: { id: string } }>(
      await api.post("/events", {
        name: "Resepsi",
        startsAt: "2099-05-21T03:00:00Z",
        hasRsvp: true,
        checkinEnabled: true,
      }),
    )
  ).event;
  const mk = async (displayName: string) =>
    (
      await read<{ guest: Created }>(
        await api.post("/guests", { displayName, eventIds: [event.id] }),
      )
    ).guest;
  sari = await mk("Sari");
  joko = await mk("Joko");
  dewi = await mk("Dewi");
});

describe("undangan dibuka", () => {
  it("dicatat saat tamu membuka sampul; mengambil tiket saja tidak dihitung", async () => {
    await app.request(`/api/v1/public/ticket/${sari.code}`);
    expect(await openedAt(sari.id)).toBeNull();

    const res = await open(sari.code.toLowerCase());
    expect(res.status).toBe(200);
    expect(await read(res)).toEqual({ ok: true });
    expect(await openedAt(sari.id)).not.toBeNull();
    expect(await openedAt(joko.id)).toBeNull();
  });

  it("tidak dihitung bila yang membuka sedang masuk sebagai admin", async () => {
    const { cookie } = await login(app);
    expect((await open(sari.code, { cookie })).status).toBe(200);
    expect(await openedAt(sari.id)).toBeNull();
    // Cookie yang sudah tidak berlaku dianggap tamu biasa.
    expect((await open(sari.code, { cookie: "session=kedaluwarsa" })).status).toBe(200);
    expect(await openedAt(sari.id)).not.toBeNull();
  });

  it("membuka lagi memperbarui waktu terakhir, waktu pertama tetap", async () => {
    const old = new Date("2027-01-03T12:20:00Z");
    await ctx.db.insert(invitationOpens).values({ guestId: sari.id, firstAt: old, lastAt: old });
    await open(sari.code);
    const [row] = await ctx.db.select().from(invitationOpens);
    expect(row?.firstAt).toEqual(old);
    expect(row?.lastAt.getTime()).toBeGreaterThan(Date.now() - 60_000);

    // Dalam semenit yang sama tidak ditulis ulang.
    await open(sari.code);
    const [again] = await ctx.db.select().from(invitationOpens);
    expect(again?.lastAt).toEqual(row?.lastAt);
  });

  it("menolak kode asing dan kode cacat; waktunya tidak muncul di halaman tamu", async () => {
    expect((await open("ZZZZZZ")).status).toBe(404);
    expect((await open("abc")).status).toBe(400);
    await open(sari.code);
    const ticket = await read<TicketResponse>(
      await app.request(`/api/v1/public/ticket/${sari.code}`),
    );
    expect(JSON.stringify(ticket)).not.toContain("opened");
  });

  it("daftar tamu bisa disaring: terkirim tetapi belum dibuka, dan yang sudah lama", async () => {
    await sentDaysAgo(sari.id, 10);
    await sentDaysAgo(joko.id, 1);
    // Dewi belum dikirimi undangan, jadi tidak pernah masuk saringan ini.
    expect(await names("?unopened=all")).toEqual(["Joko", "Sari"]);
    expect(await names("?unopened=late")).toEqual(["Sari"]);

    await open(sari.code);
    expect(await names("?unopened=all")).toEqual(["Joko"]);
    expect(await names("?unopened=late")).toEqual([]);
  });

  it("Beranda merangkum yang terkirim, dibuka, dan lama belum dibuka, tanpa tamu terhapus", async () => {
    const summary = async () => (await read<HomeResponse>(await api.get("/home"))).invitations;
    expect(await summary()).toEqual({ sent: 0, opened: 0, late: 0 });

    await sentDaysAgo(sari.id, 10);
    await sentDaysAgo(joko.id, 4);
    await open(sari.code);
    await open(dewi.code); // dibuka tanpa ditandai terkirim: di luar hitungan
    expect(await summary()).toEqual({ sent: 2, opened: 1, late: 1 });

    // Dikirim ulang hari ini: tidak lagi dianggap lama.
    await sentDaysAgo(joko.id, 0);
    expect(await summary()).toEqual({ sent: 2, opened: 1, late: 0 });

    await api.delete(`/guests/${joko.id}`);
    expect(await summary()).toEqual({ sent: 1, opened: 1, late: 0 });
  });

  it("daftar RSVP memuat status terkirim dan waktu dibuka", async () => {
    await sentDaysAgo(sari.id, 1);
    await sentDaysAgo(joko.id, 1);
    await open(sari.code);
    const { items } = await read<RsvpListResponse>(await api.get("/rsvps"));
    const row = (id: string) => items.find((r) => r.guestId === id);
    expect(row(sari.id)).toMatchObject({ sent: true, openedAt: expect.any(String) });
    expect(row(joko.id)).toMatchObject({ sent: true, openedAt: null });
    expect(row(dewi.id)).toMatchObject({ sent: false, openedAt: null });
  });
});
