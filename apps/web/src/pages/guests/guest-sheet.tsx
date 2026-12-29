import type { Group, Guest } from "@wedding/shared";
import { Button } from "@/components/kit/button";
import { Dialog } from "@/components/kit/dialog";
import { formatDateTime } from "../../lib/datetime.js";
import { formatPhone } from "../../lib/format.js";
import { invitationTo, inviteStatus, isSent } from "../../lib/rsvp.js";
import { AnswerFields, type RsvpEvent } from "./answer.js";

/** Semua tentang satu tamu: kehadirannya (langsung tersimpan), undangannya, dan aksinya. */
export function GuestSheet({
  guest,
  group,
  rsvpEvent,
  onClose,
  onSend,
  onQr,
  onEdit,
  onDelete,
}: {
  guest: Guest | null;
  group: Group | undefined;
  rsvpEvent: RsvpEvent | null;
  onClose: () => void;
  onSend: (guest: Guest) => void;
  onQr: (guest: Guest) => void;
  onEdit: (guest: Guest) => void;
  onDelete: (guest: Guest) => void;
}) {
  const invitation = guest && rsvpEvent ? invitationTo(guest, rsvpEvent.id) : undefined;
  const then = (action: (guest: Guest) => void) => () => {
    if (!guest) return;
    onClose();
    action(guest);
  };
  const sentAt = guest?.events
    .map((e) => e.sentAt)
    .filter((at) => at !== null)
    .sort()
    .at(-1);
  const rows: [string, string][] = guest
    ? [
        ["Undangan", inviteStatus(guest)],
        ["Terakhir dikirim", sentAt ? formatDateTime(sentAt) : ""],
        ["Diingatkan", invitation?.remindedAt ? formatDateTime(invitation.remindedAt) : ""],
        ["Dijawab", invitation?.rsvp ? formatDateTime(invitation.rsvp.submittedAt) : ""],
        ["Kode", guest.code ?? "Dibuat setelah tamu tercatat di server"],
        ["Penanda", marksOf(guest, group).join(", ")],
        ["Catatan penjaga", guest.usherNote ?? ""],
      ]
    : [];

  return (
    <Dialog
      open={guest !== null}
      onClose={onClose}
      instant
      title={guest?.displayName ?? ""}
      description={
        guest ? [group?.name ?? "Tanpa kelompok", ...contactOf(guest)].join(" · ") : undefined
      }
    >
      {guest && (
        <>
          {rsvpEvent && invitation && (
            <AnswerFields key={guest.id} guest={guest} event={rsvpEvent} />
          )}
          <dl className="divide-y border-y">
            {rows
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 text-end break-words">{value}</dd>
                </div>
              ))}
          </dl>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" onClick={then(onSend)}>
              {isSent(guest) ? "Kirim lagi" : "Kirim undangan"}
            </Button>
            <Button variant="outline" size="lg" disabled={!guest.code} onClick={then(onQr)}>
              QR tiket
            </Button>
            <Button variant="ghost" size="lg" onClick={then(onEdit)}>
              Ubah data
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="text-destructive hover:text-destructive"
              onClick={then(onDelete)}
            >
              Hapus
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}

export const contactOf = (guest: Guest): string[] =>
  [guest.phone && formatPhone(guest.phone), guest.instagram && `@${guest.instagram}`].filter(
    (value): value is string => Boolean(value),
  );

export const marksOf = (guest: Guest, group: Group | undefined): string[] =>
  [
    (guest.isVip || group?.isVip) && "VIP",
    guest.isRombongan && "Rombongan",
    guest.isBalasKondangan && "Balas kondangan",
  ].filter((value): value is string => Boolean(value));
