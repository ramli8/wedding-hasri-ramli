import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  type Event,
  GROUP_SIDES,
  type Group,
  type Guest,
  instagramDmUrl,
  QUEUE_KINDS,
  type QueueKind,
  type Settings,
  whatsappUrl,
} from "@wedding/shared";
import { MessageCircle, Pencil, Send } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button, buttonVariants } from "@/components/kit/button";
import { Dialog } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { Select } from "@/components/kit/select";
import { NoSiteAlert } from "@/components/no-site-alert";
import { SendQuotaNotice, useSendQuota } from "@/components/send-quota";
import { adminApi } from "../../lib/admin-api.js";
import { buildMessage, lacksLink, MESSAGE_KINDS } from "../../lib/message.js";
import { guestsQuery, useRefresh, useSideLabels } from "../../lib/queries.js";

type Props = {
  open: boolean;
  onClose: () => void;
  events: Event[];
  groups: Group[];
  settings: Settings | null | undefined;
  /** Acara yang dipilih lebih dulu (mis. filter Acara yang sedang aktif). */
  initialEventId?: string;
  /** Jenis pesan yang dipilih lebih dulu (dari tugas di Beranda). */
  initialKind?: QueueKind;
};

/** Sisa kalimat "12 tamu …" tiap jenis pesan. */
const PENDING_TEXT: Record<QueueKind, string> = {
  tanggal: "belum dikabari tanggal",
  undangan: "belum dikirimi undangan",
  jelang: "belum diingatkan untuk",
};

/** Pihak terakhir diingat di HP ini: tiap mempelai mengirim ke tamunya dari nomornya sendiri. */
const SIDE_KEY = "kirim-beruntun-pihak";

/**
 * Kirim beruntun: daftar tamu yang belum dikirimi satu jenis pesan untuk satu acara, masing-masing
 * dengan tombol yang membuka WhatsApp (atau DM Instagram) dan langsung menandai terkirim. Admin
 * cukup menekan kirim di WhatsApp, kembali, lalu lanjut ke tamu berikutnya di baris paling atas.
 */
export function SendQueueDialog({ open, onClose, ...rest }: Props) {
  return (
    <Dialog open={open} onClose={onClose} wide title="Kirim beruntun">
      {open && <QueueBody {...rest} />}
    </Dialog>
  );
}

