import { daysUntil, type HomeResponse, isRsvpClosed } from "@wedding/shared";
import { describe, expect, it } from "vitest";
import {
  buildChecks,
  buildTasks,
  countdownText,
  currentActivity,
  eventDates,
  phaseOf,
  todayDetails,
} from "./home.js";
import { rsvpDeadlineText } from "./rsvp.js";

const event = (name: string, startsAt: string) => ({
  name,
  startsAt,
  endsAt: null,
  venueName: null,
});

const base: HomeResponse = {
  events: [event("Resepsi", "2027-05-21T03:00:00.000Z")],
  guests: { total: 10, neverSent: 0 },
  invitations: { sent: 0, opened: 0, late: 0 },
  upcoming: [],
  sides: [],
  rsvp: null,
  checkin: null,
  rundown: [],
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
    unbooked: [],
  },
  panitia: { total: 1, due: [] },
  gifts: { count: 0, amplopTotal: 0, transferTotal: 0, barangCount: 0, notThanked: 0 },
  buwuh: { count: 0, envelopes: 0, envelopesOpened: 0, amountTotal: 0, goods: [] },
  devices: { active: 0, online: 0, pending: 0, stale: [] },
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

const checkin: NonNullable<HomeResponse["checkin"]> = {
  eventName: "R",
  invited: 10,
  arrived: 0,
  pax: 0,
  last: null,
  review: [],
};

const payment = (name: string, dueOn: string, state: "terlambat" | "segera") => ({
  id: name,
  name,
  categoryName: "K",
  dueOn,
  remaining: 1,
  state,
});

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
  it("menagih pesan jelang acara dan membuka antreannya", () => {
    const upcoming = [
      { eventId: "e1", eventName: "Resepsi", startsAt: "2027-05-22T03:00:00.000Z", count: 12 },
    ];
    const at = (now: string) => buildTasks({ ...base, upcoming }, Date.parse(now))[0];
    expect(at("2027-05-19T03:00:00Z")).toEqual({
      key: "upcoming-e1",
      text: "12 tamu Resepsi belum diingatkan, 3 hari lagi",
      to: "/admin/tamu",
      search: { kirim: "jelang", acara: "e1" },
    });
    expect(at("2027-05-21T03:00:00Z")?.text).toContain("besok");
    expect(at("2027-05-22T01:00:00Z")?.text).toContain("hari ini");
  });

  it("kosong bila tidak ada yang perlu dikerjakan", () => {
    expect(buildTasks(base)).toEqual([]);
  });

  it("yang mendesak di depan, lalu tenggat terdekat, lalu sisanya", () => {
    const tasks = buildTasks(
      {
        ...base,
        guests: { total: 10, neverSent: 4 },
        rsvp,
        checkin: {
          ...checkin,
          review: [
            { name: "Budi", at: "2027-05-01T00:00:00.000Z" },
            { name: "Sari", at: "2027-05-01T00:00:00.000Z" },
          ],
        },
        guestbookUnreplied: 1,
        vendors: {
          ...base.vendors,
          due: [
            payment("Dapur Bunda", "2027-04-20", "terlambat"),
            payment("Griya Rias", "2027-05-05", "segera"),
            payment("Sound Jaya", "2027-05-09", "segera"),
          ],
          unbooked: ["Gedung", "Dekorasi", "Transportasi", "Souvenir", "MC", "Tenda"],
        },
        panitia: {
          total: 9,
          due: [
            { title: "Pesan katering", dueOn: "2027-04-10" },
            { title: "Ambil seragam", dueOn: "2027-05-03" },
          ],
        },
      },
      Date.parse("2027-05-01T00:00:00Z"),
    );
    expect(tasks.map((t) => t.key)).toEqual([
      "chores-late",
      "overdue",
      "review",
      "chores-soon",
      "due-soon",
      "unbooked",
      "unsent",
      "rsvp",
      "guestbook",
    ]);
    expect(tasks.filter((t) => t.urgent)).toHaveLength(3);
    expect(tasks.find((t) => t.key === "due-soon")).toMatchObject({
      text: "2 pembayaran vendor segera",
      note: "Griya Rias, Sound Jaya",
      due: "2027-05-05",
      to: "/admin/vendor",
    });
    expect(tasks.find((t) => t.key === "overdue")?.urgent).toBe(true);
    expect(tasks.find((t) => t.key === "unbooked")).toMatchObject({
      text: "6 vendor belum dipesan",
      note: "Gedung, Dekorasi, Transportasi, Souvenir, +2",
    });
  });

  it("RSVP: menyebut sisa hari menjelang ditutup, lalu hilang setelah ditutup", () => {
    const text = (now: string, startsAt: string | null = rsvp.startsAt) =>
      buildTasks({ ...base, rsvp: { ...rsvp, startsAt } }, Date.parse(now)).map((t) => t.text);
    // Acaranya 21 Mei, jadi hari terakhir RSVP 20 Mei.
    expect(text("2027-05-05T05:00:00Z")).toEqual(["7 tamu belum menjawab RSVP"]);
    expect(text("2027-05-06T05:00:00Z")).toEqual([
      "RSVP ditutup 14 hari lagi, 7 tamu belum menjawab",
    ]);
    expect(text("2027-05-20T05:00:00Z")).toEqual(["Hari terakhir RSVP, 7 tamu belum menjawab"]);
    expect(text("2027-05-20T17:00:00Z")).toEqual([]);
    expect(text("2027-05-20T17:00:00Z", null)).toEqual(["7 tamu belum menjawab RSVP"]);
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

  it("langkah awal Panduan yang belum selesai ikut masuk daftar", () => {
    const setup = { id: "kelompok", title: "Buat kelompok tamu", to: "/admin/kelompok" };
    expect(buildTasks(base, Date.parse("2027-01-01T00:00:00Z"), setup)).toEqual([
      { key: "kelompok", text: "Buat kelompok tamu", to: "/admin/kelompok" },
    ]);
  });

  it("menagih HP penjaga mulai 14 hari sebelum acara, dan berhenti setelah acara", () => {
    const keys = (now: string, active = 0) =>
      buildTasks(
        { ...base, checkin, devices: { active, online: 0, pending: 0, stale: [] } },
        Date.parse(now),
      ).map((t) => t.key);
    expect(keys("2027-05-06T05:00:00Z")).toEqual([]);
    expect(keys("2027-05-07T05:00:00Z")).toEqual(["devices"]);
    expect(keys("2027-05-07T05:00:00Z", 1)).toEqual([]);
    expect(keys("2027-05-23T05:00:00Z")).toEqual([]);
  });

  it("mulai hari-H, persiapan yang belum beres tidak ditagih lagi", () => {
    const home: HomeResponse = {
      ...base,
      guests: { total: 10, neverSent: 4 },
      vendors: { ...base.vendors, unbooked: ["Gedung"] },
      panitia: { total: 0, due: [] },
      coupleFilled: false,
    };
    expect(buildTasks(home, Date.parse("2027-05-20T05:00:00Z"))).toHaveLength(4);
    expect(buildTasks(home, Date.parse("2027-05-21T05:00:00Z"))).toEqual([]);
    expect(buildTasks(home, Date.parse("2027-05-25T00:00:00Z"))).toEqual([]);
  });

  it("mengingatkan bila belum ada tamu atau profil mempelai belum lengkap", () => {
    expect(
      buildTasks({ ...base, guests: { total: 0, neverSent: 0 }, coupleFilled: false }).map(
        (t) => t.key,
      ),
    ).toEqual(["no-guests", "couple"]);
  });
});

