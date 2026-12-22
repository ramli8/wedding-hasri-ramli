import { daysUntil, type HomeResponse, isRsvpClosed } from "@wedding/shared";
import { describe, expect, it } from "vitest";
import { buildTasks, phaseOf } from "../pages/home-page.js";
import { rsvpDeadlineText } from "../pages/rsvp-page.js";

const base: HomeResponse = {
  eventDate: "2027-05-21T03:00:00.000Z",
  guests: { total: 10, neverSent: 0 },
  invitations: { sent: 0, opened: 0, late: 0 },
  sides: [],
  rsvp: null,
  checkin: null,
  vendors: {
    summary: {
      selectedCount: 0,
      categoryCount: 0,
      contractTotal: 0,
      paidTotal: 0,
      remaining: 0,
      overdueCount: 0,
      dueSoonCount: 0,
    },
    due: [],
  },
  gifts: { count: 0, amplopTotal: 0, transferTotal: 0, barangCount: 0, notThanked: 0 },
  buwuh: { count: 0, amountTotal: 0, goods: [] },
  devices: { active: 0, online: 0, pending: 0 },
  guestbookUnreplied: 0,
  coupleFilled: true,
};

const rsvp: NonNullable<HomeResponse["rsvp"]> = {
  eventName: "R",
  startsAt: "2027-05-20T17:00:00.000Z", // 21 Mei 00.00 WIB, seperti yang disimpan formulir Acara
  invited: 10,
  hadir: 3,
  hadirPax: 5,
  tidakHadir: 0,
  ragu: 0,
  belum: 7,
};

describe("daysUntil", () => {
  it("menghitung selisih hari menurut tanggal WIB", () => {
    const now = Date.parse("2027-05-20T20:00:00Z"); // 21 Mei 03.00 WIB
    expect(daysUntil("2027-05-21T03:00:00Z", now)).toBe(0);
    expect(daysUntil("2027-05-21T03:00:00Z", Date.parse("2027-05-20T10:00:00Z"))).toBe(1);
    expect(daysUntil("2027-05-21T03:00:00Z", Date.parse("2027-05-11T05:00:00Z"))).toBe(10);
    expect(daysUntil("2027-05-21T03:00:00Z", Date.parse("2027-05-22T05:00:00Z"))).toBe(-1);
  });
});

