import {
  daysUntil,
  type HomeResponse,
  hasClockTime,
  isRsvpClosed,
  isWeddingOver,
  rsvpDaysLeft,
} from "@wedding/shared";

/** Mulai sekian hari sebelum RSVP ditutup, Beranda menyebut sisa harinya. */
const RSVP_CLOSING_DAYS = 14;
/** Mulai sekian hari sebelum acara, Beranda menagih HP penjaga yang belum dipasang. */
const DEVICE_DAYS = 14;
/** Nama yang ditulis di bawah judul baris; sisanya menjadi "+2". */
const NAMES_SHOWN = 4;

type Events = HomeResponse["events"];

export type HomeTask = {
  key: string;
  text: string;
  /** Rincian satu baris, mis. nama vendor atau judul tugasnya. */
  note?: string;
  /** Tenggat terdekat (YYYY-MM-DD), ditulis di kanan. */
  due?: string;
  urgent?: boolean;
  to: string;
  /** Parameter URL tambahan, mis. `{ kirim: "antre" }` membuka antrean kirim undangan. */
  search?: Record<string, string>;
};

export type Phase = "persiapan" | "hari-h" | "selesai";

/**
 * Tahap menurut tanggal WIB: hari-H bila ada acara hari ini, selesai bila semua acara sudah lewat.
 * Akad dan resepsi bisa beda hari, jadi semua acara ikut dihitung.
 */
export function phaseOf(events: Events, now = Date.now()): Phase {
  if (events.some((e) => daysUntil(e.startsAt, now) === 0)) return "hari-h";
  return isWeddingOver(events, now) ? "selesai" : "persiapan";
}

/** "149 hari lagi", "Besok Akad Nikah", "Hari ini Resepsi", "3 hari setelah acara". */
export function countdownText(events: Events, now = Date.now()): string | null {
  const dated = events.map((e) => ({ name: e.name, days: daysUntil(e.startsAt, now) }));
  const last = dated.at(-1);
  if (!last) return null;
  const today = dated.filter((e) => e.days === 0);
  if (today.length > 0) return `Hari ini ${today.map((e) => e.name).join(" dan ")}`;
  const next = dated.find((e) => e.days > 0);
  if (!next) return `${-last.days} hari setelah acara`;
  return next.days === 1 ? `Besok ${next.name}` : `${next.days} hari lagi`;
}

const dayOnly = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "long",
});
const dayYear = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "long",
  year: "numeric",
});
export type EventDetail = { name: string; detail: string };

/** Tanggal tiap acara: "Akad Nikah", "21 Mei"; tahunnya hanya di acara terakhir. */
export const eventDates = (events: Events): EventDetail[] =>
  events.map((e, index) => ({
    name: e.name,
    detail: (index === events.length - 1 ? dayYear : dayOnly).format(new Date(e.startsAt)),
  }));

function names(list: string[]): string {
  const shown = list.slice(0, NAMES_SHOWN).join(", ");
  return list.length > NAMES_SHOWN ? `${shown}, +${list.length - NAMES_SHOWN}` : shown;
}

/** Satu baris untuk beberapa hal bertenggat sejenis; `items` sudah urut tenggat. */
function dueRow(
  row: Pick<HomeTask, "key" | "to" | "search" | "urgent"> & { label: string },
  items: { name: string; dueOn: string }[],
): HomeTask | false {
  const first = items[0];
  if (!first) return false;
  const { label, ...rest } = row;
  return {
    ...rest,
    text: `${items.length} ${label}`,
    note: names(items.map((i) => i.name)),
    due: first.dueOn,
  };
}

function rsvpText({ belum, startsAt }: NonNullable<HomeResponse["rsvp"]>, now: number) {
  const days = rsvpDaysLeft(startsAt, now);
  if (days === null || days > RSVP_CLOSING_DAYS) return `${belum} tamu belum menjawab RSVP`;
  const closing = days === 0 ? "Hari terakhir RSVP" : `RSVP ditutup ${days} hari lagi`;
  return `${closing}, ${belum} tamu belum menjawab`;
}

/** "12 tamu Resepsi belum diingatkan, 3 hari lagi" */
function upcomingText(event: HomeResponse["upcoming"][number], now: number) {
  const days = daysUntil(event.startsAt, now);
  const when = days === 0 ? "acaranya hari ini" : days === 1 ? "besok" : `${days} hari lagi`;
  return `${event.count} tamu ${event.eventName} belum diingatkan, ${when}`;
}