describe("tahap dan hitung mundur", () => {
  const events = [
    event("Akad Nikah", "2027-05-21T00:00:00.000Z"), // Jumat 07.00 WIB
    event("Resepsi", "2027-05-22T03:00:00.000Z"), // Sabtu 10.00 WIB
  ];
  const at = (now: string) => [
    phaseOf(events, Date.parse(now)),
    countdownText(events, Date.parse(now)),
  ];

  it("mengikuti tanggal WIB, dan baru selesai setelah acara terakhir", () => {
    expect(at("2027-05-11T05:00:00Z")).toEqual(["persiapan", "10 hari lagi"]);
    expect(at("2027-05-20T16:59:00Z")).toEqual(["persiapan", "Besok Akad Nikah"]); // 23.59 WIB
    expect(at("2027-05-20T17:00:00Z")).toEqual(["hari-h", "Hari ini Akad Nikah"]); // 00.00 WIB
    expect(at("2027-05-21T17:00:00Z")).toEqual(["hari-h", "Hari ini Resepsi"]);
    expect(at("2027-05-22T17:00:00Z")).toEqual(["selesai", "1 hari setelah acara"]);
  });

  it("dua acara di hari yang sama, acara berselang seminggu, dan tanpa tanggal", () => {
    const sameDay = events.map((e) => ({ ...e, startsAt: "2027-05-21T03:00:00.000Z" }));
    expect(countdownText(sameDay, Date.parse("2027-05-21T03:00:00Z"))).toBe(
      "Hari ini Akad Nikah dan Resepsi",
    );
    const apart = [event("Akad", "2027-05-15T03:00:00.000Z"), ...events.slice(1)];
    expect(phaseOf(apart, Date.parse("2027-05-18T03:00:00Z"))).toBe("persiapan");
    expect(countdownText(apart, Date.parse("2027-05-18T03:00:00Z"))).toBe("4 hari lagi");
    expect(phaseOf([])).toBe("persiapan");
    expect(countdownText([])).toBeNull();
  });

  it("tanggal tiap acara ditulis lengkap", () => {
    expect(eventDates(events)).toEqual([
      { name: "Akad Nikah", detail: "21 Mei" },
      { name: "Resepsi", detail: "22 Mei 2027" },
    ]);
  });
});

