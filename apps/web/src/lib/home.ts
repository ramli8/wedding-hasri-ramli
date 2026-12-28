import {
  daysUntil,
  type HomeResponse,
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

const dayFormat = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    ...options,
  });
const longDay = dayFormat({});
const longDayYear = dayFormat({ year: "numeric" });

/** ["Akad Nikah Jumat, 21 Mei", "Resepsi Sabtu, 22 Mei 2027"]: tahun cukup di acara terakhir. */
export function eventDates(events: Events): string[] {
  return events.map((e, i) => {
    const format = i === events.length - 1 ? longDayYear : longDay;
    return `${e.name} ${format.format(new Date(e.startsAt))}`;
  });
}

function names(list: string[]): string {
  const shown = list.slice(0, NAMES_SHOWN).join(", ");
  return list.length > NAMES_SHOWN ? `${shown}, +${list.length - NAMES_SHOWN}` : shown;
}

/** Satu baris untuk beberapa hal bertenggat sejenis; `items` sudah urut tenggat. */
function dueRow(
  row: Pick<HomeTask, "key" | "to" | "urgent"> & { label: string },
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
    (home.checkin?.needsReview ?? 0) > 0 && {
      key: "review",
      text: `${home.checkin?.needsReview} duplikat check-in perlu diperiksa`,
      to: "/admin/checkin",
      urgent: true,
    },
    dueRow(
      { key: "due-soon", label: "pembayaran vendor segera jatuh tempo", to: "/admin/vendor" },
      payments.filter((v) => v.state === "segera"),
    ),
    dueRow(
      { key: "chores-soon", label: "tugas panitia segera jatuh tempo", to: "/admin/panitia" },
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
        // Daftar tamu hanya bisa menyaring "belum dikirim" per acara, sedangkan angka ini lintas
        // acara; jadi langsung buka antrean kirim beruntun.
        to: "/admin/tamu",
        search: { kirim: "antre" },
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
        to: "/admin/rsvp",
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
      to: "/admin/undangan/ucapan",
    },
  ];

  const rank = (task: HomeTask) => (task.urgent ? 0 : task.due ? 1 : 2);
  // Tanpa tenggat = paling belakang di kelompoknya; sort() stabil, jadi urutan di atas dipertahankan.
  const date = (task: HomeTask) => task.due ?? "9999";
  return tasks
    .filter((task): task is HomeTask => task !== false)
    .sort((a, b) => rank(a) - rank(b) || date(a).localeCompare(date(b)));
}
