import {
  formatEventDate,
  type Guest,
  RSVP_LABEL,
  type RsvpStatus,
  rsvpDaysLeft,
  rsvpLastDay,
} from "@wedding/shared";
import { isoToWibDate } from "./datetime.js";
import { formatDue } from "./format.js";

/** Label jawaban di admin. Halaman tamu dan Excel memakai RSVP_LABEL ("Belum pasti"). */
export const ANSWER_LABEL: Record<RsvpStatus, string> = { ...RSVP_LABEL, ragu: "Ragu" };
export const NO_ANSWER = "Belum jawab";
export const ANSWER_OPTIONS: { value: RsvpStatus; label: string }[] = (
  ["hadir", "ragu", "tidak_hadir"] as const
).map((value) => ({ value, label: ANSWER_LABEL[value] }));

export type Answer = NonNullable<Guest["events"][number]["rsvp"]>;

/** Undangan tamu ini ke sebuah acara, berikut jawabannya; undefined bila tidak diundang. */
export const invitationTo = (guest: Guest, eventId: string | undefined) =>
  guest.events.find((invitation) => invitation.eventId === eventId);

/** "Hadir, 3 orang": jumlah orang hanya ditulis untuk rombongan yang hadir. */
export function answerText(guest: Guest, answer: Answer | null | undefined): string {
  if (!answer) return NO_ANSWER;
  const people = guest.isRombongan && answer.status === "hadir" ? `, ${answer.pax} orang` : "";
  return `${ANSWER_LABEL[answer.status]}${people}`;
}

export const isSent = (guest: Guest) => guest.events.some((invitation) => invitation.sentAt);
export const hasContact = (guest: Guest) => Boolean(guest.phone || guest.instagram);

/** Sejauh mana undangannya sampai: dibuka, belum dibuka, atau belum dikirim. */
export function inviteStatus(guest: Guest): string {
  if (guest.openedAt) return `Dibuka ${formatDue(isoToWibDate(guest.openedAt))}`;
  if (isSent(guest)) return "Belum dibuka";
  return hasContact(guest) ? "Belum dikirim" : "Belum ada kontak";
}

/** Hari terakhir RSVP dan sisa harinya. Null bila acaranya belum bertanggal (tidak pernah ditutup). */
export function rsvpDeadlineText(startsAt: string | null, now = Date.now()): string | null {
  const days = rsvpDaysLeft(startsAt, now);
  if (days === null) return null;
  const date = formatEventDate(rsvpLastDay(startsAt));
  if (days < 0) return `Sudah ditutup ${date}`;
  return `Ditutup ${date} (${days === 0 ? "hari ini terakhir" : `${days} hari lagi`})`;
}
