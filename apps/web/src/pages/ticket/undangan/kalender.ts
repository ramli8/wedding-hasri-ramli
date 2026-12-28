/**
 * Simpan acara ke kalender tamu: tautan Google Calendar, dan berkas .ics untuk Apple Calendar,
 * Outlook, Samsung, dan aplikasi kalender lain. Waktu dalam UTC; acara seharian memakai tanggal WIB.
 */

export type AcaraKalender = {
  id: string;
  judul: string;
  mulai: string;
  selesai: string;
  /** Jamnya tidak pasti: simpan sebagai acara sehari penuh di tanggal `mulai`. */
  seharian?: boolean;
  tempat: string;
  catatan: string;
};

/** "2027-05-21T04:00:00Z" menjadi "20270521T040000Z". */
const utc = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

/** Tanggal WIB "20270521", ditambah `tambah` hari. */
const tanggal = (iso: string, tambah = 0) =>
  new Date(Date.parse(iso) + 7 * 3600_000 + tambah * 86_400_000)
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");

export function googleCalendarUrl(a: AcaraKalender) {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: a.judul,
    // Tanggal selesai acara seharian tidak ikut dihitung, jadi hari berikutnya.
    dates: a.seharian
      ? `${tanggal(a.mulai)}/${tanggal(a.mulai, 1)}`
      : `${utc(a.mulai)}/${utc(a.selesai)}`,
    location: a.tempat,
    details: a.catatan,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Teks bebas dalam .ics: escape \ ; , dan baris baru (RFC 5545 §3.3.11). */
const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

export function buatIcs(a: AcaraKalender, sekarang = new Date()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hasri & Ramli//Undangan//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${a.id}@hasri-ramli`,
    `DTSTAMP:${utc(sekarang.toISOString())}`,
    ...(a.seharian
      ? [`DTSTART;VALUE=DATE:${tanggal(a.mulai)}`, `DTEND;VALUE=DATE:${tanggal(a.mulai, 1)}`]
      : [`DTSTART:${utc(a.mulai)}`, `DTEND:${utc(a.selesai)}`]),
    `SUMMARY:${esc(a.judul)}`,
    `LOCATION:${esc(a.tempat)}`,
    `DESCRIPTION:${esc(a.catatan)}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(a.judul)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

const iOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/**
 * iPhone/iPad: buka sebagai data URL supaya Safari langsung menawarkan "Tambahkan ke Kalender".
 * Lainnya: unduh berkas .ics (Chrome memblokir navigasi ke data URL), lalu dibuka aplikasi
 * kalender bawaan.
 */
export function simpanIcs(a: AcaraKalender, nama: string) {
  const ics = buatIcs(a);
  if (iOS()) {
    location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
    return;
  }
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nama;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** iPhone, iPad dan Mac: tamu ini memakai Apple Calendar. */
export const pakaiApple = () => iOS() || /Macintosh|Mac OS X/.test(navigator.userAgent);

/**
 * Satu ketukan simpan: perangkat Apple dapat berkas .ics (Apple Calendar), lainnya membuka
 * Google Calendar di tab baru.
 */
export function simpanKeKalender(a: AcaraKalender, nama: string) {
  if (pakaiApple()) simpanIcs(a, nama);
  else window.open(googleCalendarUrl(a), "_blank", "noopener,noreferrer");
}
