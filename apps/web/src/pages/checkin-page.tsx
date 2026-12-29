import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import type { Dashboard, ReviewItem } from "@wedding/shared";
import { ChefHat, Copy, Download, ExternalLink, KeyRound, SquarePen, Undo2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, PAGE_SIZE } from "@/components/data-table/data-table";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button, buttonVariants } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { FormFooter } from "@/components/kit/invitation-kit";
import { ListBar, Panel } from "@/components/kit/panel";
import { SearchInput } from "@/components/kit/search-input";
import { TabBar } from "@/components/kit/tab-bar";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { adminApi, downloads } from "../lib/admin-api.js";
import {
  dashboardQuery,
  layarQuery,
  logQuery,
  reviewQuery,
  settingsQuery,
  useRefresh,
  vipQuery,
} from "../lib/queries.js";
import { formatAgo, formatClock } from "../lib/scan/format.js";

const METHOD = {
  qr: "QR",
  code: "Kode",
  search: "Cari nama",
  walkin: "Tamu baru",
  admin: "Admin",
} as const;
type Recent = Dashboard["recent"][number];

/** Perangkat dan cara masuknya, mis. "HP Pintu Utama · QR". */
const via = (row: Recent): string =>
  [row.deviceName ?? "—", row.method && METHOD[row.method]].filter(Boolean).join(" · ");

