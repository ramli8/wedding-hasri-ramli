import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import type { ColumnDef, PaginationState, Table } from "@tanstack/react-table";
import { type Group, type Guest, isRsvpClosed } from "@wedding/shared";
import {
  BellRing,
  Calculator,
  CircleCheck,
  Download,
  FolderInput,
  ListChecks,
  Printer,
  Trash2,
  Undo2,
  Upload,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTableBulkActions } from "@/components/data-table/bulk-actions";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, PAGE_SIZE, useFresh } from "@/components/data-table/data-table";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { selectColumn } from "@/components/data-table/select-column";
import { SelectDone } from "@/components/data-table/select-done";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { EmptyState, FormFooter } from "@/components/kit/invitation-kit";
import { ListBar } from "@/components/kit/panel";
import { SearchInput } from "@/components/kit/search-input";
import { Select } from "@/components/kit/select";
import { TabBar } from "@/components/kit/tab-bar";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { useDebounced } from "@/hooks/use-debounced";
import { useIsMobile } from "@/hooks/use-mobile";
import { adminApi, downloads } from "../../lib/admin-api.js";
import {
  eventsQuery,
  groupsQuery,
  guestQuery,
  guestsQuery,
  rsvpQuery,
  settingsQuery,
  useRefresh,
} from "../../lib/queries.js";
import {
  ANSWER_LABEL,
  answerText,
  hasContact,
  invitationTo,
  inviteStatus,
  isSent,
  rsvpDeadlineText,
} from "../../lib/rsvp.js";
import { PortionsDialog } from "../rsvp-portions.js";
import { ReminderDialog } from "../rsvp-reminder-dialog.js";
import { AnswerMenu, type RsvpEvent } from "./answer.js";
import {
  ActiveFilters,
  countFilters,
  FilterDialog,
  type GuestFilter,
  NO_FILTER,
} from "./guest-filter.js";
import { type GuestEditing, GuestFormDialog } from "./guest-form-dialog.js";
import { contactOf, GuestSheet, marksOf } from "./guest-sheet.js";
import { QrDialog } from "./qr-dialog.js";
import { SendDialog } from "./send-dialog.js";
import { SendQueueDialog } from "./send-queue-dialog.js";

const idOf = (guest: Guest) => guest.id;

type Bulk = { ids: string[]; done: () => void } | null;
/** Dialog yang sedang terbuka untuk satu tamu. */
type Active = { id: string; view: "rincian" | "kirim" | "qr" } | null;

/**
 * Tamu yang dialognya terbuka. Dibaca sendiri, bukan dari daftar: tamu yang jawabannya baru dicatat
 * pindah tab, dan dialognya tidak boleh ikut tertutup.
 */
function useActiveGuest(id: string | undefined, items: Guest[]): Guest | null {
  const query = useQuery({
    ...guestQuery(id ?? ""),
    enabled: id !== undefined,
    placeholderData: items.find((guest) => guest.id === id),
  });
  return id ? (query.data ?? null) : null;
}

/**
 * Tamu: undangan dan kehadirannya dalam satu daftar. Tab membagi tamu menurut langkah berikutnya
 * (belum dikirimi, belum menjawab) dan jawabannya; kehadiran diganti langsung di baris atau
 * rinciannya.
 */
