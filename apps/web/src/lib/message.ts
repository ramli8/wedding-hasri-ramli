import {
  DEFAULT_DATE_TEMPLATE,
  DEFAULT_MESSAGE_TEMPLATE,
  DEFAULT_REMINDER_TEMPLATE,
  DEFAULT_UPCOMING_TEMPLATE,
  type Event,
  FREE_TIME_LABEL,
  formatEventDate,
  formatSessionTime,
  type Group,
  type Guest,
  type GuestMessageKind,
  renderTemplate,
  type Settings,
} from "@wedding/shared";

const NO_LINK = "(isi alamat situs di Pengaturan)";

/** Pesan masih berisi penanda karena alamat situs kosong: jangan dikirim ke tamu. */
export const lacksLink = (text: string) => text.includes(NO_LINK);

/** Link undangan personal tamu: alamat situs + /u/KODE. Null bila belum bisa dibuat. */
export function guestLink(guest: Pick<Guest, "code">, settings: Settings | null | undefined) {
  return settings && guest.code ? `${settings.publicBaseUrl}/u/${guest.code}` : null;
}

/**
 * Jam kedatangan tamu di acara ini, dari jam sesi kelompoknya ("10.00–12.00 WIB" atau
 * "10.00 WIB – sampai selesai"). Kelompok tanpa jam (atau tamu tanpa kelompok): jam bebas.
 */
export function sessionLabel(event: Event, group: Group | null | undefined) {
  const session = group?.sessions.find((s) => s.eventId === event.id);
  return session ? formatSessionTime(session.startsAt, session.endsAt) : FREE_TIME_LABEL;
}

/** "Hasri Wiji Aqsari & Mohamad Rizal Ramli" dari Pengaturan → Situs. */
export function coupleNames(settings: Settings | null | undefined) {
  return settings ? `${settings.brideName} & ${settings.groomName}` : "";
}

/** Mengisi variabel template untuk satu tamu di satu acara. */
export function renderGuestText(
  template: string,
  input: {
    guest: Pick<Guest, "displayName" | "code">;
    event: Event;
    group: Group | null | undefined;
    settings: Settings | null | undefined;
  },
) {
  const { guest, event, group, settings } = input;
  return renderTemplate(template, {
    panggilan: guest.displayName,
    link: guestLink(guest, settings) ?? NO_LINK,
    acara: event.name,
    tanggal: formatEventDate(event.startsAt),
    jam_sesi: sessionLabel(event, group),
    tempat: event.venueName ?? "",
    mempelai: coupleNames(settings),
  });
}

/** Isi pesan tiap jenis: yang disunting di Pengaturan → Pesan WhatsApp, atau bawaannya. */
export const MESSAGE_KINDS: Record<
  GuestMessageKind,
  { label: string; defaultText: string; saved: (event: Event) => string }
> = {
  tanggal: {
    label: "Simpan tanggal",
    defaultText: DEFAULT_DATE_TEMPLATE,
    saved: (e) => e.dateTemplate,
  },
  undangan: {
    label: "Undangan",
    defaultText: DEFAULT_MESSAGE_TEMPLATE,
    saved: (e) => e.messageTemplate,
  },
  pengingat: {
    label: "Pengingat RSVP",
    defaultText: DEFAULT_REMINDER_TEMPLATE,
    saved: (e) => e.reminderTemplate,
  },
  jelang: {
    label: "Jelang acara",
    defaultText: DEFAULT_UPCOMING_TEMPLATE,
    saved: (e) => e.upcomingTemplate,
  },
};

export const messageTemplate = (kind: GuestMessageKind, event: Event) =>
  MESSAGE_KINDS[kind].saved(event) || MESSAGE_KINDS[kind].defaultText;

export function buildMessage(input: {
  kind?: GuestMessageKind;
  guest: Guest;
  event: Event;
  group: Group | null | undefined;
  settings: Settings | null | undefined;
}) {
  return renderGuestText(messageTemplate(input.kind ?? "undangan", input.event), input);
}