describe("batas RSVP", () => {
  const event = "2027-05-21T17:00:00.000Z"; // 22 Mei 00.00 WIB
  const lastMinute = Date.parse("2027-05-21T16:59:59Z"); // 21 Mei 23.59 WIB
  const nextDay = Date.parse("2027-05-21T17:00:00Z"); // 22 Mei 00.00 WIB

  it("terbuka sampai sehari sebelum acara (WIB), ditutup di hari acara, juga bila acaranya berjam", () => {
    for (const startsAt of [event, "2027-05-22T03:00:00.000Z"]) {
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

describe("hari-H", () => {
  const at = (time: string) => Date.parse(`2027-05-21T${time}:00+07:00`);
  const rundown = [
    { time: "08:00", durationMin: 60, title: "Akad nikah" },
    { time: "10:00", durationMin: 180, title: "Resepsi dan ramah tamah" },
    { time: "13:00", durationMin: null, title: "Undian doorprize" },
  ];

  it("kegiatan yang sedang berjalan dan yang berikutnya", () => {
    expect(currentActivity(rundown, at("11:00"))).toEqual({
      title: "Resepsi dan ramah tamah",
      note: "Sampai 13.00 · berikutnya Undian doorprize",
    });
    // Jeda di antara dua kegiatan: yang ditulis kegiatan berikutnya.
    expect(currentActivity(rundown, at("09:30"))).toEqual({
      title: "Resepsi dan ramah tamah",
      note: "Mulai 10.00",
    });
    expect(currentActivity(rundown, at("07:00"))?.note).toBe("Mulai 08.00");
    // Kegiatan terakhir tanpa lama tidak diketahui selesainya.
    expect(currentActivity(rundown, at("20:00"))).toBeNull();
    expect(currentActivity([], at("11:00"))).toBeNull();
  });

  it("tamu tercatat dua kali dan HP yang diam masuk Perlu diperiksa, bukan daftar kerja", () => {
    const home: HomeResponse = {
      ...base,
      checkin: { ...checkin, review: [{ name: "Dimas Prakoso", at: "2027-05-21T04:43:00.000Z" }] },
      devices: {
        active: 2,
        online: 1,
        pending: 0,
        stale: [{ name: "HP Pintu Samping", lastSeenAt: "2027-05-21T04:48:00.000Z" }],
      },
    };
    expect(buildChecks(home, at("12:00")).map(({ text, note }) => [text, note])).toEqual([
      ["1 tamu tercatat dua kali", "Dimas Prakoso"],
      ["HP Pintu Samping belum mengirim data", "Terakhir 12 menit lalu"],
    ]);
    expect(buildTasks(home, at("12:00"))).toEqual([]);
    expect(buildTasks(home, at("12:00") + 86_400_000).map((t) => t.key)).toEqual(["review"]);
  });

  it("jam dan tempat acara hari ini", () => {
    const events = [
      {
        name: "Resepsi",
        startsAt: "2027-05-21T03:00:00.000Z",
        endsAt: "2027-05-21T08:00:00.000Z",
        venueName: "Gedung Serbaguna",
      },
      event("Akad", "2027-05-20T03:00:00.000Z"),
    ];
    expect(todayDetails(events, at("09:00"))).toEqual([
      { name: "Resepsi", detail: "10.00 sampai 15.00 · Gedung Serbaguna" },
    ]);
    // Acara yang hanya bertanggal tersimpan sebagai 00.00 WIB: jamnya tidak ditulis.
    const dateOnly = [{ ...event("Akad", "2027-05-20T17:00:00.000Z"), venueName: "Rumah" }];
    expect(todayDetails(dateOnly, at("09:00"))).toEqual([{ name: "Akad", detail: "Rumah" }]);
  });
});
