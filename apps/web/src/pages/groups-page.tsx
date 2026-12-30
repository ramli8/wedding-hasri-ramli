import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import {
  type Event,
  formatSessionTime,
  GROUP_SIDES,
  type Group,
  type GroupSide,
} from "@wedding/shared";
import { Trash2, Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable } from "@/components/data-table/data-table";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Checkbox } from "@/components/kit/checkbox";
import { DetailPanel, DetailRows, useDetail } from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { SwitchRow } from "@/components/kit/form-rows";
import { EmptyState, FormFooter } from "@/components/kit/invitation-kit";
import { Segmented } from "@/components/kit/segmented";
import { Select } from "@/components/kit/select";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { adminApi } from "../lib/admin-api.js";
import { ApiError } from "../lib/api.js";
import { isoToWibDate, isoToWibTime, wibTimeToIso } from "../lib/datetime.js";
import { eventsQuery, groupsQuery, useRefresh, useSideLabels } from "../lib/queries.js";

type Editing = { kind: "new" } | { kind: "edit"; group: Group } | null;

/** Isian jam datang satu acara: jam mulai, dan jam selesai atau "sampai selesai". */
type SessionDraft = { start: string; end: string; untilEnd: boolean };

/**
 * Isian awal saat admin memilih "Jam tertentu". Sengaja jam tetap: kolom jam yang kosong di HP
 * membuka pemilih pada jam sekarang, yang tidak ada hubungannya dengan jam acara.
 */
const DEFAULT_SESSION: SessionDraft = { start: "09:00", end: "11:00", untilEnd: false };

/**
 * Satu acara di formulir kelompok: dicentang bila kelompok ini diundang, lalu Jam bebas atau Jam
 * tertentu (mulai – selesai/sampai selesai).
 */
function EventRow({
  event,
  invited,
  onInvitedChange,
  value,
  onChange,
}: {
  event: Event;
  invited: boolean;
  onInvitedChange: (invited: boolean) => void;
  value: SessionDraft | null;
  onChange: (patch: Partial<SessionDraft> | null) => void;
}) {
  const noDate = !event.startsAt;
  return (
    <div className="grid gap-3 rounded-[1.125rem] bg-muted p-4">
      <Checkbox checked={invited} onChange={(e) => onInvitedChange(e.target.checked)}>
        <span className="text-base font-semibold">{event.name}</span>
      </Checkbox>
      {invited && (
        <Segmented
          label={`Jam datang ${event.name}`}
          disabled={noDate}
          options={[
            { value: "bebas", label: "Jam bebas" },
            { value: "tertentu", label: "Jam tertentu" },
          ]}
          value={value === null ? "bebas" : "tertentu"}
          onChange={(next) => onChange(next === "bebas" ? null : {})}
        />
      )}
      {invited && noDate && (
        <p className="text-sm text-muted-foreground">Isi tanggal acara ini dulu di menu Acara.</p>
      )}
      {invited && value && (
        <div className="grid grid-cols-2 gap-3 *:data-[slot=field]:min-w-0">
          <Field label="Mulai">
            {(id) => (
              <Input
                id={id}
                type="time"
                className="bg-card"
                value={value.start}
                onChange={(e) => onChange({ start: e.target.value })}
              />
            )}
          </Field>
          <Field label="Selesai">
            {(id) => (
              <Input
                id={id}
                type="time"
                className="bg-card"
                disabled={value.untilEnd}
                value={value.untilEnd ? "" : value.end}
                onChange={(e) => onChange({ end: e.target.value })}
              />
            )}
          </Field>
          <Checkbox
            checked={value.untilEnd}
            onChange={(e) => onChange({ untilEnd: e.target.checked })}
            className="col-span-full"
          >
            Sampai selesai
          </Checkbox>
        </div>
      )}
    </div>
  );
}

/** Acara yang diundang, urut seperti daftar acara. Jam hanya ditulis bila bukan jam bebas. */
const invitedTo = (group: Group, events: Event[]): string =>
  events
    .filter((event) => group.eventIds.includes(event.id))
    .map((event) => {
      const session = group.sessions.find((s) => s.eventId === event.id);
      return session
        ? `${event.name} ${formatSessionTime(session.startsAt, session.endsAt).replace(" WIB", "")}`
        : event.name;
    })
    .join(", ") || "Belum diundang ke acara";