describe("buildTasks", () => {
  it("kosong bila tidak ada yang perlu dikerjakan", () => {
    expect(buildTasks(base)).toEqual([]);
  });

  it("hanya memuat yang jumlahnya lebih dari nol, yang mendesak di depan", () => {
    const tasks = buildTasks(
      {
        ...base,
        guests: { total: 10, neverSent: 4 },
        rsvp,
        checkin: { eventName: "R", invited: 10, arrived: 0, needsReview: 2 },
        guestbookUnreplied: 1,
        vendors: {
          ...base.vendors,
          summary: { ...base.vendors.summary, overdueCount: 1, dueSoonCount: 2 },
        },
      },
      Date.parse("2027-05-01T00:00:00Z"),
    );
    expect(tasks.map((t) => t.key)).toEqual([
      "overdue",
      "review",
      "unsent",
      "rsvp",
      "due-soon",
      "guestbook",
    ]);
    expect(tasks.filter((t) => t.urgent).map((t) => t.key)).toEqual(["overdue", "review"]);
  });

  it("RSVP: menyebut sisa hari menjelang ditutup, lalu hilang setelah hari acara", () => {
    const text = (now: string, startsAt: string | null = rsvp.startsAt) =>
      buildTasks({ ...base, rsvp: { ...rsvp, startsAt } }, Date.parse(now)).map((t) => t.text);
    expect(text("2027-05-06T05:00:00Z")).toEqual(["7 tamu belum menjawab RSVP"]);
    expect(text("2027-05-07T05:00:00Z")).toEqual([
      "RSVP ditutup 14 hari lagi, 7 tamu belum menjawab",
    ]);
    expect(text("2027-05-21T05:00:00Z")).toEqual(["Hari terakhir RSVP, 7 tamu belum menjawab"]);
    expect(text("2027-05-21T17:00:00Z")).toEqual([]);
    expect(text("2027-05-21T17:00:00Z", null)).toEqual(["7 tamu belum menjawab RSVP"]);
  });

  it("undangan lama belum dibuka: tersaring di daftar tamu, hilang setelah acara", () => {
    const home = { ...base, invitations: { sent: 400, opened: 310, late: 35 } };
    expect(buildTasks(home, Date.parse("2027-05-01T00:00:00Z"))).toEqual([
      {
        key: "unopened",
        text: "35 tamu belum membuka undangan",
        to: "/admin/tamu",
        search: { saring: "belum-dibuka-lama" },
      },
    ]);
    expect(buildTasks(home, Date.parse("2027-05-25T00:00:00Z"))).toEqual([]);
    const recent = { ...base, invitations: { sent: 400, opened: 310, late: 0 } };
    expect(buildTasks(recent, Date.parse("2027-05-01T00:00:00Z"))).toEqual([]);
  });

  it("ucapan terima kasih hanya muncul setelah acara berlalu", () => {
    const home = { ...base, gifts: { ...base.gifts, notThanked: 3 } };
    expect(buildTasks(home, Date.parse("2027-05-01T00:00:00Z"))).toEqual([]);
    expect(buildTasks(home, Date.parse("2027-05-25T00:00:00Z")).map((t) => t.key)).toEqual([
      "thanks",
    ]);
  });

  it("mengingatkan bila belum ada tamu atau profil mempelai belum lengkap", () => {
    expect(
      buildTasks({ ...base, guests: { total: 0, neverSent: 0 }, coupleFilled: false }).map(
        (t) => t.key,
      ),
    ).toEqual(["no-guests", "couple"]);
  });
});

describe("phaseOf", () => {
  it("persiapan sebelum hari acara, hari-h pada tanggal WIB acara, selesai sesudahnya", () => {
    const event = "2027-05-21T03:00:00.000Z"; // 10.00 WIB
    expect(phaseOf(event, Date.parse("2027-05-20T16:59:00Z"))).toBe("persiapan"); // 23.59 WIB
    expect(phaseOf(event, Date.parse("2027-05-20T17:00:00Z"))).toBe("hari-h"); // 00.00 WIB
    expect(phaseOf(event, Date.parse("2027-05-21T16:59:00Z"))).toBe("hari-h");
    expect(phaseOf(event, Date.parse("2027-05-21T17:00:00Z"))).toBe("selesai");
    expect(phaseOf(null)).toBe("persiapan");
  });
});

describe("batas RSVP", () => {
  const event = "2027-05-20T17:00:00.000Z"; // 21 Mei 00.00 WIB
  const lastMinute = Date.parse("2027-05-21T16:59:59Z"); // 21 Mei 23.59 WIB
  const nextDay = Date.parse("2027-05-21T17:00:00Z"); // 22 Mei 00.00 WIB

  it("terbuka sampai hari acara berakhir (WIB), ditutup besoknya, juga bila acaranya berjam", () => {
    for (const startsAt of [event, "2027-05-21T11:00:00.000Z"]) {
      expect(isRsvpClosed(startsAt, lastMinute)).toBe(false);
      expect(isRsvpClosed(startsAt, nextDay)).toBe(true);
    }
    expect(isRsvpClosed(null, nextDay)).toBe(false);
  });

  it("teks di halaman RSVP admin mengikuti sisa hari", () => {
    expect(rsvpDeadlineText(event, Date.parse("2027-05-16T05:00:00Z"))).toBe(
      "Ditutup Jumat, 21 Mei 2027 (5 hari lagi)",
    );
    expect(rsvpDeadlineText(event, lastMinute)).toBe(
      "Ditutup Jumat, 21 Mei 2027 (hari ini terakhir)",
    );
    expect(rsvpDeadlineText(event, nextDay)).toBe("Sudah ditutup Jumat, 21 Mei 2027");
    expect(rsvpDeadlineText(null)).toBeNull();
  });
});
