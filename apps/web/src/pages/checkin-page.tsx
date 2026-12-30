import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import type { Dashboard, ReviewItem } from "@wedding/shared";
import { ChefHat, Copy, Download, ExternalLink, KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, PAGE_SIZE } from "@/components/data-table/data-table";
import { Alert } from "@/components/kit/alert";
import { Button, buttonVariants } from "@/components/kit/button";
import { DetailPanel, DetailRows, Progress, useDetail } from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { FormFooter } from "@/components/kit/invitation-kit";
import { Pagination } from "@/components/kit/pagination";
import { Panel } from "@/components/kit/panel";
import { TabBar } from "@/components/kit/tab-bar";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { HeaderSearch, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";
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

/** Yang perlu diketahui tentang satu catatan masuk, mis. tercatat dua kali. */
const flags = (row: Recent): string[] =>
  [
    row.hasDuplicates && "Tercatat dua kali",
    row.outsideSession && "Di luar jam kelompoknya",
  ].filter((text) => text !== false);

export function CheckinPage() {
  const [search, setSearch] = useState("");
  const dashboard = useQuery(dashboardQuery(useDebounced(search.trim(), 300)));
  const review = useQuery(reviewQuery);
  const vip = useVipLink();
  const portions = useQuery(layarQuery);
  const [portionsOpen, setPortionsOpen] = useState(false);
  const navigate = useNavigate();
  const tab = useSearch({ from: "/app/admin/checkin" }).tab ?? "terbaru";
  const [correcting, setCorrecting] = useState<Recent | null>(null);
  const [undoing, setUndoing] = useState<Recent | null>(null);
  const isMobile = useIsMobile();
  const detail = useDetail(dashboard.data?.recent ?? [], (row) => row.checkinId, {
    keep: true,
  });
  const current = tab === "terbaru" ? detail.item : null;

  if (dashboard.isPending) return <p className="text-muted-foreground">Memuat…</p>;
  if (dashboard.isError && !dashboard.data) {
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
      id: "tamu",
      meta: { card: "title" },
      accessorFn: (row) => row.displayName,
      header: "Tamu",
      cell: ({ row, table }) => {
        const r = row.original;
        const onOpen = () => detail.open(r.checkinId);
        if (isMobile)
          return (
            <CompactRow
              row={row}
              table={table}
              title={r.displayName}
              lead={r.groupName ?? "Tanpa kelompok"}
              details={[r.isVip && "VIP"]}
              end={
                <span className="font-semibold tabular-nums">
                  {formatClock(r.scannedAt)}
                  <span className="block text-sm font-normal text-muted-foreground">
                    {r.pax} orang
                  </span>
                </span>
              }
              onOpen={onOpen}
            />
          );
        return (
          <TitleCell
            title={
              <>
                {r.displayName}
                {r.isVip && <span className="ms-2 text-sm text-muted-foreground">VIP</span>}
              </>
            }
            onOpen={onOpen}
          />
        );
      },
    },
    {
      id: "kelompok",
      meta: { card: "hidden" },
      header: "Kelompok",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.groupName ?? "Tanpa kelompok"}</span>
      ),
    },
    {
      id: "lewat",
      meta: { card: "hidden" },
      header: "Lewat",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.deviceName ?? "Admin"}</span>
      ),
    },
    {
      id: "orang",
      meta: { card: "hidden", className: "text-end" },
      header: "Orang",
      cell: ({ row }) => <span className="tabular-nums">{row.original.pax} orang</span>,
    },
    {
      id: "jam",
      meta: { card: "hidden", className: "text-end" },
      header: "Jam",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{formatClock(row.original.scannedAt)}</span>
      ),
    },
  ];
  return (
    <>
      <PageHeader
        title="Check-in"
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

      <section
        aria-label="Kehadiran"
        className="grid gap-2.5 rounded-[1.5rem] px-5 py-4.5 max-md:bg-card md:bg-muted"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="text-xl font-semibold tracking-[-0.01em] tabular-nums max-md:text-[1.375rem]">
            {d.totals.arrived} dari {d.totals.invited} tamu datang
          </p>
          <p className="text-base text-muted-foreground tabular-nums max-md:order-last">
            {d.totals.arrivedPax} orang{d.totals.walkins > 0 && `, ${d.totals.walkins} tamu baru`}
          </p>
          <Progress
            value={d.totals.arrived / Math.max(1, d.totals.invited)}
            className="my-1.5 w-full"
          />
        </div>
      </section>

      {tab === "terbaru" && (
        <HeaderSearch value={search} onChange={setSearch} placeholder="Cari tamu" />
      )}
      <TabBar
        label="Check-in"
        value={tab}
        onChange={(next) => {
          detail.reset();
          void navigate({
            to: "/admin/checkin",
            search: { tab: next === "terbaru" ? undefined : next },
            replace: true,
          });
        }}
        items={[
          { value: "terbaru", label: "Terbaru", count: d.recent.length },
          { value: "periksa", label: "Perlu diperiksa", count: items.length },
          { value: "kelompok", label: "Per kelompok", count: d.groups.length },
          {
            value: "perangkat",
            label: "Perangkat",
            count: d.devices.filter((device) => device.status === "active").length,
          },
          { value: "riwayat", label: "Riwayat" },
        ]}
      />
      {tab === "terbaru" && (
        <DataTable
          columns={recentColumns}
          data={d.recent}
          getRowId={(row) => row.checkinId}
          hideToolbar
          selectedId={detail.markedId}
          options={{
            state: { columnFilters: search ? [{ id: "tamu", value: search }] : [] },
          }}
          emptyText={
            dashboard.isPlaceholderData
              ? "Memuat…"
              : search
                ? "Tidak ada tamu yang cocok"
                : "Belum ada yang masuk"
          }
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
                end={`${group.arrived} dari ${group.invited} tamu`}
                endNote={`${group.pax} orang`}
              />
            ))}
          </FlatList>
        </Panel>
      )}
      {tab === "perangkat" && <DeviceRows devices={d.devices} />}
      {tab === "riwayat" && <LogSection />}

      {current && (
        <DetailPanel
          open
          onClose={detail.close}
          title={current.displayName}
          note={[current.groupName ?? "Tanpa kelompok", current.isVip && "VIP"]
            .filter(Boolean)
            .join(" · ")}
          footer={
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="xl" onClick={() => setUndoing(current)}>
                Batalkan
              </Button>
              <Button size="xl" onClick={() => setCorrecting(current)}>
                Ubah jumlah
              </Button>
            </div>
          }
        >
          <div className="grid gap-1">
            <p className="text-[2rem] leading-tight font-semibold tracking-[-0.025em] tabular-nums">
              {current.pax} orang
            </p>
            <p className="text-base text-muted-foreground">
              Masuk {formatClock(current.scannedAt)}
            </p>
          </div>
          <DetailRows
            rows={[
              ["Dicatat di", current.deviceName ?? "Admin"],
              ["Cara", current.method && METHOD[current.method]],
              ["Catatan", flags(current).join(", ")],
            ]}
          />
        </DetailPanel>
      )}

      <Dialog open={portionsOpen} onClose={() => setPortionsOpen(false)} title="Porsi siap">
        {portionsOpen && portions.data && (
          <PortionsForm
            current={portions.data.portionsReady}
            onClose={() => setPortionsOpen(false)}
          />
        )}
      </Dialog>
      <PaxDialog row={correcting} onClose={() => setCorrecting(null)} />
      <UndoDialog row={undoing} onClose={() => setUndoing(null)} onUndone={detail.close} />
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
          <p className="px-3 py-8 text-center text-muted-foreground">
            Tidak ada yang perlu diperiksa
          </p>
        )}
        <FlatList>
          {items.map((item) => (
            <li
              key={item.guestId}
              className="grid gap-3 px-3 py-4 @4xl/content:grid-cols-[1fr_auto] @4xl/content:items-center"
            >
              <div className="grid gap-1">
                <p className="text-base font-semibold">
                  {item.displayName}
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {item.groupName ?? "Tanpa kelompok"}
                  </span>
                </p>
                <ul className="grid gap-0.5 text-[0.9375rem] text-muted-foreground">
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
        <p className="px-3 py-8 text-center text-muted-foreground">Belum ada perangkat aktif</p>
      )}
      <FlatList>
        {active.map((device) => {
          const last = device.lastSeenAt ? Date.parse(device.lastSeenAt) : null;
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

/** "Masuk, 2 orang", "Ubah jumlah, 3 orang", "Dibatalkan". */
const logText = (entry: LogEntry): string =>
  [
    LOG_KIND[entry.kind],
    entry.kind !== "undo" && entry.pax && `${entry.pax} orang`,
    entry.outsideSession && "di luar jam kelompoknya",
  ]
    .filter(Boolean)
    .join(", ");

function LogSection() {
  const [page, setPage] = useState(1);
  const log = useLogEntries(page);
  const items = log.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((log.data?.total ?? 0) / PAGE_SIZE));
  return (
    <>
      <Panel>
        {items.length === 0 && (
          <p className="px-3 py-8 text-center text-muted-foreground">
            {log.isPending ? "Memuat…" : "Belum ada riwayat"}
          </p>
        )}
        <FlatList>
          {items.map((entry) => (
            <FlatRow
              key={entry.id}
              title={entry.displayName}
              note={logText(entry)}
              end={formatClock(entry.scannedAt)}
              endNote={entry.byAdmin ? "Admin" : entry.deviceName}
            />
          ))}
        </FlatList>
      </Panel>
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onPage={setPage} />}
    </>
  );
}

function PaxDialog({ row, onClose }: { row: Recent | null; onClose: () => void }) {
  return (
    <Dialog open={row !== null} onClose={onClose} title={row?.displayName ?? ""}>
      {/* Formulir dibuat ulang per baris supaya isiannya selalu angka baris itu, bukan sisa
          baris yang dibuka sebelumnya. */}
      {row && <PaxForm key={row.checkinId} row={row} onClose={onClose} />}
    </Dialog>
  );
}

function PaxForm({ row, onClose }: { row: Recent; onClose: () => void }) {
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
      <Field label="Jumlah orang">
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
      <FormFooter onCancel={onClose} pending={save.isPending} disabled={!(Number(pax) >= 1)} />
    </form>
  );
}

function UndoDialog({
  row,
  onClose,
  onUndone,
}: {
  row: Recent | null;
  onClose: () => void;
  onUndone: () => void;
}) {
  const refresh = useRefresh();
  const undo = useMutation({
    mutationFn: (id: string) => adminApi.checkins.undo(id),
    meta: { toast: "Check-in dibatalkan" },
    onSuccess: async () => {
      onUndone();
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