/** Tamu yang tercatat masuk dua kali; di hari-H tampil di "Perlu diperiksa". */
function reviewRow({ checkin }: HomeResponse): HomeTask | false {
  const review = checkin?.review ?? [];
  if (review.length === 0) return false;
  return {
    key: "review",
    text: `${review.length} tamu tercatat dua kali`,
    note: names(review.map((r) => r.name)),
    to: "/admin/checkin",
    search: { tab: "periksa" },
    urgent: true,
  };
}

/** "12 menit", "2 jam 5 menit" */
function elapsed(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours === 0 ? `${minutes} menit` : `${hours} jam ${minutes % 60} menit`;
}

/** Hari-H: yang salah di pintu dan perlu dilihat sekarang. Kosong = semuanya berjalan. */
export function buildChecks(home: HomeResponse, now = Date.now()): HomeTask[] {
  return [
    reviewRow(home),
    ...home.devices.stale.map((device) => ({
      key: `stale-${device.name}`,
      text: `${device.name} belum mengirim data`,
      note: `Terakhir ${elapsed(now - Date.parse(device.lastSeenAt))} lalu`,
      to: "/admin/perangkat",
    })),
  ].filter((task) => task !== false);
}

const clock = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** ISO -> "11.55" menurut WIB. */
export const clockText = (iso: string | number) => clock.format(new Date(iso)).replace(":", ".");

