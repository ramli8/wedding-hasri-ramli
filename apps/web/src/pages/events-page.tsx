import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { type Event, eventInputSchema, formatEventDate } from "@wedding/shared";
import {
  CalendarDays,
  MapPin,
  MessageCircle,
  MessageSquareText,
  SquarePen,
  Trash2,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { DetailPanel, DetailRows, useDetail, useWide } from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { SwitchRow } from "@/components/kit/form-rows";
import { EmptyState, FormFooter } from "@/components/kit/invitation-kit";
import { Panel } from "@/components/kit/panel";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../lib/admin-api.js";
import { isoToWibDate, wibInputToIso } from "../lib/datetime.js";
import { eventsQuery, useRefresh } from "../lib/queries.js";
import { safeHref } from "../lib/safe-url.js";
import { jamAcara } from "./ticket/undangan/acara.js";

type Editing = { kind: "new" } | { kind: "edit"; event: Event } | null;

export function EventsPage() {
  const events = useQuery(eventsQuery);
  const isWide = useWide();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Event | null>(null);
  const all = events.data ?? [];
  const detail = useDetail(all, (event) => event.id);
  const current = isWide ? detail.item : null;
  const navigate = useNavigate();
  const editMessage = (event: Event) =>
    void navigate({ to: "/admin/pengaturan/pesan", search: { acara: event.id } });
  const actions: EventActions = {
    onEdit: (event) => setEditing({ kind: "edit", event }),
    onDelete: setDeleting,
  };

  return (
    <>
      <PageHeader
        title="Acara"
        // Saat masih kosong, tombolnya cukup satu: yang ada di kotak "Belum ada acara".
        actions={
          all.length > 0 && <AddButton noun="acara" onClick={() => setEditing({ kind: "new" })} />
        }
      />

      {events.isError && <Alert tone="error">{events.error.message}</Alert>}
      {events.isPending && <p className="text-muted-foreground">Memuat…</p>}
      {events.isSuccess && all.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada acara"
          addLabel="Tambah acara pertama"
          onAdd={() => setEditing({ kind: "new" })}
        />
      )}
      {all.length > 0 &&
        (isWide ? (
          <Panel>
            <FlatList>
              {all.map((event) => (
                <FlatRow
                  key={event.id}
                  title={event.name}
                  note={[dateOf(event), jamAcara(event), event.venueName]
                    .filter(Boolean)
                    .join(", ")}
                  end={`${event.invitedCount} tamu`}
                  selected={detail.markedId === event.id}
                  onClick={() => detail.open(event.id)}
                />
              ))}
            </FlatList>
          </Panel>
        ) : (
          all.map((event) => <EventPanel key={event.id} event={event} {...actions} />)
        ))}

      {current && (
        <DetailPanel
          open
          onClose={detail.close}
          title={current.name}
          note={dateOf(current)}
          onEdit={() => actions.onEdit(current)}
          more={[
            {
              label: "Isi pesan WhatsApp",
              icon: <MessageSquareText />,
              onSelect: () => editMessage(current),
            },
            { label: "Hapus", icon: <Trash2 />, onSelect: () => setDeleting(current) },
          ]}
          footer={
            <>
              {safeHref(current.mapsUrl) && (
                <Button variant="outline" size="xl" asChild>
                  <a href={safeHref(current.mapsUrl) ?? "#"} target="_blank" rel="noopener">
                    <MapPin aria-hidden />
                    Buka peta
                  </a>
                </Button>
              )}
              <Button variant="outline" size="xl" asChild>
                <Link to="/admin/tamu" search={{ acara: current.id, kirim: "antre" }}>
                  <MessageCircle aria-hidden />
                  Kirim pesan
                </Link>
              </Button>
              <Button size="xl" asChild>
                <Link to="/admin/tamu" search={{ acara: current.id }}>
                  Lihat {current.invitedCount} tamu
                </Link>
              </Button>
            </>
          }
        >
          <DetailRows
            rows={[
              ["Jam", jamAcara(current)],
              ["Tempat", current.venueName],
              ["Alamat", current.address],
              ["Check-in QR", current.checkinEnabled ? "Ya" : "Tidak"],
              ["RSVP", current.hasRsvp ? "Ya" : "Tidak"],
            ]}
          />
        </DetailPanel>
      )}

      <EventDialog editing={editing} onClose={() => setEditing(null)} />
      <DeleteEventDialog event={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

type EventActions = { onEdit: (event: Event) => void; onDelete: (event: Event) => void };

const dateOf = (event: Event) =>
  event.startsAt ? formatEventDate(event.startsAt) : "Tanggal belum diisi";

function EventMenu({ event, onEdit, onDelete }: { event: Event } & EventActions) {
  const navigate = useNavigate();
  return (
    <DataTableRowActions
      actions={[
        { label: "Ubah", icon: <SquarePen />, onSelect: () => onEdit(event) },
        {
          label: "Isi pesan WhatsApp",
          icon: <MessageSquareText />,
          onSelect: () =>
            void navigate({ to: "/admin/pengaturan/pesan", search: { acara: event.id } }),
        },
        {
          label: "Kirim pesan",
          icon: <MessageCircle />,
          onSelect: () =>
            void navigate({ to: "/admin/tamu", search: { acara: event.id, kirim: "antre" } }),
        },
        "separator",
        {
          label: "Hapus",
          icon: <Trash2 />,
          destructive: true,
          onSelect: () => onDelete(event),
        },
      ]}
    />
  );
}

/** HP: satu lembar per acara. */
function EventPanel({ event, ...actions }: { event: Event } & EventActions) {
  const time = jamAcara(event);
  const maps = safeHref(event.mapsUrl);
  return (
    <Panel padded>
      <div className="grid gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <h2 className="text-xl font-semibold tracking-[-0.01em] break-words">{event.name}</h2>
            <p className="text-base">{dateOf(event)}</p>
            {time && <p className="text-base text-muted-foreground">{time}</p>}
          </div>
          <EventMenu event={event} {...actions} />
        </div>
        <p className="flex justify-between gap-4 text-base">
          <span className="min-w-0 break-words">{event.venueName}</span>
          <span className="shrink-0 font-semibold">{event.invitedCount} tamu</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {maps && (
            <Button variant="outline" asChild>
              <a href={maps} target="_blank" rel="noopener">
                Buka peta
              </a>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to="/admin/tamu" search={{ acara: event.id }}>
              Lihat tamu
            </Link>
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function EventDialog({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  return (
    <Dialog
      open={editing !== null}
      onClose={onClose}
      wide
      title={editing?.kind === "edit" ? "Ubah acara" : "Tambah acara"}
    >
      {editing && (
        <EventForm event={editing.kind === "edit" ? editing.event : null} onDone={onClose} />
      )}
    </Dialog>
  );
}

function EventForm({ event, onDone }: { event: Event | null; onDone: () => void }) {
  const refresh = useRefresh();
  const events = useQuery(eventsQuery).data;
  const [name, setName] = useState(event?.name ?? "");
  // Acara cukup bertanggal; jam kedatangan diatur per kelompok (menu Kelompok).
  const [date, setDate] = useState(isoToWibDate(event?.startsAt));
  const [venueName, setVenueName] = useState(event?.venueName ?? "");
  const [address, setAddress] = useState(event?.address ?? "");
  const [mapsUrl, setMapsUrl] = useState(event?.mapsUrl ?? "");
  // Acara baru: RSVP langsung aktif; Check-in QR aktif hanya bila belum ada acara lain yang
  // memakainya, karena scanner melayani satu acara (yang paling awal bila lebih dari satu).
  const otherCheckin = (events ?? []).some((e) => e.checkinEnabled && e.id !== event?.id);
  const [checkinEnabled, setCheckinEnabled] = useState(event?.checkinEnabled ?? !otherCheckin);
  const [hasRsvp, setHasRsvp] = useState(event?.hasRsvp ?? true);
  const [errors, setErrors] = useState<Partial<Record<"name" | "mapsUrl", string>>>({});
  const startsAt = date ? wibInputToIso(`${date}T00:00`) : null;

  const save = useMutation({
    mutationFn: () => {
      // Kode singkat tidak diisi admin: dibuat server dari nama (lihat services/events.ts).
      const input = {
        name,
        startsAt,
        endsAt: null,
        venueName,
        address,
        mapsUrl,
        checkinEnabled,
        hasRsvp,
      };
      return event ? adminApi.events.update(event.id, input) : adminApi.events.create(input);
    },
    meta: { toast: event ? "Acara diperbarui" : "Acara ditambahkan" },
    onSuccess: async () => {
      await refresh("events", "public");
      onDone();
    },
  });

  function onSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    // Aturan yang sama dengan server dicek di sini agar pesannya tampil di bawah kolomnya.
    const next: typeof errors = {};
    const parsed = eventInputSchema.safeParse({ name, startsAt, mapsUrl });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "name" || field === "mapsUrl") next[field] ??= issue.message;
      }
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Nama acara" required error={errors.name}>
        {(id) => (
          <Input
            placeholder="Resepsi"
            id={id}
            autoFocus={!event}
            value={name}
            aria-invalid={!!errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
        )}
      </Field>

      <Field label="Tanggal">
        {(id) => (
          <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        )}
      </Field>

      <Field label="Nama tempat">
        {(id) => (
          <Input
            id={id}
            placeholder="Gedung Graha Bunga"
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
          />
        )}
      </Field>
      <Field label="Alamat">
        {(id) => (
          <Textarea
            id={id}
            rows={2}
            placeholder="Jl. Mawar No. 1, Surabaya"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        )}
      </Field>
      <Field label="Link Google Maps" error={errors.mapsUrl}>
        {(id) => (
          <Input
            id={id}
            type="url"
            inputMode="url"
            placeholder="https://maps.app.goo.gl/…"
            value={mapsUrl}
            onChange={(e) => {
              setMapsUrl(e.target.value);
              setErrors((current) => ({ ...current, mapsUrl: undefined }));
            }}
          />
        )}
      </Field>

      <SwitchRow title="Check-in QR" checked={checkinEnabled} onCheckedChange={setCheckinEnabled} />
      <SwitchRow title="RSVP" checked={hasRsvp} onCheckedChange={setHasRsvp} />

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

function DeleteEventDialog({ event, onClose }: { event: Event | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.events.remove(id),
    meta: { toast: "Acara dihapus" },
    onSuccess: async () => {
      await refresh("events", "guests", "groups", "public");
      onClose();
    },
  });

  return (
    <Dialog open={event !== null} onClose={onClose} title={`Hapus acara "${event?.name}"?`}>
      {event && (
        <>
          <p>
            {event.invitedCount > 0
              ? `${event.invitedCount} tamu diundang ke acara ini. Undangan dan jam sesi kelompok untuk acara ini ikut terhapus; tamunya tetap ada.`
              : "Jam sesi kelompok untuk acara ini ikut terhapus."}
          </p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(event.id)}
              disabled={remove.isPending}
            >
              Hapus acara
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
