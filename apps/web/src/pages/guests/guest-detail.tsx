import type { Event, Group, Guest, Settings } from "@wedding/shared";
import { Link2, MessageCircle, QrCode, Trash2 } from "lucide-react";
import { Button } from "@/components/kit/button";
import { DetailGroup, DetailPanel, DetailRows } from "@/components/kit/detail-panel";
import { toast } from "@/components/kit/toast";
import { formatShortDateTime } from "../../lib/datetime.js";
import { formatPhone } from "../../lib/format.js";
import { guestLink } from "../../lib/message.js";
import { useSideLabels } from "../../lib/queries.js";
import { ANSWER_LABEL, invitationTo, isSent } from "../../lib/rsvp.js";
import { AnswerFields, type RsvpEvent } from "./answer.js";

const latest = (dates: (string | null | undefined)[]): string | undefined =>
  dates
    .filter((at) => at != null)
    .sort()
    .at(-1);

/** Semua tentang satu tamu: kehadirannya (langsung tersimpan), datanya, riwayatnya, dan aksinya. */
export function GuestDetail({
  guest,
  group,
  events,
  rsvpEvent,
  settings,
  onClose,
  onSend,
  onQr,
  onEdit,
  onDelete,
}: {
  guest: Guest | null;
  group: Group | undefined;
  events: Event[];
  rsvpEvent: RsvpEvent | null;
  settings: Settings | null | undefined;
  onClose: () => void;
  onSend: (guest: Guest) => void;
  onQr: (guest: Guest) => void;
  onEdit: (guest: Guest) => void;
  onDelete: (guest: Guest) => void;
}) {
  const sides = useSideLabels();
  if (!guest) return null;
  const invitation = rsvpEvent ? invitationTo(guest, rsvpEvent.id) : undefined;
  const link = guestLink(guest, settings);
  const invited = events.filter((event) => invitationTo(guest, event.id));
  const history: [string, string | null | undefined][] = [
    [
      invitation?.rsvp ? `Menjawab ${ANSWER_LABEL[invitation.rsvp.status].toLowerCase()}` : "",
      invitation?.rsvp?.submittedAt,
    ],
    ["Diingatkan", invitation?.remindedAt],
    ["Membuka undangan", guest.openedAt],
    ["Undangan dikirim", latest(guest.events.map((e) => e.sentAt))],
  ];
  const past = history.filter(([, at]) => at);

  return (
    <DetailPanel
      open
      onClose={onClose}
      title={guest.displayName}
      note={group?.name ?? "Tanpa kelompok"}
      onEdit={() => onEdit(guest)}
      more={[{ label: "Hapus", icon: <Trash2 />, onSelect: () => onDelete(guest) }]}
      footer={
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="xl"
              className="text-[0.9375rem]"
              disabled={!link}
              onClick={async () => {
                if (!link) return;
                try {
                  await navigator.clipboard.writeText(link);
                  toast("Tautan undangan disalin");
                } catch {
                  toast("Tautan tidak bisa disalin", { tone: "error" });
                }
              }}
            >
              <Link2 aria-hidden />
              Salin tautan
            </Button>
            <Button
              variant="outline"
              size="xl"
              className="text-[0.9375rem]"
              disabled={!guest.code}
              onClick={() => onQr(guest)}
            >
              <QrCode aria-hidden />
              Kartu QR
            </Button>
          </div>
          <Button size="xl" onClick={() => onSend(guest)}>
            <MessageCircle aria-hidden />
            {isSent(guest) ? "Kirim lagi" : "Kirim undangan"}
          </Button>
        </>
      }
    >
      {rsvpEvent && invitation && <AnswerFields key={guest.id} guest={guest} event={rsvpEvent} />}
      <DetailRows
        rows={[
          ["WhatsApp", guest.phone && formatPhone(guest.phone)],
          ["Instagram", guest.instagram && `@${guest.instagram}`],
          ["Kontak", !guest.phone && !guest.instagram && "Belum ada"],
          ["Pihak", group && sides[group.side]],
          ["Acara", invited.map((event) => event.name).join(", ")],
          ["Kode", guest.code],
          [
            "Penanda",
            [
              (guest.isVip || group?.isVip) && "VIP",
              guest.isRombongan && "Rombongan",
              guest.isBalasKondangan && "Balas kondangan",
            ]
              .filter(Boolean)
              .join(", "),
          ],
          ["Catatan penjaga", guest.usherNote],
        ]}
      />
      {past.length > 0 && (
        <DetailGroup title="Riwayat">
          <DetailRows rows={past.map(([label, at]) => [label, at && formatShortDateTime(at)])} />
        </DetailGroup>
      )}
    </DetailPanel>
  );
}