export function CheckinPage() {
  const dashboard = useQuery(dashboardQuery);
  const review = useQuery(reviewQuery);
  const vip = useVipLink();
  const portions = useQuery(layarQuery);
  const [portionsOpen, setPortionsOpen] = useState(false);
  const navigate = useNavigate();
  const tab = useSearch({ from: "/app/admin/checkin" }).tab ?? "terbaru";
  const [search, setSearch] = useState("");
  const [correcting, setCorrecting] = useState<Recent | null>(null);
  const [undoing, setUndoing] = useState<Recent | null>(null);
  const isMobile = useIsMobile();

  if (dashboard.isPending) return <p className="text-muted-foreground">Memuat…</p>;
  if (dashboard.isError) {
    return (
      <>
        <PageHeader title="Check-in" />
        <Alert tone="error">{dashboard.error.message}</Alert>
        <div>
          <Link to="/admin/acara" className={buttonVariants({ variant: "outline" })}>
            Buka menu Acara
          </Link>
        </div>
      </>
    );
  }

  const d = dashboard.data;
  const items = review.data ?? [];

  const recentColumns: ColumnDef<Recent, unknown>[] = [
    {
      id: "jam",
      accessorFn: (row) => row.scannedAt,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Jam" />,
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{formatClock(row.original.scannedAt)}</span>
      ),
      // Di HP jamnya di ujung kanan baris tamu.
      meta: { card: "hidden" },
    },
    {
      id: "tamu",
      meta: { card: "title" },
      accessorFn: (row) => row.displayName,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Tamu" />,
      cell: ({ row, table }) => {
        const r = row.original;
        if (isMobile)
          return (
            <CompactRow
              row={row}
              table={table}
              title={r.displayName}
              lead={r.groupName ?? "Tanpa kelompok"}
              details={[
                r.isVip && "VIP",
                r.hasDuplicates && "tercatat dua kali",
                r.outsideSession && "di luar sesi",
              ]}
              end={
                <span className="font-semibold tabular-nums">
                  {formatClock(r.scannedAt)}
                  <span className="block text-[0.8125rem] font-normal text-muted-foreground">
                    {r.pax} orang
                  </span>
                </span>
              }
              onOpen={() => setCorrecting(r)}
            />
          );
        return (
          <TitleCell
            title={r.displayName}
            note={[
              r.groupName ?? "Tanpa kelompok",
              r.isVip && "VIP",
              r.hasDuplicates && "tercatat dua kali",
              r.outsideSession && "di luar sesi",
            ]
              .filter(Boolean)
              .join(" · ")}
            onOpen={() => setCorrecting(r)}
          />
        );
      },
    },
    {
      id: "orang",
      meta: { card: "hidden" },
      accessorFn: (row) => row.pax,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Orang" />,
      cell: ({ row }) => <span className="tabular-nums">{row.original.pax}</span>,
    },
    {
      id: "lewat",
      meta: { card: "hidden" },
      accessorFn: (row) => row.deviceName ?? "",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Lewat" />,
      cell: ({ row }) => via(row.original),
    },
    {
      id: "aksi",
      meta: { card: "hidden" },
      cell: ({ row }) => (
        <DataTableRowActions
          actions={[
            {
              label: "Ubah jumlah",
              icon: <SquarePen />,
              onSelect: () => setCorrecting(row.original),
            },
            "separator",
            {
              label: "Batalkan",
              icon: <Undo2 />,
              destructive: true,
              onSelect: () => setUndoing(row.original),
            },
          ]}
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
  ];
  return (
    <>
      <PageHeader
        title="Check-in"
        summary={
          <>
            <b className="font-semibold text-foreground">
              {d.totals.arrived} dari {d.totals.invited} undangan masuk
            </b>
            {` · ${d.totals.arrivedPax} orang`}
            {d.totals.walkins > 0 && ` · ${d.totals.walkins} tamu baru`}
          </>
        }
        actions={
          <MoreMenu
            items={[
              {
                label: `Porsi siap${portions.data ? ` · ${portions.data.portionsReady.toLocaleString("id-ID")}` : ""}`,
                icon: <ChefHat />,
                disabled: !portions.data,
                onSelect: () => setPortionsOpen(true),
              },
              { label: "Ekspor Excel", icon: <Download />, href: downloads.attendanceXlsx },
              { separator: true },
              { heading: `Kabar VIP${vip.count ? ` · ${vip.count} datang` : ""}` },
              {
                label: "Salin tautan",
                icon: <Copy />,
                disabled: !vip.link,
                onSelect: () => void vip.copy(),
              },
              {
                label: "Buka",
                icon: <ExternalLink />,
                disabled: !vip.link,
                href: vip.link ?? "#",
                newTab: true,
              },
              { label: "Ganti tautan", icon: <KeyRound />, onSelect: vip.reset },
            ]}
          />
        }
      />

      <ListBar
        tools={
          tab === "terbaru" && (
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Cari tamu"
              className="flex-none @4xl/content:w-75"
            />
          )
        }
        tabs={
          <TabBar
            label="Check-in"
            value={tab}
            onChange={(next) =>
              void navigate({
                to: "/admin/checkin",
                search: { tab: next === "terbaru" ? undefined : next },
                replace: true,
              })
            }
            items={[
              { value: "terbaru", label: "Terbaru" },
              { value: "periksa", label: "Perlu diperiksa", count: items.length },
              { value: "kelompok", label: "Per kelompok" },
              { value: "perangkat", label: "Perangkat" },
              { value: "riwayat", label: "Riwayat" },
            ]}
          />
        }
      />
      {tab === "terbaru" && (
        <DataTable
          columns={recentColumns}
          data={d.recent}
          getRowId={(row) => row.checkinId}
          hideToolbar
          options={{
            state: { columnFilters: search ? [{ id: "tamu", value: search }] : [] },
          }}
          emptyText={search ? "Tidak ada tamu yang cocok." : "Belum ada yang masuk."}
        />
      )}
      {tab === "periksa" && <ReviewSection items={items} />}
      {tab === "kelompok" && (
        <Panel>
          <FlatList>
            {d.groups.map((group) => (
              <FlatRow
                key={group.id ?? "none"}
                title={group.name}
                note={group.isVip && "VIP"}
                end={`${group.arrived} dari ${group.invited}`}
                endNote={`${group.pax} orang`}
              />
            ))}
          </FlatList>
        </Panel>
      )}
      {tab === "perangkat" && <DeviceRows devices={d.devices} />}
      {tab === "riwayat" && <LogSection />}

      <Dialog open={portionsOpen} onClose={() => setPortionsOpen(false)} title="Porsi siap">
        {portionsOpen && portions.data && (
          <PortionsForm
            current={portions.data.portionsReady}
            onClose={() => setPortionsOpen(false)}
          />
        )}
      </Dialog>
      <PaxDialog
        row={correcting}
        onClose={() => setCorrecting(null)}
        onUndo={() => {
          setUndoing(correcting);
          setCorrecting(null);
        }}
      />
      <UndoDialog row={undoing} onClose={() => setUndoing(null)} />
    </>
  );
}

type Resolving = { item: ReviewItem; resolution: "keep_first" | "merge_pax" };

/** Jumlah orang yang dihitung bila duplikat digabung: semua check-in dijumlahkan. */
const mergedPax = (item: ReviewItem) =>
  item.duplicates.reduce((sum, dup) => sum + dup.pax, item.primary.pax);

function ReviewSection({ items }: { items: ReviewItem[] }) {
  const refresh = useRefresh();
  const [confirming, setConfirming] = useState<Resolving | null>(null);
  const resolve = useMutation({
    mutationFn: (input: {
      guestId: string;
      eventId: string;
      resolution: "keep_first" | "merge_pax";
    }) => adminApi.checkins.resolve(input),
    meta: { toast: "Check-in ganda diselesaikan" },
    onSuccess: async () => {
      await refresh("checkin");
      setConfirming(null);
    },
  });

  const target = confirming?.item;
  const merge = confirming?.resolution === "merge_pax";

  return (
    <>
      <Panel>
        {items.length === 0 && (
          <p className="px-4 py-8 text-center text-muted-foreground">
            Tidak ada yang perlu diperiksa.
          </p>
        )}
        <FlatList>
          {items.map((item) => (
            <li
              key={item.guestId}
              className="row-line grid gap-3 px-4 py-4 md:grid-cols-[1fr_auto] md:items-center md:px-5"
            >
              <div className="grid gap-1">
                <p className="text-[0.9375rem] font-semibold md:text-base">
                  {item.displayName}
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {item.groupName ?? "Tanpa kelompok"}
                  </span>
                </p>
                <ul className="grid gap-0.5 text-sm text-muted-foreground">
                  {[item.primary, ...item.duplicates].map((entry) => (
                    <li key={entry.id} className="tabular-nums">
                      {formatClock(entry.scannedAt)} · {entry.pax} orang ·{" "}
                      {entry.deviceName ?? "Admin"}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex gap-2 max-md:[&>*]:flex-1">
                <Button
                  variant="outline"
                  onClick={() => setConfirming({ item, resolution: "keep_first" })}
                >
                  Hitung {item.primary.pax} orang
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setConfirming({ item, resolution: "merge_pax" })}
                >
                  Gabungkan jadi {mergedPax(item)}
                </Button>
              </div>
            </li>
          ))}
        </FlatList>
      </Panel>

      <Dialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={merge ? "Gabungkan jumlah orang?" : "Hitung sekali saja?"}
      >
        {target && (
          <>
            <p>
              {merge
                ? `Semua check-in ${target.displayName} dijumlahkan: dihitung ${mergedPax(target)} orang.`
                : `Hanya check-in pertama ${target.displayName} yang dihitung: ${target.primary.pax} orang. Catatan lainnya tetap ada di Riwayat.`}
            </p>
            {resolve.error && <Alert tone="error">{resolve.error.message}</Alert>}
            <DialogActions>
              <Button variant="outline" onClick={() => setConfirming(null)}>
                Kembali
              </Button>
              <Button
                disabled={resolve.isPending}
                onClick={() =>
                  resolve.mutate({
                    guestId: target.guestId,
                    eventId: target.eventId,
                    resolution: confirming.resolution,
                  })
                }
              >
                {merge
                  ? `Gabungkan jadi ${mergedPax(target)} orang`
                  : `Hitung ${target.primary.pax} orang`}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

/** Kapan tiap HP terakhir mengirim data; yang tertinggal ditulis merah. */
function DeviceRows({ devices }: { devices: Dashboard["devices"] }) {
  const active = devices.filter((device) => device.status === "active");
  return (
    <Panel>
      {active.length === 0 && (
        <p className="px-4 py-8 text-center text-muted-foreground">Belum ada perangkat aktif.</p>
      )}
      <FlatList>
        {active.map((device) => {
          const last = device.lastSyncAt ? Date.parse(device.lastSyncAt) : null;
          return (
            <FlatRow
              key={device.id}
              title={device.name}
              note={device.pendingOutbox > 0 && `${device.pendingOutbox} catatan belum terkirim`}
              end={last ? formatAgo(last) : "Belum pernah"}
              late={!last || Date.now() - last > 60_000}
            />
          );
        })}
      </FlatList>
    </Panel>
  );
}

const LOG_KIND = { checkin: "Masuk", undo: "Dibatalkan", set_pax: "Ubah jumlah" } as const;
type LogEntry = NonNullable<ReturnType<typeof useLogEntries>["data"]>["items"][number];

function useLogEntries(page: number) {
  return useQuery(logQuery(page));
}

const logColumns: ColumnDef<LogEntry, unknown>[] = [
  {
    id: "jam",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Jam" />,
    cell: ({ row }) => (
      <span className="font-semibold tabular-nums">{formatClock(row.original.scannedAt)}</span>
    ),
    meta: { card: "field" },
    enableSorting: false,
  },
  {
    id: "kejadian",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Kejadian" />,
    cell: ({ row }) => (
      <span>
        {LOG_KIND[row.original.kind]}
        {row.original.outsideSession && (
          <span className="text-xs text-muted-foreground"> · luar sesi</span>
        )}
      </span>
    ),
    enableSorting: false,
  },
  {
    id: "tamu",
    meta: { card: "title" },
    accessorFn: (entry) => entry.displayName,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Tamu" />,
    enableSorting: false,
  },
  {
    id: "orang",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Orang" />,
    cell: ({ row }) => <span className="tabular-nums">{row.original.pax ?? "—"}</span>,
    enableSorting: false,
  },
  {
    id: "oleh",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Oleh" />,
    cell: ({ row }) => (row.original.byAdmin ? "Admin" : (row.original.deviceName ?? "—")),
    enableSorting: false,
  },
];

function LogSection() {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: PAGE_SIZE });
  const log = useLogEntries(pagination.pageIndex + 1);
  return (
    <DataTable
      columns={logColumns}
      data={log.data?.items ?? []}
      hideToolbar
      emptyText={log.isPending ? "Memuat…" : "Belum ada riwayat."}
      options={{
        manualPagination: true,
        pageCount: Math.max(1, Math.ceil((log.data?.total ?? 0) / PAGE_SIZE)),
        state: { pagination },
        onPaginationChange: setPagination,
      }}
    />
  );
}

function PaxDialog({
  row,
  onClose,
  onUndo,
}: {
  row: Recent | null;
  onClose: () => void;
  onUndo: () => void;
}) {
  return (
    <Dialog
      open={row !== null}
      onClose={onClose}
      title={row?.displayName ?? ""}
      description={row ? `Masuk ${formatClock(row.scannedAt)} · ${via(row)}` : undefined}
    >
      {/* Formulir dibuat ulang per baris supaya isiannya selalu angka baris itu, bukan sisa
          baris yang dibuka sebelumnya. */}
      {row && <PaxForm key={row.checkinId} row={row} onClose={onClose} onUndo={onUndo} />}
    </Dialog>
  );
}

function PaxForm({
  row,
  onClose,
  onUndo,
}: {
  row: Recent;
  onClose: () => void;
  onUndo: () => void;
}) {
  const refresh = useRefresh();
  const [pax, setPax] = useState(String(row.pax));
  const save = useMutation({
    mutationFn: (input: { id: string; pax: number }) =>
      adminApi.checkins.setPax(input.id, input.pax),
    meta: { toast: "Jumlah orang diperbarui" },
    onSuccess: async () => {
      await refresh("checkin");
      onClose();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({ id: row.checkinId, pax: Number(pax) });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Jumlah orang yang masuk">
        {(id) => (
          <Input
            id={id}
            type="number"
            min={1}
            max={500}
            required
            autoFocus
            inputMode="numeric"
            value={pax}
            onChange={(e) => setPax(e.target.value)}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter
        onCancel={onClose}
        pending={save.isPending}
        disabled={!(Number(pax) >= 1)}
        onDelete={onUndo}
        deleteLabel="Batalkan check-in"
      />
    </form>
  );
}

function UndoDialog({ row, onClose }: { row: Recent | null; onClose: () => void }) {
  const refresh = useRefresh();
  const undo = useMutation({
    mutationFn: (id: string) => adminApi.checkins.undo(id),
    meta: { toast: "Check-in dibatalkan" },
    onSuccess: async () => {
      await refresh("checkin");
      onClose();
    },
  });

  return (
    <Dialog
      open={row !== null}
      onClose={onClose}
      title={`Batalkan check-in ${row?.displayName ?? ""}?`}
    >
      {row && (
        <>
          <p>Tamu ini kembali dianggap belum masuk. Riwayatnya tetap tersimpan di log.</p>
          {undo.error && <Alert tone="error">{undo.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Kembali
            </Button>
            <Button
              variant="destructive"
              onClick={() => undo.mutate(row.checkinId)}
              disabled={undo.isPending}
            >
              Batalkan check-in
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

/** Tautan "Kabar VIP" untuk HP keluarga: berbunyi saat tamu VIP datang. */
function useVipLink() {
  const refresh = useRefresh();
  const vip = useQuery(vipQuery);
  const settings = useQuery(settingsQuery);
  const base = settings.data?.publicBaseUrl?.replace(/\/+$/, "") || window.location.origin;
  const link = vip.data ? `${base}/vip/${vip.data.token}` : null;
  const resetToken = useMutation({
    mutationFn: () => adminApi.vip.resetToken(),
    meta: { toast: "Tautan baru dibuat; tautan lama tidak berlaku" },
    onSuccess: () => refresh("vip"),
  });

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast("Tautan Kabar VIP disalin");
    } catch {
      toast("Gagal menyalin; salin manual saja", { tone: "error" });
    }
  }

  const count =
    vip.data && vip.data.vipCount > 0 ? `${vip.data.arrivedCount}/${vip.data.vipCount}` : null;
  return { link, count, copy, reset: () => resetToken.mutate() };
}

/** Porsi makanan yang sudah siap (kabar dari dapur), ditampilkan di layar mode Dapur. */
function PortionsForm({ current, onClose }: { current: number; onClose: () => void }) {
  const refresh = useRefresh();
  const [value, setValue] = useState(String(current));
  const save = useMutation({
    mutationFn: (portionsReady: number) => adminApi.layar.savePortions({ portionsReady }),
    meta: { toast: "Jumlah porsi disimpan" },
    onSuccess: async () => {
      await refresh("layar");
      onClose();
    },
  });
  const number = Number(value);
  const valid = value.trim() !== "" && Number.isInteger(number) && number >= 0;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (valid) save.mutate(number);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Jumlah porsi">
        {(id) => (
          <Input
            id={id}
            type="number"
            min={0}
            max={100000}
            required
            autoFocus
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <DialogActions>
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={save.isPending || !valid}>
          Simpan
        </Button>
      </DialogActions>
    </form>
  );
}
