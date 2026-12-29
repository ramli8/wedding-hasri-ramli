import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type RsvpRow, whatsappUrl } from "@wedding/shared";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button, buttonVariants } from "@/components/kit/button";
import { Checkbox } from "@/components/kit/checkbox";
import { Dialog } from "@/components/kit/dialog";
import { NoSiteAlert } from "@/components/no-site-alert";
import { SendQuotaNotice, useSendQuota } from "@/components/send-quota";
import { adminApi } from "../lib/admin-api.js";
import { formatDateTime } from "../lib/datetime.js";
import { lacksLink, messageTemplate, renderGuestText } from "../lib/message.js";
import { eventsQuery, groupsQuery, settingsQuery } from "../lib/queries.js";

/**
 * Pengingat RSVP: daftar tamu yang belum menjawab, masing-masing dengan tombol WhatsApp. Admin
 * menekan kirim sendiri di WhatsApp; di sini hanya ditandai bahwa pengingat sudah dibuka.
 */
export function ReminderDialog({
  open,
  onClose,
  eventId,
  rows,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  eventId: string;
  rows: RsvpRow[];
  loading?: boolean;
}) {
  const queryClient = useQueryClient();
  const events = useQuery(eventsQuery);
  const groups = useQuery(groupsQuery);
  const settings = useQuery(settingsQuery);
  const [hideReminded, setHideReminded] = useState(true);

  const event = events.data?.find((e) => e.id === eventId);
  // Isi pesan diatur di Pengaturan → Pesan WhatsApp → Pengingat RSVP.
  const template = event ? messageTemplate("pengingat", event) : "";
  const quota = useSendQuota();
  const pending = rows.filter((row) => row.status === null);
  const withPhone = pending.filter((row) => row.phone);
  const noPhone = pending.length - withPhone.length;
  const shown = withPhone.filter((row) => !(hideReminded && row.remindedAt));
  const remindedCount = withPhone.filter((row) => row.remindedAt).length;

  const mark = useMutation({
    mutationFn: (v: { guestId: string; reminded: boolean }) =>
      adminApi.rsvps.markReminded(v.guestId, eventId, v.reminded),
    meta: { toast: "Status pengingat diperbarui" },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rsvp"] }),
        // Rincian tamu menampilkan kapan terakhir diingatkan; hitungan pesan hari ini ikut di sini.
        queryClient.invalidateQueries({ queryKey: ["guests"] }),
      ]),
  });

  const textFor = (row: RsvpRow) =>
    event
      ? renderGuestText(template, {
          guest: { displayName: row.displayName, code: row.code },
          event,
          group: groups.data?.find((g) => g.id === row.groupId),
          settings: settings.data,
        })
      : "";

  function send(row: RsvpRow) {
    if (!row.phone) return;
    // window.open harus dipanggil langsung dari klik agar tidak diblokir pop-up blocker.
    window.open(whatsappUrl(row.phone, textFor(row)), "_blank", "noopener");
    mark.mutate({ guestId: row.guestId, reminded: true });
  }

  const first = shown[0] ?? withPhone[0];
  const noLink = first !== undefined && lacksLink(textFor(first));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Kirim pengingat RSVP"
      description={`${withPhone.length} tamu belum menjawab, ${remindedCount} sudah diingatkan`}
    >
      <div className="flex flex-col gap-2">
        {first && (
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">
              Isi pesan (contoh untuk {first.displayName})
            </summary>
            <pre className="mt-2 border bg-background p-3 break-words whitespace-pre-wrap">
              {textFor(first)}
            </pre>
          </details>
        )}
        <Link
          to="/admin/pengaturan/pesan"
          search={{ acara: eventId, jenis: "pengingat" }}
          className={buttonVariants({ variant: "outline", size: "sm", className: "self-start" })}
        >
          <Pencil aria-hidden />
          Ubah isi pesan di Pengaturan
        </Link>
      </div>

      <Checkbox checked={hideReminded} onChange={(e) => setHideReminded(e.target.checked)}>
        Sembunyikan yang sudah diingatkan
      </Checkbox>
      {noPhone > 0 && (
        <p className="text-sm text-muted-foreground">
          {noPhone} tamu lain tidak punya nomor HP; kirim lewat tombol Kirim di daftar tamu.
        </p>
      )}
      {mark.error && <Alert tone="error">{mark.error.message}</Alert>}
      {noLink && <NoSiteAlert />}

      <SendQuotaNotice quota={quota} />
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {loading
            ? "Memuat…"
            : withPhone.length === 0
              ? "Semua tamu sudah menjawab."
              : "Semua tamu yang belum menjawab sudah diingatkan."}
        </p>
      ) : (
        <ul className="flex max-h-80 flex-col overflow-y-auto border">
          {shown.map((row) => (
            <li
              key={row.guestId}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="font-semibold break-words">{row.displayName}</p>
                {row.remindedAt ? (
                  <span className="text-sm text-muted-foreground">
                    Diingatkan {formatDateTime(row.remindedAt)}
                  </span>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {row.groupName ?? "Tanpa kelompok"}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => send(row)}
                  disabled={!event || quota.blocked || noLink}
                >
                  {row.remindedAt ? "Kirim lagi" : "Buka WhatsApp"}
                </Button>
                {row.remindedAt && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={mark.isPending}
                    onClick={() => mark.mutate({ guestId: row.guestId, reminded: false })}
                  >
                    Batalkan tanda
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