export function GuestsPage() {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  // Parameter URL (divalidasi di router.tsx): ?tab=, ?tamu=<id> (dari pencarian), ?acara=<id> (dari
  // kartu Acara), ?kelompok=<id> (dari halaman Kelompok), ?kirim=antre|tanggal|jelang (dari Beranda:
  // buka Kirim beruntun), ?saring=belum-dibuka(-lama) (dari Beranda).
  const params = useSearch({ from: "/app/admin/tamu" });
  const setParams = (patch: Partial<typeof params>) =>
    void navigate({
      from: "/admin/tamu",
      to: "/admin/tamu",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    });

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GuestFilter>(NO_FILTER);
  const { acara, kelompok, saring } = params;
  // Tautan dari halaman lain mengganti parameter URL tanpa memuat ulang halaman.
  useEffect(() => {
    if (!acara && !kelompok && !saring) return;
    setSearch("");
    setFilter({
      ...NO_FILTER,
      eventId: acara ?? "",
      groupId: kelompok ?? "",
      unopened: saring === "belum-dibuka-lama" ? "late" : saring ? "all" : "",
    });
  }, [acara, kelompok, saring]);

  const [trash, setTrash] = useState(false);
  const [rsvpEventId, setRsvpEventId] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(params.kirim !== undefined);
  useEffect(() => {
    if (params.kirim) setQueueOpen(true);
  }, [params.kirim]);
  const closeQueue = () => {
    setQueueOpen(false);
    // Parameter ?kirim dihapus agar antrean tidak terbuka lagi saat halaman dimuat ulang.
    if (params.kirim) setParams({ kirim: undefined });
  };

  const [bulk, setBulk] = useState<Bulk>(null);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const { fresh, addFresh, clearFresh } = useFresh();

  const q = useDebounced(search.trim(), 300);
  const tab = trash ? undefined : params.tab;
  const guests = useQuery(
    guestsQuery({
      q,
      groupId: filter.groupId,
      side: filter.side || undefined,
      eventId: filter.eventId,
      unopened: filter.unopened || undefined,
      onlyInstagram: filter.contact === "instagram",
      noContact: filter.contact === "none",
      rombongan: filter.rombongan,
      balasKondangan: filter.balasKondangan,
      tab,
      rsvpEventId: rsvpEventId || undefined,
      deleted: trash,
      fresh: fresh.join(",") || undefined,
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
    }),
  );
  const groups = useQuery(groupsQuery);
  const events = useQuery(eventsQuery);
  const settings = useQuery(settingsQuery);

  const [editing, setEditing] = useState<GuestEditing>(null);
  const [active, setActive] = useState<Active>(null);
  const [selecting, setSelecting] = useState(false);
  const [deleting, setDeleting] = useState<Guest[]>([]);
  /** Pengingat RSVP untuk semua yang belum menjawab, atau hanya tamu terpilih. */
  const [reminding, setReminding] = useState<"semua" | string[] | null>(null);
  const [portionsOpen, setPortionsOpen] = useState(false);

  // Dari pencarian: buka rincian tamunya, lalu bersihkan alamatnya.
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saat parameternya datang
  useEffect(() => {
    if (!params.tamu) return;
    setActive({ id: params.tamu, view: "rincian" });
    setParams({ tamu: undefined });
  }, [params.tamu]);

  // Setiap perubahan saringan kembali ke halaman 1, tanpa tamu baru yang ditahan di atas.
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saringan yang mereset halaman
  useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
    clearFresh();
  }, [q, filter, tab, trash, rsvpEventId]);

  const refresh = useRefresh();
  const restore = useMutation({
    mutationFn: (id: string) => adminApi.guests.restore(id),
    meta: { toast: "Tamu dipulihkan" },
    onSuccess: () => refresh("guests", "groups", "events", "home"),
  });

  const groupById = useMemo(
    () => new Map<string, Group>((groups.data ?? []).map((g) => [g.id, g])),
    [groups.data],
  );
  const groupOf = (guest: Guest | null) =>
    guest?.groupId ? groupById.get(guest.groupId) : undefined;
  const items = guests.data?.items ?? [];
  const total = guests.data?.total ?? 0;
  const counts = guests.data?.counts;
  const rsvpEvent = guests.data?.rsvpEvent ?? null;
  const closed = rsvpEvent !== null && isRsvpClosed(rsvpEvent.startsAt);
  const activeGuest = useActiveGuest(active?.id, items);
  const shown = (view: NonNullable<Active>["view"]) => (active?.view === view ? activeGuest : null);
  const close = () => setActive(null);

  const rsvp = useQuery({
    ...rsvpQuery(rsvpEvent?.id),
    enabled: rsvpEvent !== null && (reminding !== null || portionsOpen),
  });
  const remindRows = (rsvp.data?.items ?? []).filter(
    (row) => reminding === "semua" || reminding?.includes(row.guestId),
  );

  const columns = columnsFor({
    isMobile,
    trash,
    rsvpEvent,
    groupOf,
    restoring: restore.isPending,
    onOpen: (guest) => setActive({ id: guest.id, view: "rincian" }),
    onSend: (guest) => setActive({ id: guest.id, view: "kirim" }),
    onQr: (guest) => setActive({ id: guest.id, view: "qr" }),
    onEdit: (guest) => setEditing({ kind: "edit", guest }),
    onDelete: (guest) => setDeleting([guest]),
    onRestore: (guest) => restore.mutate(guest.id),
  });

  const filterCount = countFilters(filter);
  const isFiltered = Boolean(search || filterCount || tab || trash);
  // Belum ada tamu sama sekali: cukup satu ajakan, seperti menu Acara dan Kelompok.
  const empty = guests.isSuccess && total === 0 && !isFiltered && counts?.semua === 0;
  const canRemind = tab === "belum_jawab" && !closed && (counts?.belum_jawab ?? 0) > 0;
  const lists = { groups: groups.data ?? [], events: events.data ?? [] };

  return (
    <>
      <PageHeader
        title={trash ? "Tamu yang dihapus" : "Tamu"}
        actions={
          trash ? (
            <Button variant="outline" size="lg" onClick={() => setTrash(false)}>
              Kembali
            </Button>
          ) : empty ? undefined : (
            <>
              <Button
                variant="outline"
                size="lg"
                className="max-md:hidden"
                onClick={() => (canRemind ? setReminding("semua") : setQueueOpen(true))}
              >
                {canRemind ? "Kirim pengingat" : "Kirim beruntun"}
              </Button>
              <AddButton noun="tamu" onClick={() => setEditing({ kind: "new" })} />
              <MoreMenu
                items={[
                  {
                    phone: !canRemind,
                    label: "Kirim beruntun",
                    icon: <ListChecks />,
                    onSelect: () => setQueueOpen(true),
                  },
                  {
                    phone: true,
                    label: "Pilih tamu",
                    icon: <CircleCheck />,
                    onSelect: () => setSelecting(true),
                  },
                  rsvpEvent !== null && {
                    label: "Perkiraan porsi",
                    icon: <Calculator />,
                    onSelect: () => setPortionsOpen(true),
                  },
                  { separator: true },
                  { label: "Impor dari spreadsheet", icon: <Upload />, to: "/admin/tamu/impor" },
                  { label: "Ekspor Excel", icon: <Download />, href: downloads.guestsXlsx },
                  { label: "Cetak kartu QR", icon: <Printer />, to: "/admin/tamu/cetak" },
                  {
                    label: "Tamu yang dihapus",
                    icon: <Trash2 />,
                    onSelect: () => setTrash(true),
                  },
                ]}
              />
            </>
          )
        }
      />

      {guests.isError && <Alert tone="error">{guests.error.message}</Alert>}
      {restore.error && <Alert tone="error">{restore.error.message}</Alert>}

      {empty && groups.isSuccess && groups.data.length === 0 ? (
        // Tamu wajib berkelompok: tanpa kelompok, tamu belum bisa ditambahkan.
        <EmptyState
          icon={Users}
          title="Buat kelompok dulu"
          description="Setiap tamu wajib masuk satu kelompok."
          addLabel="Buat kelompok"
          onAdd={() => void navigate({ to: "/admin/kelompok" })}
        />
      ) : empty ? (
        <EmptyState
          icon={Users}
          title="Belum ada tamu"
          addLabel="Tambah tamu pertama"
          onAdd={() => setEditing({ kind: "new" })}
        >
          <Link
            to="/admin/tamu/impor"
            className="text-sm font-medium underline underline-offset-4 hover:opacity-80"
          >
            atau impor dari spreadsheet
          </Link>
        </EmptyState>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          getRowId={idOf}
          fresh={fresh}
          selecting={selecting}
          onSelectingChange={setSelecting}
          emptyText={guests.isPending ? "Memuat…" : "Tidak ada tamu yang cocok."}
          options={{
            manualPagination: true,
            manualFiltering: true,
            pageCount: Math.max(1, Math.ceil(total / pagination.pageSize)),
            state: { pagination },
            onPaginationChange: setPagination,
          }}
          renderToolbar={(table) => (
            <div className="flex flex-col gap-3">
              <ListBar
                tools={
                  <div className="flex gap-2 @4xl/content:w-90">
                    <SearchInput
                      placeholder="Cari nama, HP, atau kode"
                      value={search}
                      onChange={setSearch}
                    />
                    {!trash && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="px-4 bg-card"
                        onClick={() => setFilterOpen(true)}
                      >
                        Saring
                        {filterCount > 0 && <span className="tabular-nums">{filterCount}</span>}
                      </Button>
                    )}
                  </div>
                }
                tabs={
                  !trash &&
                  counts && (
                    <TabBar
                      label="Tamu menurut undangan dan kehadiran"
                      value={tab ?? "semua"}
                      onChange={(value) =>
                        setParams({ tab: value === "semua" ? undefined : value })
                      }
                      items={[
                        { value: "semua", label: "Semua", count: counts.semua },
                        {
                          value: "belum_dikirim",
                          label: "Belum dikirim",
                          count: counts.belum_dikirim,
                        },
                        rsvpEvent !== null && {
                          value: "belum_jawab",
                          label: "Belum jawab",
                          count: counts.belum_jawab,
                        },
                        rsvpEvent !== null && {
                          value: "hadir",
                          label: ANSWER_LABEL.hadir,
                          count: counts.hadir,
                        },
                        rsvpEvent !== null && {
                          value: "ragu",
                          label: ANSWER_LABEL.ragu,
                          count: counts.ragu,
                        },
                        rsvpEvent !== null && {
                          value: "tidak_hadir",
                          label: ANSWER_LABEL.tidak_hadir,
                          count: counts.tidak_hadir,
                        },
                      ]}
                    />
                  )
                }
              />
              {(filterCount > 0 || selecting) && (
                <div className="flex flex-wrap gap-2">
                  <SelectDone table={table} />
                  <ActiveFilters filter={filter} onChange={setFilter} {...lists} />
                </div>
              )}
              {tab === "belum_jawab" && rsvpEvent && (
                <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                  {rsvpDeadlineText(rsvpEvent.startsAt) ?? rsvpEvent.name}
                  {canRemind && (
                    <Button
                      variant="outline"
                      className="md:hidden"
                      onClick={() => setReminding("semua")}
                    >
                      Kirim pengingat
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
          bulkActions={(table) => {
            const selected = table.getFilteredSelectedRowModel().rows.map((row) => row.original);
            return (
              <DataTableBulkActions table={table} entityName="tamu">
                {trash ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await Promise.all(selected.map((guest) => restore.mutateAsync(guest.id)));
                      table.resetRowSelection();
                    }}
                  >
                    <Undo2 aria-hidden />
                    Pulihkan
                  </Button>
                ) : (
                  <>
                    {canRemind && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReminding(selected.map(idOf))}
                      >
                        <BellRing aria-hidden />
                        <span className="max-sm:sr-only">Kirim pengingat</span>
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setBulk(bulkOf(table))}>
                      <FolderInput aria-hidden />
                      <span className={canRemind ? "max-sm:sr-only" : undefined}>
                        Pindah kelompok
                      </span>
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeleting(selected)}>
                      <Trash2 aria-hidden />
                      Hapus
                    </Button>
                  </>
                )}
              </DataTableBulkActions>
            );
          }}
        />
      )}

      <FilterDialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        filter={filter}
        onChange={setFilter}
        total={total}
        rsvpEventId={rsvpEvent?.id ?? ""}
        onRsvpEvent={setRsvpEventId}
        {...lists}
      />
      <GuestFormDialog
        editing={editing}
        onCreated={addFresh}
        onClose={() => setEditing(null)}
        {...lists}
      />
      <SendDialog guest={shown("kirim")} settings={settings.data} onClose={close} {...lists} />
      <GuestSheet
        guest={shown("rincian")}
        group={groupOf(activeGuest)}
        rsvpEvent={rsvpEvent}
        onClose={close}
        onSend={(guest) => setActive({ id: guest.id, view: "kirim" })}
        onQr={(guest) => setActive({ id: guest.id, view: "qr" })}
        onEdit={(guest) => setEditing({ kind: "edit", guest })}
        onDelete={(guest) => setDeleting([guest])}
      />
      <QrDialog guest={shown("qr")} group={groupOf(activeGuest)} onClose={close} />
      <DeleteGuestDialog guests={deleting} onClose={() => setDeleting([])} />
      <BulkDialog bulk={bulk} groups={lists.groups} onClose={() => setBulk(null)} />
      <SendQueueDialog
        open={queueOpen}
        onClose={closeQueue}
        settings={settings.data}
        initialEventId={filter.eventId || undefined}
        initialKind={params.kirim === "antre" ? "undangan" : params.kirim}
        {...lists}
      />
      {rsvpEvent && (
        <ReminderDialog
          open={reminding !== null}
          onClose={() => setReminding(null)}
          eventId={rsvpEvent.id}
          rows={remindRows}
          loading={rsvp.isPending}
        />
      )}
      <PortionsDialog
        open={portionsOpen}
        onClose={() => setPortionsOpen(false)}
        data={rsvp.data}
        error={rsvp.error}
      />
    </>
  );
}