const toMinutes = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
};
const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}.${String(minutes % 60).padStart(2, "0")}`;

/**
 * Kegiatan rundown yang sedang berjalan dan yang berikutnya. Kegiatan tanpa lama dianggap berjalan
 * sampai kegiatan berikutnya. Null bila rundown kosong atau semuanya sudah selesai.
 */
export function currentActivity(
  rundown: HomeResponse["rundown"],
  now = Date.now(),
): { title: string; note?: string } | null {
  const nowMinutes = toMinutes(clockText(now).replace(".", ":"));
  const next = rundown.find((item) => toMinutes(item.time) > nowMinutes);
  const current = rundown.filter((item) => toMinutes(item.time) <= nowMinutes).at(-1);
  const end = current?.durationMin ? toMinutes(current.time) + current.durationMin : null;
  if (current && (end === null ? next : end > nowMinutes)) {
    const until = end ?? (next ? toMinutes(next.time) : null);
    return {
      title: current.title,
      note: [until !== null && `Sampai ${toClock(until)}`, next && `berikutnya ${next.title}`]
        .filter(Boolean)
        .join(" · "),
    };
  }
  return next ? { title: next.title, note: `Mulai ${next.time.replace(":", ".")}` } : null;
}

/** Hari-H: jam dan tempat tiap acara hari ini: "10.00 sampai 15.00 · Gedung Serbaguna". */
export function todayDetails(events: Events, now = Date.now()): EventDetail[] {
  return events
    .filter((e) => daysUntil(e.startsAt, now) === 0)
    .map((e) => ({
      name: e.name,
      detail: [
        // Acara tanpa jam tersimpan sebagai 00.00 WIB.
        e.startsAt &&
          hasClockTime(e.startsAt) &&
          (e.endsAt
            ? `${clockText(e.startsAt)} sampai ${clockText(e.endsAt)}`
            : clockText(e.startsAt)),
        e.venueName,
      ]
        .filter(Boolean)
        .join(" · "),
    }));
}

/**
 * Daftar "Kerjakan berikutnya", hanya yang memang ada. Urutannya: yang mendesak, yang bertenggat
 * (terdekat dulu), lalu sisanya menurut urutan di bawah. `setup` = langkah awal Panduan yang belum
 * selesai (pengaturan, acara, kelompok); tanpa itu langkah lain belum bisa dikerjakan.
 */
export function buildTasks(
  home: HomeResponse,
  now = Date.now(),
  setup?: { id: string; title: string; to: string } | null,
): HomeTask[] {
  const phase = phaseOf(home.events, now);
  const over = phase === "selesai";
  // Di hari-H tagihan persiapan hanya mengganggu; yang tampil cukup yang masih bisa dikerjakan.
  const preparing = phase === "persiapan";
  const late = (dueOn: string) => daysUntil(dueOn, now) < 0;
  const payments = home.vendors.due.map((v) => ({ name: v.name, dueOn: v.dueOn, state: v.state }));
  const chores = home.panitia.due.map((t) => ({ name: t.title, dueOn: t.dueOn }));
  const { unbooked } = home.vendors;
  const nextDays = home.events.map((e) => daysUntil(e.startsAt, now)).find((days) => days >= 0);

  const tasks: (HomeTask | false)[] = [
    dueRow(
      {
        key: "overdue",
        label: "pembayaran vendor terlambat",
        to: "/admin/vendor",
        urgent: true,
      },
      payments.filter((v) => v.state === "terlambat"),
    ),
    dueRow(
      {
        key: "chores-late",
        label: "tugas panitia terlambat",
        to: "/admin/panitia",
        urgent: true,
      },
      chores.filter((t) => late(t.dueOn)),
    ),
    phase !== "hari-h" && reviewRow(home),
    dueRow(
      {
        key: "due-soon",
        label: "pembayaran vendor segera",
        to: "/admin/vendor",
      },
      payments.filter((v) => v.state === "segera"),
    ),
    dueRow(
      { key: "chores-soon", label: "tugas panitia segera", to: "/admin/panitia" },
      chores.filter((t) => !late(t.dueOn)),
    ),
    !!setup && { key: setup.id, text: setup.title, to: setup.to },
    ...home.upcoming.map((event) => ({
      key: `upcoming-${event.eventId}`,
      text: upcomingText(event, now),
      to: "/admin/tamu",
      search: { kirim: "jelang", acara: event.eventId },
    })),
    !over &&
      home.checkin !== null &&
      home.devices.active === 0 &&
      nextDays !== undefined &&
      nextDays <= DEVICE_DAYS && {
        key: "devices",
        text: "HP penjaga pintu belum dipasang",
        to: "/admin/perangkat",
      },
    preparing &&
      unbooked.length > 0 && {
        key: "unbooked",
        text: `${unbooked.length} vendor belum dipesan`,
        note: names(unbooked),
        to: "/admin/vendor",
      },
    preparing &&
      home.panitia.total === 0 && {
        key: "no-chores",
        text: "Tugas panitia masih kosong",
        to: "/admin/panitia",
      },
    preparing &&
      home.guests.total === 0 && {
        key: "no-guests",
        text: "Belum ada tamu",
        to: "/admin/tamu",
      },
    preparing &&
      home.guests.neverSent > 0 && {
        key: "unsent",
        text: `${home.guests.neverSent} tamu belum dikirimi undangan`,
        to: "/admin/tamu",
        search: { tab: "belum_dikirim", kirim: "antre" },
      },
    preparing &&
      home.invitations.late > 0 && {
        key: "unopened",
        text: `${home.invitations.late} tamu belum membuka undangan`,
        to: "/admin/tamu",
        search: { saring: "belum-dibuka-lama" },
      },
    // Setelah ditutup tamu tidak bisa menjawab lagi, jadi tidak ada yang perlu ditagih.
    home.rsvp !== null &&
      home.rsvp.belum > 0 &&
      !isRsvpClosed(home.rsvp.startsAt, now) && {
        key: "rsvp",
        text: rsvpText(home.rsvp, now),
        to: "/admin/tamu",
        search: { tab: "belum_jawab" },
      },
    preparing &&
      !home.coupleFilled && {
        key: "couple",
        text: "Profil mempelai di undangan belum lengkap",
        to: "/admin/undangan/mempelai",
      },
    over &&
      home.gifts.notThanked > 0 && {
        key: "thanks",
        text: `${home.gifts.notThanked} hadiah belum dibalas ucapan terima kasih`,
        to: "/admin/hadiah",
      },
    home.guestbookUnreplied > 0 && {
      key: "guestbook",
      text: `${home.guestbookUnreplied} ucapan belum dibalas`,
      to: "/admin/ucapan",
    },
  ];

  const rank = (task: HomeTask) => (task.urgent ? 0 : task.due ? 1 : 2);
  // Tanpa tenggat = paling belakang di kelompoknya; sort() stabil, jadi urutan di atas dipertahankan.
  const date = (task: HomeTask) => task.due ?? "9999";
  return tasks
    .filter((task): task is HomeTask => task !== false)
    .sort((a, b) => rank(a) - rank(b) || date(a).localeCompare(date(b)));
}