function QueueBody({
  events,
  groups,
  settings,
  initialEventId,
  initialKind = "undangan",
}: Omit<Props, "open" | "onClose">) {
  const refresh = useRefresh();
  const sideLabels = useSideLabels();
  const quota = useSendQuota();
  const [kind, setKind] = useState<QueueKind>(initialKind);
  const [savedSide, setSavedSide] = useState(() => localStorage.getItem(SIDE_KEY) ?? "");
  const sides = GROUP_SIDES.filter((s) => groups.some((g) => g.side === s));
  // Pihak yang kelompoknya sudah tidak ada diabaikan, supaya antrean tidak kosong tanpa sebab.
  const side = sides.find((s) => s === savedSide) ?? "";
  // Acara awal: yang diminta, atau yang pertama punya tamu. Baru dikunci setelah admin memilih,
  // karena daftar acara bisa datang belakangan dari server.
  const [chosenEventId, setEventId] = useState("");
  const event =
    events.find((e) => e.id === (chosenEventId || initialEventId)) ??
    events.find((e) => e.invitedCount > 0) ??
    events[0];
  const eventId = event?.id ?? "";
  // Tamu yang sudah dibuka di sesi ini tetap tampil di bawah, agar bisa dikirim ulang atau dibatalkan.
  const [opened, setOpened] = useState<Guest[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const filter = { eventId, queue: kind, side: side || undefined, page: 1 };
  const list = useQuery({
    ...guestsQuery({ ...filter, reachable: true, pageSize: 200 }),
    enabled: eventId !== "",
  });
  // Tamu tanpa HP dan Instagram dihitung sendiri, supaya tidak memenuhi 200 baris di atas.
  const noContact = useQuery({
    ...guestsQuery({ ...filter, noContact: true, pageSize: 1 }),
    enabled: eventId !== "",
  });

  const mark = useMutation({
    mutationFn: (v: { guest: Guest; sent: boolean; via?: "whatsapp" | "instagram" }) =>
      adminApi.guests.markSent(v.guest.id, { eventId, kind, sent: v.sent, via: v.via }),
    meta: { toast: false },
    onSuccess: () => refresh("guests"),
    // Tidak tercatat di server: kembalikan ke antrean, jangan tertulis "Terkirim".
    onError: (_error, { guest, sent }) => {
      if (sent) setOpened((current) => current.filter((g) => g.id !== guest.id));
    },
  });

  const openedIds = new Set(opened.map((g) => g.id));
  const reachable = (list.data?.items ?? []).filter((g) => !openedIds.has(g.id));
  const unreachable = noContact.data?.total ?? 0;
  const more = (list.data?.total ?? 0) - (list.data?.items.length ?? 0);

  const textFor = (guest: Guest) =>
    event
      ? buildMessage({
          kind,
          guest,
          event,
          group: groups.find((g) => g.id === guest.groupId),
          settings,
        })
      : "";

  function remember(guest: Guest) {
    setOpened((current) =>
      current.some((g) => g.id === guest.id) ? current : [guest, ...current],
    );
  }

  function sendWhatsApp(guest: Guest) {
    if (!guest.phone) return;
    // window.open harus dipanggil langsung dari klik agar tidak diblokir pop-up blocker.
    window.open(whatsappUrl(guest.phone, textFor(guest)), "_blank", "noopener");
    remember(guest);
    mark.mutate({ guest, sent: true, via: "whatsapp" });
  }

  async function sendInstagram(guest: Guest) {
    if (!guest.instagram) return;
    window.open(instagramDmUrl(guest.instagram), "_blank", "noopener");
    // Instagram tidak bisa mengisi teks otomatis, jadi pesan disalin untuk ditempel.
    try {
      await navigator.clipboard.writeText(textFor(guest));
      setNotice(`Pesan untuk ${guest.displayName} disalin; tempel di DM Instagram.`);
    } catch {
      setNotice("Gagal menyalin pesan. Kirim dari tombol Kirim di baris tamu.");
    }
    remember(guest);
    mark.mutate({ guest, sent: true, via: "instagram" });
  }

  function undo(guest: Guest) {
    setOpened((current) => current.filter((g) => g.id !== guest.id));
    mark.mutate({ guest, sent: false });
  }

  /** Ganti saringan = antrean baru; catatan sesi ini milik antrean sebelumnya. */
  function restart(change: () => void) {
    change();
    setOpened([]);
    setNotice(null);
  }

  const example = reachable[0];
  const noLink = example !== undefined && lacksLink(textFor(example));

  if (events.length === 0) {
    return <Alert>Belum ada acara. Buat acara dulu di menu Acara.</Alert>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <Field label="Pesan">
            {(id) => (
              <Select
                id={id}
                value={kind}
                onChange={(e) => restart(() => setKind(e.target.value as QueueKind))}
              >
                {QUEUE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {MESSAGE_KINDS[k].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Acara">
          {(id) => (
            <Select
              id={id}
              value={eventId}
              onChange={(e) => restart(() => setEventId(e.target.value))}
            >
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Tamu dari">
          {(id) => (
            <Select
              id={id}
              value={side}
              onChange={(e) =>
                restart(() => {
                  setSavedSide(e.target.value);
                  localStorage.setItem(SIDE_KEY, e.target.value);
                })
              }
            >
              <option value="">Semua pihak</option>
              {sides.map((s) => (
                <option key={s} value={s}>
                  {sideLabels[s]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {noLink && <NoSiteAlert />}
      {list.isError && <Alert tone="error">{list.error.message}</Alert>}
      {mark.error && (
        <Alert tone="error">
          {mark.variables?.guest.displayName} belum tercatat terkirim. {mark.error.message}
        </Alert>
      )}
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-muted-foreground">
          {list.isPending
            ? "Memuat…"
            : `${reachable.length}${more > 0 ? "+" : ""} tamu ${PENDING_TEXT[kind]} ${event?.name ?? ""}.`}
          {opened.length > 0 && ` ${opened.length} baru saja dibuka.`}
        </p>
        {!quota.reached && <SendQuotaNotice quota={quota} />}
      </div>
      {quota.reached && <SendQuotaNotice quota={quota} />}
      {example && event && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            Isi pesan (contoh untuk {example.displayName})
          </summary>
          <pre className="mt-2 rounded-2xl bg-muted p-4 font-sans break-words whitespace-pre-wrap">
            {textFor(example)}
          </pre>
          <Link
            to="/admin/pengaturan/pesan"
            search={{ acara: eventId, jenis: kind === "undangan" ? undefined : kind }}
            className={buttonVariants({ variant: "outline", size: "sm", className: "mt-2" })}
          >
            <Pencil aria-hidden />
            Ubah isi pesan
          </Link>
        </details>
      )}

      {!list.isPending && reachable.length === 0 ? (
        <p className="rounded-[1.125rem] bg-muted p-4 text-base text-muted-foreground">
          {opened.length > 0
            ? "Selesai. Semua tamu di daftar ini sudah dibuka."
            : `Tidak ada tamu yang ${PENDING_TEXT[kind]} ${event?.name ?? ""}.`}
        </p>
      ) : (
        <ul className="-mx-3 flex max-h-[50dvh] flex-col overflow-y-auto">
          {reachable.map((guest, index) => (
            <li
              key={guest.id}
              className={`flex min-h-16 items-center justify-between gap-3 rounded-[1.125rem] px-3 py-2.5 ${index === 0 ? "bg-muted" : ""}`}
            >
              <div className="min-w-0">
                <p className="font-semibold break-words">{guest.displayName}</p>
                <p className="text-[0.9375rem] text-muted-foreground">
                  {guest.phone ? `+${guest.phone}` : `@${guest.instagram}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {guest.phone ? (
                  <Button
                    size="sm"
                    variant={index === 0 ? "default" : "outline"}
                    disabled={quota.blocked || noLink}
                    onClick={() => sendWhatsApp(guest)}
                  >
                    <MessageCircle aria-hidden />
                    Buka WhatsApp
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant={index === 0 ? "default" : "outline"}
                    disabled={noLink}
                    onClick={() => sendInstagram(guest)}
                  >
                    <Send aria-hidden />
                    Salin &amp; buka DM
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {more > 0 && (
        <p className="text-sm text-muted-foreground">
          Menampilkan 200 tamu pertama; sisanya muncul setelah daftar ini berkurang.
        </p>
      )}
      {unreachable > 0 && (
        <p className="text-sm text-muted-foreground">
          {unreachable} tamu belum punya nomor HP atau Instagram; lengkapi dulu lewat Ubah tamu.
        </p>
      )}

      {opened.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            Baru dibuka di sesi ini ({opened.length})
          </summary>
          <ul className="-mx-3 mt-2 flex flex-col">
            {opened.map((guest) => (
              <li
                key={guest.id}
                className="flex min-h-14 items-center justify-between gap-3 rounded-[1.125rem] px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="break-words">{guest.displayName}</span>
                  <span className="text-sm text-muted-foreground">Terkirim</span>
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={quota.blocked && !!guest.phone}
                    onClick={() => (guest.phone ? sendWhatsApp(guest) : sendInstagram(guest))}
                  >
                    Kirim lagi
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={mark.isPending}
                    onClick={() => undo(guest)}
                  >
                    Batalkan tanda
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
