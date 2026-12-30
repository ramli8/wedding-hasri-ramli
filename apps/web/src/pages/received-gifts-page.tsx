import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  RECEIVED_GIFT_KIND_LABEL,
  RECEIVED_GIFT_KINDS,
  type ReceivedGift,
  type ReceivedGiftKind,
} from "@wedding/shared";
import { Check, CircleCheck, Download, ListChecks, Trash2, Undo2 } from "lucide-react";
import { type FormEvent, useDeferredValue, useState } from "react";
import { DataTableBulkActions } from "@/components/data-table/bulk-actions";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable } from "@/components/data-table/data-table";
import { selectColumn } from "@/components/data-table/select-column";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { DetailNote, DetailPanel, DetailRows, useDetail } from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { MoneyInput } from "@/components/kit/money-input";
import { Segmented } from "@/components/kit/segmented";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatDue, formatPhone, formatRupiah } from "../lib/format.js";
import { groupsQuery, receivedGiftsQuery, useRefresh } from "../lib/queries.js";
import { ThanksQueueDialog, ThanksSendDialog } from "./received-gifts-thanks-dialog.js";

type Editing = { kind: "new" } | { kind: "edit"; gift: ReceivedGift };

export function ReceivedGiftsPage() {
  const refresh = useRefresh();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<ReceivedGift | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const isMobile = useIsMobile();

  const list = useQuery(receivedGiftsQuery({}));
  const items = list.data?.items ?? [];
  const [tab, setTab] = useState("semua");
  const detail = useDetail(
    tab === "semua" ? items : items.filter(TABS[tab as keyof typeof TABS].match),
    (gift) => gift.id,
    { pool: items },
  );
  const current = detail.item;

  const thank = useMutation({
    mutationFn: (v: { id: string; thanked: boolean }) =>
      adminApi.receivedGifts.thank(v.id, v.thanked),
    meta: { toast: "Tanda dibalas diperbarui", errorToast: true },
    onSuccess: () => refresh("received-gifts"),
  });

  const columns: ColumnDef<ReceivedGift, unknown>[] = [
    selectColumn<ReceivedGift>(),
    {
      id: "pemberi",
      accessorFn: (gift) => gift.giverName,
      header: "Pemberi",
      // Kotak cari memfilter kolom ini: cocokkan juga nama barang dan catatan.
      filterFn: (row, _id, value: string) => {
        const needle = value.toLowerCase();
        const { giverName, itemDescription, note } = row.original;
        return [giverName, itemDescription, note].some((text) =>
          text?.toLowerCase().includes(needle),
        );
      },
      cell: ({ row, table }) => {
        const gift = row.original;
        const onOpen = () => detail.open(gift.id);
        if (!isMobile) return <TitleCell title={gift.giverName} onOpen={onOpen} />;
        return (
          <CompactRow
            row={row}
            table={table}
            title={gift.giverName}
            lead={KIND_SHORT_LABEL[gift.kind]}
            details={[]}
            end={
              <span className="font-semibold tabular-nums">
                <span className="line-clamp-1 max-w-44">{giftValue(gift)}</span>
                <span className="block text-sm font-normal">
                  <ThankedText gift={gift} />
                </span>
              </span>
            }
            onOpen={onOpen}
          />
        );
      },
    },
    {
      id: "jenis",
      header: "Jenis",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{KIND_SHORT_LABEL[row.original.kind]}</span>
      ),
      meta: { card: "hidden" },
    },
    {
      id: "balas",
      header: "Balasan",
      cell: ({ row }) => <ThankedText gift={row.original} />,
      meta: { card: "hidden" },
    },
    {
      id: "nilai",
      header: "Nilai",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">{giftValue(row.original)}</span>
      ),
      meta: { card: "hidden", className: "text-end" },
    },
  ];

  return (
    <>
      <PageHeader
        title="Hadiah"
        actions={
          <>
            <AddButton verb="Catat" noun="hadiah" onClick={() => setEditing({ kind: "new" })} />
            <MoreMenu
              items={[
                items.length > 0 && {
                  label: "Kirim terima kasih beruntun",
                  icon: <ListChecks />,
                  onSelect: () => setQueueOpen(true),
                },
                items.length > 0 && {
                  label: "Pilih hadiah",
                  icon: <CircleCheck />,
                  onSelect: () => setSelecting(true),
                },
                {
                  label: "Ekspor Excel",
                  icon: <Download />,
                  href: downloads.receivedGiftsXlsx({}),
                },
              ]}
            />
          </>
        }
      />

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      <DataTable
        columns={columns}
        data={items}
        getRowId={(gift) => gift.id}
        selectedId={detail.markedId}
        selecting={selecting}
        onSelectingChange={setSelecting}
        searchPlaceholder="Cari pemberi atau barang"
        searchKey="pemberi"
        emptyText={list.isPending ? "Memuat…" : "Tidak ada hadiah"}
        tabs={{
          label: "Hadiah",
          value: tab,
          onChange: (next) => {
            setTab(next);
            detail.reset();
          },
          items: Object.entries(TABS).map(([value, item]) => ({ value, ...item })),
        }}
        bulkActions={(table) => (
          <DataTableBulkActions table={table} entityName="catatan">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await Promise.allSettled(
                  table
                    .getFilteredSelectedRowModel()
                    .rows.filter((row) => !row.original.thankedAt)
                    .map((row) => thank.mutateAsync({ id: row.original.id, thanked: true })),
                );
                table.resetRowSelection();
              }}
            >
              <Check aria-hidden />
              Tandai dibalas
            </Button>
          </DataTableBulkActions>
        )}
      />

      {current && (
        <DetailPanel
          open
          onClose={detail.close}
          title={current.giverName}
          note={RECEIVED_GIFT_KIND_LABEL[current.kind]}
          onEdit={() => setEditing({ kind: "edit", gift: current })}
          more={[
            {
              label: current.thankedAt ? "Batal dibalas" : "Tandai dibalas",
              icon: current.thankedAt ? <Undo2 /> : <Check />,
              onSelect: () => thank.mutate({ id: current.id, thanked: !current.thankedAt }),
            },
            { label: "Hapus", icon: <Trash2 />, onSelect: () => setDeleting(current) },
          ]}
          footer={
            <Button
              size="xl"
              variant={current.thankedAt ? "outline" : "default"}
              onClick={() => setSendingId(current.id)}
            >
              {current.thankedAt ? "Kirim lagi" : "Kirim terima kasih"}
            </Button>
          }
        >
          <p className="text-[2rem] leading-tight font-semibold tracking-[-0.025em] break-words tabular-nums">
            {giftValue(current)}
          </p>
          <DetailRows
            rows={[
              ["Balasan", <ThankedText key="balas" gift={current} />],
              ["Diterima", formatDue(current.receivedOn)],
              ["No. HP", current.phone && formatPhone(current.phone)],
              ["Instagram", current.instagram && `@${current.instagram}`],
              ["Dicatat oleh", current.recordedBy],
            ]}
          />
          <DetailNote>{current.note}</DetailNote>
        </DetailPanel>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.kind === "edit" ? "Ubah catatan hadiah" : "Catat hadiah"}
      >
        {editing && (
          <GiftForm
            gift={editing.kind === "edit" ? editing.gift : null}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <ThanksQueueDialog open={queueOpen} onClose={() => setQueueOpen(false)} />
      <ThanksSendDialog giftId={sendingId} onClose={() => setSendingId(null)} />
      <DeleteDialog gift={deleting} onClose={() => setDeleting(null)} onDeleted={detail.close} />
    </>
  );
}

const TABS = {
  belum: { label: "Belum dibalas", match: (gift: ReceivedGift) => !gift.thankedAt },
  uang: { label: "Uang", match: (gift: ReceivedGift) => gift.kind !== "barang" },
  barang: { label: "Barang", match: (gift: ReceivedGift) => gift.kind === "barang" },
};

const ThankedText = ({ gift }: { gift: ReceivedGift }) =>
  gift.thankedAt ? (
    <span className="text-leaf">Sudah dibalas</span>
  ) : (
    <span className="text-muted-foreground">Belum dibalas</span>
  );

/** Isi hadiahnya: nama barang atau jumlah uang. */
const giftValue = (gift: ReceivedGift): string =>
  gift.kind === "barang"
    ? (gift.itemDescription ?? "")
    : gift.amount === null
      ? ""
      : formatRupiah(gift.amount);

/** Pecahan uang kertas rupiah untuk tombol tambah nominal. */
const BANKNOTES = [5_000, 10_000, 20_000, 50_000, 100_000] as const;

/** Label pendek: tombol Jenis di formulir dan baris daftar di HP. */
const KIND_SHORT_LABEL: Record<ReceivedGiftKind, string> = {
  amplop: "Amplop",
  transfer: "Transfer",
  barang: "Barang",
};

function GiftForm({ gift, onDone }: { gift: ReceivedGift | null; onDone: () => void }) {
  const refresh = useRefresh();
  const [kind, setKind] = useState<ReceivedGiftKind>(gift?.kind ?? "amplop");
  const [guestId, setGuestId] = useState<string | null>(gift?.guestId ?? null);
  const [giverName, setGiverName] = useState(gift?.giverName ?? "");
  const [giverPhone, setGiverPhone] = useState(gift?.giverPhone ?? "");
  const [giverInstagram, setGiverInstagram] = useState(gift?.giverInstagram ?? "");
  const [amount, setAmount] = useState<number | null>(gift?.amount ?? null);
  const [item, setItem] = useState(gift?.itemDescription ?? "");
  const [note, setNote] = useState(gift?.note ?? "");
  const [submitted, setSubmitted] = useState(false);

  const isItem = kind === "barang";
  const errors = {
    giverName: !giverName.trim() && !guestId ? "Nama pemberi wajib diisi" : null,
    amount: !isItem && !(amount && amount > 0) ? "Nominal wajib diisi" : null,
    item: isItem && !item.trim() ? "Nama barang wajib diisi" : null,
  };
  const valid = !errors.giverName && !errors.amount && !errors.item;

  const save = useMutation({
    mutationFn: () => {
      const input = {
        guestId,
        giverName,
        giverPhone: guestId ? (gift?.giverPhone ?? null) : giverPhone,
        giverInstagram: guestId ? (gift?.giverInstagram ?? null) : giverInstagram,
        kind,
        amount: isItem ? null : amount,
        itemDescription: isItem ? item : null,
        note,
        // Tanggal tidak diisi admin: catatan baru memakai hari ini (WIB, di server), catatan lama
        // mempertahankan tanggal aslinya.
        receivedOn: gift?.receivedOn ?? null,
      };
      return gift
        ? adminApi.receivedGifts.update(gift.id, input)
        : adminApi.receivedGifts.create(input);
    },
    // Pesan berisi apa yang baru dicatat, supaya pencatatan beruntun bisa dicek sekilas.
    meta: { toast: false },
    onSuccess: async ({ gift: saved }) => {
      const what =
        saved.kind === "barang"
          ? (saved.itemDescription ?? "Barang")
          : formatRupiah(saved.amount ?? 0);
      toast(`Tersimpan: ${what} dari ${saved.giverName}`);
      await refresh("received-gifts");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!valid) return;
    save.mutate();
  }

  const shown = (error: string | null) => (submitted ? error : null);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Segmented
        label="Jenis"
        options={RECEIVED_GIFT_KINDS.map((value) => ({ value, label: KIND_SHORT_LABEL[value] }))}
        value={kind}
        onChange={setKind}
      />

      <GiverField
        name={giverName}
        guestId={guestId}
        error={shown(errors.giverName)}
        onType={(value) => {
          setGiverName(value);
          setGuestId(null);
        }}
        onPick={(guest) => {
          setGiverName(guest.displayName);
          setGuestId(guest.id);
        }}
      />

      {isItem ? (
        <Field label="Nama barang" required error={shown(errors.item)}>
          {(id) => (
            <Input
              id={id}
              maxLength={200}
              autoComplete="off"
              value={item}
              onChange={(e) => setItem(e.target.value)}
            />
          )}
        </Field>
      ) : (
        <Field label="Nominal" required error={shown(errors.amount)}>
          {(id) => (
            <div className="grid gap-2">
              <MoneyInput id={id} placeholder="500.000" value={amount} onValueChange={setAmount} />
              {/* Menghitung isi amplop lembar demi lembar: setiap ketukan menambah satu pecahan. */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {BANKNOTES.map((note) => (
                  <Button
                    key={note}
                    variant="outline"
                    onClick={() => setAmount((current) => (current ?? 0) + note)}
                  >
                    +{note / 1000}rb
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  disabled={!amount}
                  onClick={() => setAmount(null)}
                  className="text-muted-foreground"
                >
                  Nol-kan
                </Button>
              </div>
            </div>
          )}
        </Field>
      )}

      {!guestId && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="No. HP">
            {(id) => (
              <Input
                id={id}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="08…"
                maxLength={30}
                value={giverPhone}
                onChange={(e) => setGiverPhone(e.target.value)}
              />
            )}
          </Field>
          <Field label="Instagram">
            {(id) => (
              <Input
                id={id}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="@username"
                maxLength={100}
                value={giverInstagram}
                onChange={(e) => setGiverInstagram(e.target.value)}
              />
            )}
          </Field>
        </div>
      )}

      <Field label="Catatan">
        {(id) => (
          <Input
            id={id}
            maxLength={500}
            autoComplete="off"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

type GuestOption = { id: string; displayName: string; groupId: string | null };

/**
 * Satu kolom nama pemberi. Saat mengetik muncul tamu undangan yang cocok; memilihnya menautkan
 * catatan ke tamu itu (ucapan terima kasih memakai nomornya). Tanpa memilih, nama diketik bebas.
 */
function GiverField({
  name,
  guestId,
  error,
  onType,
  onPick,
}: {
  name: string;
  guestId: string | null;
  error: string | null;
  onType: (value: string) => void;
  onPick: (guest: GuestOption) => void;
}) {
  const query = useDeferredValue(name.trim());
  const searching = !guestId && query.length >= 2;
  const guests = useQuery({
    queryKey: ["guests", "picker", query],
    queryFn: () => adminApi.guests.list({ q: query, pageSize: 5 }),
    enabled: searching,
  });
  const matches = searching ? (guests.data?.items ?? []) : [];
  // Nama kelompok membedakan tamu yang namanya sama.
  const groups = useQuery({ ...groupsQuery, enabled: searching });
  const groupName = (groupId: string | null) =>
    groups.data?.find((group) => group.id === groupId)?.name;

  return (
    <Field label="Nama pemberi" required error={error}>
      {(id) => (
        <div className="grid gap-2">
          <div className="relative">
            <Input
              id={id}
              value={name}
              maxLength={120}
              autoComplete="off"
              autoFocus
              placeholder="Ketik nama…"
              onChange={(e) => onType(e.target.value)}
              className={cn(guestId && "pe-20")}
            />
            {guestId && (
              <span className="absolute end-4 text-sm text-muted-foreground top-1/2 -translate-y-1/2">
                Tamu
              </span>
            )}
          </div>
          {matches.length > 0 && (
            <ul
              className="overflow-clip rounded-2xl bg-muted p-1"
              aria-label="Tamu undangan yang cocok"
            >
              {matches.map((guest) => (
                <li key={guest.id}>
                  <button
                    type="button"
                    onClick={() => onPick(guest)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-start text-[0.9375rem] hover:bg-track focus-visible:bg-track focus-visible:outline-none"
                  >
                    <span className="truncate">{guest.displayName}</span>
                    {groupName(guest.groupId) && (
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {groupName(guest.groupId)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
}

function DeleteDialog({
  gift,
  onClose,
  onDeleted,
}: {
  gift: ReceivedGift | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.receivedGifts.remove(id),
    meta: { toast: "Hadiah dihapus" },
    onSuccess: async () => {
      onDeleted();
      await refresh("received-gifts");
      onClose();
    },
  });

  return (
    <Dialog open={gift !== null} onClose={onClose} title="Hapus catatan hadiah?">
      {gift && (
        <>
          <p>
            Catatan dari <strong>{gift.giverName}</strong> dihapus permanen dan totalnya ikut
            berkurang.
          </p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(gift.id)}
              disabled={remove.isPending}
            >
              Hapus catatan
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
