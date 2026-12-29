import {
  type Event,
  GROUP_SIDES,
  type Group,
  type GroupSide,
  UNOPENED_LATE_DAYS,
} from "@wedding/shared";
import { X } from "lucide-react";
import { Button } from "@/components/kit/button";
import { Checkbox } from "@/components/kit/checkbox";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { Select } from "@/components/kit/select";
import { useSideLabels } from "../../lib/queries.js";

export type GuestFilter = {
  side: "" | GroupSide;
  groupId: string;
  eventId: string;
  /** Undangan terkirim tetapi belum dibuka; `late` = sudah lebih dari beberapa hari. */
  unopened: "" | "all" | "late";
  contact: "" | "instagram" | "none";
  rombongan: boolean;
  balasKondangan: boolean;
};

export const NO_FILTER: GuestFilter = {
  side: "",
  groupId: "",
  eventId: "",
  unopened: "",
  contact: "",
  rombongan: false,
  balasKondangan: false,
};

const UNOPENED_LABEL = {
  all: "Terkirim, belum dibuka",
  late: `Belum dibuka lebih dari ${UNOPENED_LATE_DAYS} hari`,
};
const CONTACT_LABEL = { instagram: "Hanya Instagram", none: "Belum ada kontak" };

type Lists = { groups: Group[]; events: Event[] };

/** Saringan yang aktif sebagai teks, masing-masing dengan cara melepasnya. */
function activeFilters(
  filter: GuestFilter,
  { groups, events }: Lists,
  sideLabels: Record<GroupSide, string>,
) {
  const items: [keyof GuestFilter, string | undefined | false][] = [
    ["side", filter.side && `Pihak ${sideLabels[filter.side]}`],
    [
      "groupId",
      filter.groupId && (groups.find((g) => g.id === filter.groupId)?.name ?? "Kelompok"),
    ],
    [
      "eventId",
      filter.eventId &&
        `Diundang ke ${events.find((e) => e.id === filter.eventId)?.name ?? "acara"}`,
    ],
    ["unopened", filter.unopened && UNOPENED_LABEL[filter.unopened]],
    ["contact", filter.contact && CONTACT_LABEL[filter.contact]],
    ["rombongan", filter.rombongan && "Rombongan"],
    ["balasKondangan", filter.balasKondangan && "Balas kondangan"],
  ];
  return items.flatMap(([key, label]) => (label ? [{ key, label }] : []));
}

export function countFilters(filter: GuestFilter): number {
  return Object.values(filter).filter(Boolean).length;
}

/** Saringan yang sedang berlaku, ditulis di atas daftar supaya tidak ada tamu yang terasa hilang. */
export function ActiveFilters({
  filter,
  onChange,
  ...lists
}: Lists & { filter: GuestFilter; onChange: (filter: GuestFilter) => void }) {
  const items = activeFilters(filter, lists, useSideLabels());
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(({ key, label }) => (
        <Button
          key={key}
          variant="secondary"
          size="sm"
          aria-label={`Lepas saringan ${label}`}
          onClick={() => onChange({ ...filter, [key]: NO_FILTER[key] })}
        >
          {label}
          <X aria-hidden />
        </Button>
      ))}
    </div>
  );
}

/** Lembar "Saring": pilihannya langsung berlaku, jumlah hasilnya tertulis di tombol bawah. */
export function FilterDialog({
  open,
  onClose,
  filter,
  onChange,
  total,
  groups,
  events,
  rsvpEventId,
  onRsvpEvent,
}: Lists & {
  open: boolean;
  onClose: () => void;
  filter: GuestFilter;
  onChange: (filter: GuestFilter) => void;
  total: number;
  /** Acara yang kehadirannya ditampilkan; pilihannya muncul bila ada lebih dari satu. */
  rsvpEventId: string;
  onRsvpEvent: (id: string) => void;
}) {
  const sideLabels = useSideLabels();
  const set = (patch: Partial<GuestFilter>) => onChange({ ...filter, ...patch });
  const rsvpEvents = events.filter((event) => event.hasRsvp);
  return (
    <Dialog open={open} onClose={onClose} title="Saring tamu" instant>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kelompok">
          {(id) => (
            <Select
              id={id}
              value={filter.groupId}
              onChange={(e) => set({ groupId: e.target.value })}
            >
              <option value="">Semua kelompok</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Pihak">
          {(id) => (
            <Select
              id={id}
              value={filter.side}
              onChange={(e) => set({ side: e.target.value as GuestFilter["side"] })}
            >
              <option value="">Semua pihak</option>
              {GROUP_SIDES.map((side) => (
                <option key={side} value={side}>
                  {sideLabels[side]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Diundang ke">
          {(id) => (
            <Select
              id={id}
              value={filter.eventId}
              onChange={(e) => set({ eventId: e.target.value })}
            >
              <option value="">Semua acara</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {rsvpEvents.length > 1 && (
          <Field label="Kehadiran di">
            {(id) => (
              <Select id={id} value={rsvpEventId} onChange={(e) => onRsvpEvent(e.target.value)}>
                {rsvpEvents.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Undangan">
          {(id) => (
            <Select
              id={id}
              value={filter.unopened}
              onChange={(e) => set({ unopened: e.target.value as GuestFilter["unopened"] })}
            >
              <option value="">Semua</option>
              <option value="all">{UNOPENED_LABEL.all}</option>
              <option value="late">{UNOPENED_LABEL.late}</option>
            </Select>
          )}
        </Field>
        <Field label="Kontak">
          {(id) => (
            <Select
              id={id}
              value={filter.contact}
              onChange={(e) => set({ contact: e.target.value as GuestFilter["contact"] })}
            >
              <option value="">Semua</option>
              <option value="instagram">{CONTACT_LABEL.instagram}</option>
              <option value="none">{CONTACT_LABEL.none}</option>
            </Select>
          )}
        </Field>
      </div>
      <div className="flex flex-wrap gap-x-6">
        <Checkbox checked={filter.rombongan} onChange={(e) => set({ rombongan: e.target.checked })}>
          Rombongan
        </Checkbox>
        <Checkbox
          checked={filter.balasKondangan}
          onChange={(e) => set({ balasKondangan: e.target.checked })}
        >
          Balas kondangan
        </Checkbox>
      </div>
      <DialogActions>
        <Button
          variant="outline"
          disabled={countFilters(filter) === 0}
          onClick={() => onChange(NO_FILTER)}
        >
          Atur ulang
        </Button>
        <Button onClick={onClose}>Lihat {total} tamu</Button>
      </DialogActions>
    </Dialog>
  );
}