export function GroupsPage() {
  const labels = useSideLabels();
  const isMobile = useIsMobile();
  const groups = useQuery(groupsQuery);
  const eventList = useQuery(eventsQuery).data;
  const events = eventList ?? [];
  const [tab, setTab] = useState("semua");
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Group | null>(null);
  const all = groups.data ?? [];
  const shown = all.filter((group) => tab === "semua" || group.side === tab);
  const detail = useDetail(shown, (group) => group.id, { pool: all });
  const current = detail.item;

  const columns: ColumnDef<Group, unknown>[] = [
    {
      id: "kelompok",
      header: "Kelompok",
      cell: ({ row, table }) => {
        const group = row.original;
        const onOpen = () => detail.open(group.id);
        return isMobile ? (
          <CompactRow
            row={row}
            table={table}
            title={group.name}
            lead={eventList ? invitedTo(group, events) : ""}
            details={[group.isVip && "VIP"]}
            end={<span className="font-semibold">{group.guestCount} tamu</span>}
            onOpen={onOpen}
          />
        ) : (
          <TitleCell
            title={group.name}
            note={[eventList && invitedTo(group, events), group.isVip && "VIP"]
              .filter(Boolean)
              .join(" · ")}
            onOpen={onOpen}
          />
        );
      },
      meta: { card: "title" },
    },
    {
      id: "pihak",
      header: "Pihak",
      cell: ({ row }) => <span className="text-muted-foreground">{labels[row.original.side]}</span>,
      meta: { card: "hidden" },
    },
    {
      id: "tamu",
      header: "Tamu",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{row.original.guestCount} tamu</span>
      ),
      meta: { card: "hidden", className: "text-end" },
    },
  ];

  return (
    <>
      <PageHeader
        title="Kelompok"
        // Saat masih kosong, tombolnya cukup satu: yang ada di kotak "Belum ada kelompok".
        actions={
          all.length > 0 && (
            <AddButton noun="kelompok" onClick={() => setEditing({ kind: "new" })} />
          )
        }
      />

      {groups.isError && <Alert tone="error">{groups.error.message}</Alert>}
      {groups.isSuccess && all.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada kelompok"
          addLabel="Tambah kelompok pertama"
          onAdd={() => setEditing({ kind: "new" })}
        />
      ) : (
        <DataTable
          columns={columns}
          data={all}
          getRowId={(group) => group.id}
          selectedId={detail.markedId}
          hideToolbar
          emptyText={groups.isPending ? "Memuat…" : "Tidak ada kelompok"}
          tabs={{
            label: "Kelompok menurut pihak",
            value: tab,
            onChange: (next) => {
              setTab(next);
              detail.reset();
            },
            items: GROUP_SIDES.filter(
              (side) => side === tab || all.some((group) => group.side === side),
            ).map((side) => ({
              value: side,
              label: labels[side],
              match: (group: Group) => group.side === side,
            })),
          }}
        />
      )}

      {current && (
        <DetailPanel
          open
          onClose={detail.close}
          title={current.name}
          note={[`Pihak ${labels[current.side]}`, current.isVip && "VIP"]
            .filter(Boolean)
            .join(" · ")}
          onEdit={() => setEditing({ kind: "edit", group: current })}
          more={[{ label: "Hapus", icon: <Trash2 />, onSelect: () => setDeleting(current) }]}
          footer={
            <Button size="xl" asChild>
              <Link to="/admin/tamu" search={{ kelompok: current.id }}>
                Lihat {current.guestCount} tamu
              </Link>
            </Button>
          }
        >
          <DetailRows
            rows={events.map((event) => {
              const session = current.sessions.find((s) => s.eventId === event.id);
              if (!current.eventIds.includes(event.id))
                return [
                  event.name,
                  <span key={event.id} className="text-muted-foreground">
                    Tidak diundang
                  </span>,
                ];
              return [
                event.name,
                session ? formatSessionTime(session.startsAt, session.endsAt) : "Jam bebas",
              ];
            })}
          />
        </DetailPanel>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        wide
        title={editing?.kind === "edit" ? "Ubah kelompok" : "Tambah kelompok"}
      >
        {editing && (
          <GroupForm
            group={editing.kind === "edit" ? editing.group : null}
            events={events}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <DeleteGroupDialog
        group={deleting}
        groups={groups.data ?? []}
        onClose={() => setDeleting(null)}
        onDeleted={detail.close}
      />
    </>
  );
}

function GroupForm({
  group,
  events,
  onDone,
}: {
  group: Group | null;
  events: Event[];
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const labels = useSideLabels();
  const [name, setName] = useState(group?.name ?? "");
  const [isVip, setIsVip] = useState(group?.isVip ?? false);
  const [side, setSide] = useState<GroupSide>(group?.side ?? "both");
  // Kelompok baru belum diundang ke acara apa pun; admin mencentang acara yang diundang.
  const [eventIds, setEventIds] = useState<string[]>(() => group?.eventIds ?? []);
  const setInvited = (eventId: string, invited: boolean) => {
    setEventIds((current) =>
      invited ? [...current, eventId] : current.filter((id) => id !== eventId),
    );
    if (!invited) setSession(eventId, null);
  };
  // Jam datang per acara (WIB). Acara yang tidak ada di sini = jam bebas. Jam disimpan sebagai
  // nilai input time ("10:00"); tanggalnya diambil dari tanggal acara saat disimpan.
  const [sessions, setSessions] = useState<Record<string, SessionDraft>>(() =>
    Object.fromEntries(
      (group?.sessions ?? []).map((s) => [
        s.eventId,
        {
          start: isoToWibTime(s.startsAt),
          end: s.endsAt ? isoToWibTime(s.endsAt) : "",
          untilEnd: s.endsAt === null,
        },
      ]),
    ),
  );

  const setSession = (eventId: string, patch: Partial<SessionDraft> | null) =>
    setSessions((current) => {
      const next = { ...current };
      if (patch === null) delete next[eventId];
      else next[eventId] = { ...DEFAULT_SESSION, ...current[eventId], ...patch };
      return next;
    });

  const save = useMutation({
    mutationFn: () => {
      const input = {
        name,
        isVip,
        side,
        eventIds,
        sessions: Object.entries(sessions).flatMap(([eventId, range]) => {
          const date = isoToWibDate(events.find((e) => e.id === eventId)?.startsAt);
          const startsAt = wibTimeToIso(date, range.start);
          const endsAt = range.untilEnd ? null : wibTimeToIso(date, range.end);
          return startsAt && (range.untilEnd || endsAt) ? [{ eventId, startsAt, endsAt }] : [];
        }),
      };
      return group ? adminApi.groups.update(group.id, input) : adminApi.groups.create(input);
    },
    meta: { toast: group ? "Kelompok diperbarui" : "Kelompok ditambahkan" },
    onSuccess: async () => {
      await refresh("groups", "guests");
      onDone();
    },
  });

  // "Jam tertentu" wajib berisi jam mulai, dan jam selesai bila tidak "sampai selesai".
  const halfSession = events.find((e) => {
    const range = sessions[e.id];
    return range && (!range.start || (!range.untilEnd && !range.end));
  });
  const backwardSession = events.find((e) => {
    const range = sessions[e.id];
    return range && !range.untilEnd && range.start && range.end && range.end <= range.start;
  });

  // Mengubah acara kelompok ikut mengubah undangan tamunya: beri tahu sebelum disimpan.
  const before = group?.eventIds ?? [];
  const removed = events.filter((e) => before.includes(e.id) && !eventIds.includes(e.id));
  const added = events.filter((e) => !before.includes(e.id) && eventIds.includes(e.id));
  const members = group?.guestCount ?? 0;
  const names = (list: Event[]) => list.map((e) => e.name).join(", ");

  const noEvent = events.length > 0 && eventIds.length === 0;

  // Pesan "belum lengkap" baru tampil setelah admin menekan Simpan, bukan saat sedang mengisi.
  const [tried, setTried] = useState(false);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (noEvent || halfSession || backwardSession) return;
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4">
        <Field label="Nama kelompok" required>
          {(id) => (
            <Input
              id={id}
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Pihak">
          {(id) => (
            <Select id={id} value={side} onChange={(e) => setSide(e.target.value as GroupSide)}>
              {GROUP_SIDES.map((value) => (
                <option key={value} value={value}>
                  {labels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <SwitchRow title="VIP" checked={isVip} onCheckedChange={setIsVip} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">Acara dan jam datang</legend>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada acara.</p>
        ) : (
          events.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              invited={eventIds.includes(event.id)}
              onInvitedChange={(invited) => setInvited(event.id, invited)}
              value={sessions[event.id] ?? null}
              onChange={(patch) => setSession(event.id, patch)}
            />
          ))
        )}
      </fieldset>

      {members > 0 && (removed.length > 0 || added.length > 0) && (
        <Alert>
          {added.length > 0 && `${members} tamu kelompok ini ikut diundang ke ${names(added)}. `}
          {removed.length > 0 && `${members} tamu kelompok ini dicabut dari ${names(removed)}.`}
        </Alert>
      )}

      {tried && noEvent && <Alert tone="error">Centang minimal satu acara.</Alert>}
      {tried && halfSession && (
        <Alert tone="error">
          Jam datang di {halfSession.name} belum lengkap. Isi jam mulai dan selesai, centang "Sampai
          selesai", atau pilih "Jam bebas".
        </Alert>
      )}
      {tried && !halfSession && backwardSession && (
        <Alert tone="error">Jam selesai di {backwardSession.name} harus setelah jam mulai.</Alert>
      )}
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

function DeleteGroupDialog({
  group,
  groups,
  onClose,
  onDeleted,
}: {
  group: Group | null;
  groups: Group[];
  onClose: () => void;
  onDeleted: () => void;
}) {
  return (
    <Dialog open={group !== null} onClose={onClose} title={`Hapus kelompok "${group?.name}"?`}>
      {group && (
        <DeleteGroupBody group={group} groups={groups} onClose={onClose} onDeleted={onDeleted} />
      )}
    </Dialog>
  );
}

function DeleteGroupBody({
  group,
  groups,
  onClose,
  onDeleted,
}: {
  group: Group;
  groups: Group[];
  onClose: () => void;
  onDeleted: () => void;
}) {
  const refresh = useRefresh();
  const others = groups.filter((g) => g.id !== group.id);
  // Tamu wajib berkelompok: tamu kelompok ini dipindah dulu ke kelompok lain, lalu kelompok dihapus.
  const [moveTo, setMoveTo] = useState("");
  const [inTrash, setInTrash] = useState(false);
  const hasGuests = group.guestCount > 0 || inTrash;
  const stuck = hasGuests && others.length === 0;
  const remove = useMutation({
    mutationFn: () => adminApi.groups.remove(group.id, hasGuests ? moveTo : undefined),
    meta: { toast: "Kelompok dihapus" },
    // Tamunya tinggal di tempat sampah: tidak ikut terhitung, tetapi tetap harus dipindahkan.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) setInTrash(true);
    },
    onSuccess: async () => {
      onDeleted();
      await refresh("groups", "guests");
      onClose();
    },
  });

  return (
    <>
      {stuck ? (
        <p>
          Kelompok ini masih punya {group.guestCount || "tamu di tempat sampah"}
          {group.guestCount > 0 && " tamu"} dan tidak ada kelompok lain untuk menampungnya. Buat
          kelompok lain dulu.
        </p>
      ) : hasGuests ? (
        <Field
          label={
            group.guestCount > 0
              ? `Pindahkan ${group.guestCount} tamu ke`
              : "Pindahkan tamu di tempat sampah ke"
          }
          hint="Tamunya tetap ada; kelompok dan acaranya ikut kelompok tujuan."
        >
          {(id) => (
            <Select id={id} value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
              <option value="" disabled>
                Pilih kelompok
              </option>
              {others.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : (
        <p>Jam datang kelompok ini ikut terhapus.</p>
      )}
      {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
      <DialogActions>
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          variant="destructive"
          onClick={() => remove.mutate()}
          disabled={remove.isPending || stuck || (hasGuests && !moveTo)}
        >
          {hasGuests ? "Pindahkan & hapus" : "Hapus kelompok"}
        </Button>
      </DialogActions>
    </>
  );
}
