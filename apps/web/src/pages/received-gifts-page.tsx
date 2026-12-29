import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  RECEIVED_GIFT_KIND_LABEL,
  RECEIVED_GIFT_KINDS,
  type ReceivedGift,
  type ReceivedGiftKind,
} from "@wedding/shared";
import { Check, CircleCheck, Download, ListChecks, SquarePen, Trash2, Undo2 } from "lucide-react";
import { type FormEvent, useDeferredValue, useState } from "react";
import { DataTableBulkActions } from "@/components/data-table/bulk-actions";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { selectColumn } from "@/components/data-table/select-column";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { MoneyInput } from "@/components/kit/money-input";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatRupiah } from "../lib/format.js";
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
  const summary = list.data?.summary;

  const thank = useMutation({
    mutationFn: (v: { id: string; thanked: boolean }) =>
      adminApi.receivedGifts.thank(v.id, v.thanked),
    meta: { toast: "Tanda dibalas diperbarui" },
    onSuccess: () => refresh("received-gifts"),
  });

  const columns: ColumnDef<ReceivedGift, unknown>[] = [
    selectColumn<ReceivedGift>(),
    {
      id: "pemberi",
      accessorFn: (gift) => gift.giverName,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Pemberi" />,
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
        if (isMobile)
          return (
            <CompactRow
              row={row}
              table={table}
              title={gift.giverName}
              lead={giftValue(gift)}
              details={[gift.kind !== "barang" && KIND_SHORT_LABEL[gift.kind].toLowerCase()]}
              onOpen={() => setEditing({ kind: "edit", gift })}
            />
          );
        return (
          <TitleCell
            title={gift.giverName}
            note={gift.note}
            onOpen={() => setEditing({ kind: "edit", gift })}
          />
        );
      },
    },
    {
      id: "jenis",
      accessorFn: (gift) => gift.kind,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Jenis" />,
      cell: ({ row }) => RECEIVED_GIFT_KIND_LABEL[row.original.kind],
      meta: { card: "hidden" },
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    },
    {
      id: "nilai",
      accessorFn: (gift) => gift.amount ?? 0,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Nilai" />,
      cell: ({ row }) => <span className="font-semibold">{giftValue(row.original)}</span>,
      meta: { card: "hidden" },
    },
    {
      id: "aksi",
      cell: ({ row }) => {
        const gift = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            {gift.thankedAt ? (
              <Button
                variant="ghost"
                aria-label={`Sudah dibalas: ${gift.giverName}`}
                onClick={() => setSendingId(gift.id)}
                className="font-normal text-muted-foreground max-md:px-0"
              >
                Sudah dibalas
              </Button>
            ) : (
              <Button
                variant="outline"
                aria-label={`Balas ${gift.giverName}`}
                onClick={() => setSendingId(gift.id)}
              >
                Balas
              </Button>
            )}
            <div className="max-md:hidden">
              <DataTableRowActions
                actions={[
                  {
                    label: gift.thankedAt ? "Batal dibalas" : "Tandai dibalas",
                    icon: gift.thankedAt ? <Undo2 /> : <Check />,
                    onSelect: () => thank.mutate({ id: gift.id, thanked: !gift.thankedAt }),
                  },
                  {
                    label: "Ubah",
                    icon: <SquarePen />,
                    onSelect: () => setEditing({ kind: "edit", gift }),
                  },
                  "separator",
                  {
                    label: "Hapus",
                    icon: <Trash2 />,
                    destructive: true,
                    onSelect: () => setDeleting(gift),
                  },
                ]}
              />
            </div>
          </div>
        );
      },
      enableSorting: false,
      enableHiding: false,
    },
  ];

  return (
    <>
      <PageHeader
        title="Hadiah"
        summary={
          summary &&
          summary.count > 0 && (
            <>
              <b className="font-semibold text-foreground">
                {formatRupiah(summary.amplopTotal + summary.transferTotal)}
              </b>
              {summary.barangCount > 0 && ` · ${summary.barangCount} barang`}
            </>
          )
        }
        actions={
          <>
            {items.length > 0 && (
              <Button
                variant="outline"
                size="lg"
                className="max-md:hidden"
                onClick={() => setQueueOpen(true)}
              >
                Kirim beruntun
              </Button>
            )}
            <AddButton verb="Catat" noun="hadiah" onClick={() => setEditing({ kind: "new" })} />
            <MoreMenu
              items={[
                items.length > 0 && {
                  phone: true,
                  label: "Kirim beruntun",
                  icon: <ListChecks />,
                  onSelect: () => setQueueOpen(true),
                },
                items.length > 0 && {
                  phone: true,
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
      {thank.error && <Alert tone="error">{thank.error.message}</Alert>}

      <DataTable
        columns={columns}
        data={items}
        getRowId={(gift) => gift.id}
        selecting={selecting}
        onSelectingChange={setSelecting}
        searchPlaceholder="Cari pemberi atau barang"
        searchKey="pemberi"
        emptyText={
          list.isPending
            ? "Memuat…"
            : "Belum ada hadiah yang dicatat. Klik “Catat hadiah” untuk mulai."
        }
        tabs={{
          label: "Hadiah",
          items: [
            { value: "belum", label: "Belum dibalas", match: (gift) => !gift.thankedAt },
            { value: "uang", label: "Uang", match: (gift) => gift.kind !== "barang" },
            { value: "barang", label: "Barang", match: (gift) => gift.kind === "barang" },
          ],
        }}
        bulkActions={(table) => (
          <DataTableBulkActions table={table} entityName="catatan">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await Promise.all(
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

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.kind === "edit" ? "Ubah catatan hadiah" : "Catat hadiah"}
      >
        {editing && (
          <GiftForm
            gift={editing.kind === "edit" ? editing.gift : null}
            onDone={() => setEditing(null)}
            onDelete={() => {
              if (editing.kind === "edit") setDeleting(editing.gift);
              setEditing(null);
            }}
          />
        )}
      </Dialog>
      <ThanksQueueDialog open={queueOpen} onClose={() => setQueueOpen(false)} />
      <ThanksSendDialog giftId={sendingId} onClose={() => setSendingId(null)} />
      <DeleteDialog gift={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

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

function GiftForm({
  gift,
  onDone,
  onDelete,
}: {
  gift: ReceivedGift | null;
  onDone: () => void;
  onDelete: () => void;
}) {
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
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm leading-none font-medium">Jenis</legend>
        <div className="grid grid-cols-3 gap-2">
          {RECEIVED_GIFT_KINDS.map((value) => (
            <Button
              key={value}
              variant={kind === value ? "default" : "outline"}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              className="h-11 md:h-10"
            >
              {KIND_SHORT_LABEL[value]}
            </Button>
          ))}
        </div>
      </fieldset>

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
              className="h-11 text-base md:h-9 md:text-sm"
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
                    className="h-11 md:h-9"
                  >
                    +{note / 1000}rb
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  disabled={!amount}
                  onClick={() => setAmount(null)}
                  className="h-11 text-muted-foreground md:h-9"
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
                className="h-11 text-base md:h-9 md:text-sm"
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
                className="h-11 text-base md:h-9 md:text-sm"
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
            className="h-11 text-base md:h-9 md:text-sm"
          />
        )}
      </Field>

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter
        onCancel={onDone}
        pending={save.isPending}
        onDelete={gift ? onDelete : undefined}
      />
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
              className={cn("h-11 text-base md:h-9 md:text-sm", guestId && "pe-24")}
            />
            {guestId && (
              <span className="text-sm text-muted-foreground absolute end-2 top-1/2 -translate-y-1/2">
                Tamu
              </span>
            )}
          </div>
          {matches.length > 0 && (
            <ul className="overflow-hidden rounded-md border" aria-label="Tamu undangan yang cocok">
              {matches.map((guest) => (
                <li key={guest.id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onPick(guest)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <span className="truncate">{guest.displayName}</span>
                    {groupName(guest.groupId) && (
                      <span className="shrink-0 text-xs text-muted-foreground">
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

function DeleteDialog({ gift, onClose }: { gift: ReceivedGift | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.receivedGifts.remove(id),
    meta: { toast: "Hadiah dihapus" },
    onSuccess: async () => {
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
