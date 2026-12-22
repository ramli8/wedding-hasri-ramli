import {
  FREE_TIME_LABEL,
  formatSessionTime,
  hasClockTime,
  type InvitationEvent,
  type TicketEvent,
} from "@wedding/shared";
import { safeHref } from "@/lib/safe-url";
import type { AcaraKalender } from "./kalender.js";

/**
 * Acara di undangan. Acara hanya punya tanggal; jamnya milik kelompok tamu. `session` ada hanya
 * untuk tamu berkode (null = jam bebas), jadi pengunjung umum tidak melihat jam.
 */
export type AcaraTamu = InvitationEvent & { session?: TicketEvent["session"] };

const DUA_JAM = 2 * 3600_000;

/** Jam mulai dan selesai yang sungguh diketahui; null bila acaranya hanya bertanggal. */
function rentang(e: AcaraTamu) {
  if (e.session) return e.session;
  return e.startsAt && hasClockTime(e.startsAt) ? { startsAt: e.startsAt, endsAt: e.endsAt } : null;
}

/** "10.00–12.00 WIB", "10.00 WIB – sampai selesai", "Bebas, datang kapan saja", atau null. */
export function jamAcara(e: AcaraTamu): string | null {
  const r = rentang(e);
  if (r) return formatSessionTime(r.startsAt, r.endsAt);
  return e.session === null ? FREE_TIME_LABEL : null;
}

/** Satu entri kalender untuk satu tanggal; dua acara di hari yang sama digabung. */
export function entriKalender(events: AcaraTamu[], names: string): AcaraKalender | null {
  const evs = events.filter((e) => e.startsAt);
  const first = evs[0];
  if (!first?.startsAt) return null;
  const nama = evs.map((e) => e.name).join(" & ");
  const peta = evs.map((e) => safeHref(e.mapsUrl)).find(Boolean);
  const jam = evs.flatMap((e) => (rentang(e) ? [`${e.name}: ${jamAcara(e)}.`] : []));
  // Satu acara saja tanpa jam membuat rentangnya tidak pasti: simpan sebagai acara seharian.
  const waktu = evs.flatMap((e) => rentang(e) ?? []);
  const seharian = waktu.length < evs.length;
  const akhir = (r: { startsAt: string; endsAt: string | null }) =>
    // Tanpa jam selesai: anggap dua jam.
    r.endsAt ? Date.parse(r.endsAt) : Date.parse(r.startsAt) + DUA_JAM;
  return {
    id: evs.map((e) => e.id).join("-"),
    judul: `${nama} ${names}`,
    mulai: seharian
      ? first.startsAt
      : new Date(Math.min(...waktu.map((r) => Date.parse(r.startsAt)))).toISOString(),
    selesai: seharian ? first.startsAt : new Date(Math.max(...waktu.map(akhir))).toISOString(),
    seharian,
    tempat: [first.venueName, first.address].filter(Boolean).join(", "),
    catatan: [`${nama} pernikahan ${names}.`, ...jam, ...(peta ? [`Peta: ${peta}`] : [])].join(" "),
  };
}
