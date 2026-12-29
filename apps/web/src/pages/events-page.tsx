import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { type Event, eventInputSchema, formatEventDate } from "@wedding/shared";
import { CalendarDays, MapPin, MessageSquareText, SquarePen, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { TitleCell } from "@/components/data-table/compact-row";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { SwitchRow } from "@/components/kit/form-rows";
import { EmptyState, FormFooter } from "@/components/kit/invitation-kit";
import { Panel } from "@/components/kit/panel";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { adminApi } from "../lib/admin-api.js";
import { isoToWibDate, wibInputToIso } from "../lib/datetime.js";
import { eventsQuery, useRefresh } from "../lib/queries.js";
import { safeHref } from "../lib/safe-url.js";
import { jamAcara } from "./ticket/undangan/acara.js";

type Editing = { kind: "new" } | { kind: "edit"; event: Event } | null;

export function EventsPage() {
  const events = useQuery(eventsQuery);
  const isMobile = useIsMobile();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Event | null>(null);
  const all = events.data ?? [];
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
          description="Mulai dengan acara utama, misalnya Akad Nikah atau Resepsi. Tamu diundang per acara."
          addLabel="Tambah acara pertama"
          onAdd={() => setEditing({ kind: "new" })}
        />
      )}
      {all.length > 0 &&
        (isMobile ? (
          all.map((event) => <EventPanel key={event.id} event={event} {...actions} />)
        ) : (
          <EventTable events={all} {...actions} />
        ))}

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
  const maps = safeHref(event.mapsUrl);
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
        ...(maps
          ? [
              {
                label: "Buka peta",
                icon: <MapPin />,
                onSelect: () => void window.open(maps, "_blank", "noopener"),
              },
            ]
          : []),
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

/** Tamu acara ini, dan Kirim beruntun yang sudah tersaring ke acara ini. */
function EventLinks({ event, guests }: { event: Event; guests: string }) {
  return (
    <>
      <Button variant="outline" asChild>
        <Link to="/admin/tamu" search={{ acara: event.id }}>
          {guests}
        </Link>
      </Button>
      <Button variant="outline" asChild>
        <Link to="/admin/tamu" search={{ acara: event.id, kirim: "antre" }}>
          Kirim pesan
        </Link>
      </Button>
    </>
  );
}

function EventTable({ events, ...actions }: { events: Event[] } & EventActions) {
  const columns: ColumnDef<Event, unknown>[] = [
    {
      id: "tanggal",
      header: "Tanggal",
      cell: ({ row }) => <TitleCell title={dateOf(row.original)} note={jamAcara(row.original)} />,
    },
    {
      id: "acara",
      header: "Acara",
      cell: ({ row }) => (
        <TitleCell
          title={row.original.name}
          note={row.original.venueName}
          onOpen={() => actions.onEdit(row.original)}
        />
      ),
    },
    {
      id: "tamu",
      header: "Tamu",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{row.original.invitedCount}</span>
      ),
      meta: { className: "text-end" },
    },
    {
      id: "aksi",
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-2">
          <EventLinks event={row.original} guests="Lihat tamu" />
          <EventMenu event={row.original} {...actions} />
        </div>
      ),
    },
  ];
  return <DataTable columns={columns} data={events} getRowId={(event) => event.id} hideToolbar />;
}

/** HP: satu lembar per acara. */
function EventPanel({ event, ...actions }: { event: Event } & EventActions) {
  const time = jamAcara(event);
  return (
    <Panel>
      <div className="flex items-center gap-3 px-4 pt-3">
        <button
          type="button"
          onClick={() => actions.onEdit(event)}
          className="grid min-w-0 flex-1 gap-0.5 text-start"
        >
          <span className="text-base font-semibold break-words">{event.name}</span>
          {event.venueName && (
            <span className="truncate text-sm text-muted-foreground">{event.venueName}</span>
          )}
        </button>
        <div className="-me-2">
          <EventMenu event={event} {...actions} />
        </div>
      </div>
      <p className="flex justify-between gap-3 px-4 pt-2 text-[0.9375rem]">
        {dateOf(event)}
        {time && <span className="font-semibold">{time}</span>}
      </p>
      <div className="grid grid-cols-2 gap-2 p-4 pt-3">
        <EventLinks event={event} guests={`${event.invitedCount} tamu`} />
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
      await refresh("events");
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
      await refresh("events", "guests", "groups");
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