/** Kolom daftar tamu. Di HP tiap tamu dua baris: nama dan kelompok, jawabannya di kanan. */
function columnsFor(page: {
  isMobile: boolean;
  trash: boolean;
  rsvpEvent: RsvpEvent | null;
  groupOf: (guest: Guest) => Group | undefined;
  restoring: boolean;
  onOpen: (guest: Guest) => void;
  onSend: (guest: Guest) => void;
  onQr: (guest: Guest) => void;
  onEdit: (guest: Guest) => void;
  onDelete: (guest: Guest) => void;
  onRestore: (guest: Guest) => void;
}): ColumnDef<Guest, unknown>[] {
  const { isMobile, trash, rsvpEvent, groupOf } = page;
  const invited = (guest: Guest) => invitationTo(guest, rsvpEvent?.id);
  /** Belum pernah dikirimi dan belum menjawab: yang perlu dilakukan mengirim undangannya. */
  const unsent = (guest: Guest) =>
    guest.events.length > 0 && !isSent(guest) && !guest.events.some((e) => e.rsvp);

  return [
    selectColumn<Guest>(),
    {
      id: "nama",
      header: "Nama",
      cell: ({ row, table }) => {
        const guest = row.original;
        const group = groupOf(guest);
        if (isMobile) {
          const answer = invited(guest);
          const people =
            guest.isRombongan && answer?.rsvp?.status === "hadir" ? answer.rsvp.pax : null;
          return (
            <CompactRow
              row={row}
              table={table}
              title={guest.displayName}
              lead={group?.name ?? "Tanpa kelompok"}
              details={[(guest.isVip || group?.isVip) && "VIP"]}
              end={
                trash || (unsent(guest) && hasContact(guest)) ? undefined : answer?.rsvp ? (
                  <span className="grid font-semibold">
                    {ANSWER_LABEL[answer.rsvp.status]}
                    {people !== null && (
                      <span className="text-[0.8125rem] font-normal text-muted-foreground">
                        {people} orang
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="font-normal text-muted-foreground">
                    {unsent(guest) || !answer ? inviteStatus(guest) : answerText(guest, null)}
                  </span>
                )
              }
              onOpen={trash ? undefined : () => page.onOpen(guest)}
            />
          );
        }
        const contact = contactOf(guest);
        return (
          <TitleCell
            title={guest.displayName}
            note={[contact[0] ?? "Belum ada kontak", ...marksOf(guest, group)].join(" · ")}
            onOpen={trash ? undefined : () => page.onOpen(guest)}
          />
        );
      },
      enableSorting: false,
      meta: { card: "title" },
    },
    {
      id: "kelompok",
      header: "Kelompok",
      cell: ({ row }) => groupOf(row.original)?.name ?? "—",
      enableSorting: false,
      meta: { card: "hidden" },
    },
    {
      id: "undangan",
      header: "Undangan",
      cell: ({ row }) => (
        <span className={row.original.openedAt ? undefined : "text-muted-foreground"}>
          {inviteStatus(row.original)}
        </span>
      ),
      enableSorting: false,
      meta: { card: "hidden" },
    },
    ...(rsvpEvent
      ? [
          {
            id: "kehadiran",
            header: `Kehadiran di ${rsvpEvent.name}`,
            cell: ({ row }) =>
              invited(row.original) && !trash ? (
                <AnswerMenu guest={row.original} event={rsvpEvent} />
              ) : (
                <span className="text-muted-foreground">Tidak diundang</span>
              ),
            enableSorting: false,
            meta: { card: "hidden" },
          } satisfies ColumnDef<Guest, unknown>,
        ]
      : []),
    {
      id: "aksi",
      cell: ({ row }) => {
        const guest = row.original;
        if (trash) {
          return (
            <Button
              variant="outline"
              disabled={page.restoring}
              onClick={() => page.onRestore(guest)}
            >
              Pulihkan
            </Button>
          );
        }
        if (isMobile) {
          return unsent(guest) && hasContact(guest) ? (
            <Button variant="outline" className="bg-card" onClick={() => page.onSend(guest)}>
              Kirim
            </Button>
          ) : null;
        }
        return (
          <div className="flex items-center justify-end gap-1">
            <Button variant="outline" className="bg-card" onClick={() => page.onSend(guest)}>
              {isSent(guest) ? "Kirim lagi" : "Kirim"}
            </Button>
            <DataTableRowActions
              actions={[
                { label: "QR tiket", disabled: !guest.code, onSelect: () => page.onQr(guest) },
                { label: "Ubah data", onSelect: () => page.onEdit(guest) },
                "separator",
                { label: "Hapus", destructive: true, onSelect: () => page.onDelete(guest) },
              ]}
            />
          </div>
        );
      },
      enableSorting: false,
      enableHiding: false,
      meta: { card: "actions" },
    },
  ];
}

function bulkOf(table: Table<Guest>): Bulk {
  return {
    ids: table.getFilteredSelectedRowModel().rows.map((row) => row.original.id),
    done: () => table.resetRowSelection(),
  };
}

/** Pindah kelompok massal. Acara yang diundang ikut berganti ke acara kelompok tujuan. */
function BulkDialog({
  bulk,
  groups,
  onClose,
}: {
  bulk: Bulk;
  groups: Group[];
  onClose: () => void;
}) {
  return (
    <Dialog
      open={bulk !== null}
      onClose={onClose}
      title={`Pindah kelompok (${bulk?.ids.length ?? 0} tamu)`}
    >
      {bulk && <BulkForm bulk={bulk} groups={groups} onDone={onClose} />}
    </Dialog>
  );
}

function BulkForm({
  bulk,
  groups,
  onDone,
}: {
  bulk: NonNullable<Bulk>;
  groups: Group[];
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const [target, setTarget] = useState("");

  const run = useMutation({
    mutationFn: () => adminApi.guests.bulk({ ids: bulk.ids, action: "set_group", groupId: target }),
    meta: { toast: false },
    onSuccess: async ({ updated }) => {
      toast(`${updated} tamu dipindahkan`);
      await refresh("guests", "groups", "events");
      bulk.done();
      onDone();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        run.mutate();
      }}
    >
      <Field
        label="Kelompok tujuan"
        hint="Acara yang diundang ikut berganti ke acara kelompok tujuan."
      >
        {(id) => (
          <Select id={id} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="" disabled>
              Pilih kelompok
            </option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {run.error && <Alert tone="error">{run.error.message}</Alert>}
      <FormFooter
        onCancel={onDone}
        pending={run.isPending}
        disabled={!target}
        submitLabel="Pindahkan"
      />
    </form>
  );
}

function DeleteGuestDialog({ guests, onClose }: { guests: Guest[]; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => adminApi.guests.remove(id))),
    meta: { toast: guests.length > 1 ? `${guests.length} tamu dihapus` : "Tamu dihapus" },
    onSuccess: async () => {
      await refresh("guests", "groups", "events", "home");
      onClose();
    },
  });
  const first = guests[0];

  return (
    <Dialog
      open={guests.length > 0}
      onClose={onClose}
      title={
        guests.length === 1 ? `Hapus "${first?.displayName}"?` : `Hapus ${guests.length} tamu?`
      }
    >
      {guests.length > 0 && (
        <>
          <p>Tamu dipindahkan ke tempat sampah dan bisa dipulihkan kapan saja.</p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(guests.map((guest) => guest.id))}
              disabled={remove.isPending}
            >
              Hapus
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
