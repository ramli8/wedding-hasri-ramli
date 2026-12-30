import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  SESERAHAN_CATEGORIES,
  SESERAHAN_CATEGORY_LABEL,
  SESERAHAN_STATUS_LABEL,
  SESERAHAN_STATUSES,
  type SeserahanCategory,
  type SeserahanItem,
  type SeserahanStatus,
} from "@wedding/shared";
import { Download, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, useFresh } from "@/components/data-table/data-table";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { DetailNote, DetailPanel, DetailRows, useDetail } from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { MoneyInput } from "@/components/kit/money-input";
import { Segmented } from "@/components/kit/segmented";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatRupiah } from "../lib/format.js";
import { seserahanQuery, useRefresh } from "../lib/queries.js";

type Editing = { kind: "new" } | { kind: "edit"; item: SeserahanItem };

/** Mahar, seserahan, dan hantaran: daftar barang, penanggung jawab, harga, dan statusnya. */
export function SeserahanPage() {
  const refresh = useRefresh();
  const list = useQuery(seserahanQuery);
  const items = list.data?.items ?? [];
  const [editing, setEditing] = useState<Editing | null>(null);
  const { fresh, addFresh } = useFresh();
  const isMobile = useIsMobile();
  const [deleting, setDeleting] = useState<SeserahanItem | null>(null);

  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: SeserahanStatus }) =>
      adminApi.seserahan.setStatus(v.id, v.status),
    meta: { toast: "Status diperbarui", errorToast: true },
    onSuccess: () => refresh("seserahan"),
  });

  const [tab, setTab] = useState("semua");
  const detail = useDetail(
    items.filter((item) => tab === "semua" || item.status === tab),
    idOf,
    { pool: items },
  );
  const current = detail.item;

  const columns: ColumnDef<SeserahanItem, unknown>[] = [
    {
      id: "barang",
      accessorFn: (item) => item.name,
      header: "Barang",
      filterFn: (row, _id, value: string) => {
        const needle = value.toLowerCase();
        const { name, pic, note } = row.original;
        return [name, pic, note].some((text) => text?.toLowerCase().includes(needle));
      },
      cell: ({ row, table }) => {
        const item = row.original;
        const onOpen = () => detail.open(item.id);
        if (!isMobile) return <TitleCell title={item.name} onOpen={onOpen} />;
        return (
          <CompactRow
            row={row}
            table={table}
            title={item.name}
            lead={SESERAHAN_CATEGORY_LABEL[item.category]}
            details={[item.pic]}
            end={
              <span className="font-semibold tabular-nums">
                {item.price !== null && formatRupiah(item.price)}
                <span className="block text-sm font-normal text-muted-foreground">
                  {SESERAHAN_STATUS_LABEL[item.status]}
                </span>
              </span>
            }
            onOpen={onOpen}
          />
        );
      },
    },
    {
      id: "kategori",
      meta: { card: "hidden" },
      header: "Kategori",
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {SESERAHAN_CATEGORY_LABEL[row.original.category]}
        </span>
      ),
    },
    {
      id: "status",
      meta: { card: "hidden" },
      header: "Status",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{SESERAHAN_STATUS_LABEL[row.original.status]}</span>
      ),
    },
    {
      id: "harga",
      meta: { card: "hidden", className: "text-end" },
      header: "Harga",
      cell: ({ row }) =>
        row.original.price !== null && (
          <span className="font-semibold tabular-nums">{formatRupiah(row.original.price)}</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Seserahan"
        actions={
          <>
            <AddButton noun="barang" onClick={() => setEditing({ kind: "new" })} />
            <MoreMenu
              items={[{ label: "Ekspor Excel", icon: <Download />, href: downloads.seserahanXlsx }]}
            />
          </>
        }
      />

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      <DataTable
        columns={columns}
        data={items}
        getRowId={idOf}
        fresh={fresh}
        selectedId={detail.markedId}
        searchPlaceholder="Cari barang atau penanggung jawab"
        searchKey="barang"
        emptyText={list.isPending ? "Memuat…" : "Belum ada barang"}
        tabs={{
          label: "Status seserahan",
          value: tab,
          onChange: (next) => {
            setTab(next);
            detail.reset();
          },
          items: SESERAHAN_STATUSES.map((value) => ({
            value,
            label: SESERAHAN_STATUS_LABEL[value],
            match: (item: SeserahanItem) => item.status === value,
          })),
        }}
      />

      {current && (
        <DetailPanel
          open
          onClose={detail.close}
          title={current.name}
          note={SESERAHAN_CATEGORY_LABEL[current.category]}
          onEdit={() => setEditing({ kind: "edit", item: current })}
          more={[{ label: "Hapus", icon: <Trash2 />, onSelect: () => setDeleting(current) }]}
        >
          <StatusPicker
            value={
              setStatus.isPending && setStatus.variables.id === current.id
                ? setStatus.variables.status
                : current.status
            }
            onChange={(status) => setStatus.mutate({ id: current.id, status })}
          />
          <DetailRows
            rows={[
              ["Harga", current.price !== null && formatRupiah(current.price)],
              ["Penanggung jawab", current.pic],
            ]}
          />
          <DetailNote>{current.note}</DetailNote>
        </DetailPanel>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.kind === "edit" ? "Ubah barang" : "Tambah barang"}
      >
        {editing && (
          <ItemForm
            item={editing.kind === "edit" ? editing.item : null}
            onCreated={addFresh}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} onDeleted={detail.close} />
    </>
  );
}

const idOf = (item: SeserahanItem) => item.id;

/** Empat status berurutan; dua baris di tempat sempit supaya namanya tetap utuh. */
function StatusPicker({
  value,
  onChange,
}: {
  value: SeserahanStatus;
  onChange: (status: SeserahanStatus) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {SESERAHAN_STATUSES.map((status) => (
        <Button
          key={status}
          variant={value === status ? "default" : "outline"}
          aria-pressed={value === status}
          onClick={() => value !== status && onChange(status)}
        >
          {SESERAHAN_STATUS_LABEL[status]}
        </Button>
      ))}
    </div>
  );
}

function ItemForm({
  item,
  onCreated,
  onDone,
}: {
  item: SeserahanItem | null;
  onCreated: (id: string) => void;
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const [category, setCategory] = useState<SeserahanCategory>(item?.category ?? "seserahan");
  const [name, setName] = useState(item?.name ?? "");
  const [pic, setPic] = useState(item?.pic ?? "");
  const [price, setPrice] = useState<number | null>(item?.price ?? null);
  const [status, setStatus] = useState<SeserahanStatus>(item?.status ?? "rencana");
  const [note, setNote] = useState(item?.note ?? "");
  const [submitted, setSubmitted] = useState(false);
  const nameError = submitted && !name.trim() ? "Nama barang wajib diisi" : null;

  const save = useMutation({
    mutationFn: () => {
      const input = { category, name, pic, price, status, note };
      return item ? adminApi.seserahan.update(item.id, input) : adminApi.seserahan.create(input);
    },
    meta: { toast: item ? "Seserahan diperbarui" : "Seserahan ditambahkan" },
    onSuccess: async ({ item: saved }) => {
      if (!item) onCreated(saved.id);
      await refresh("seserahan");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim()) return;
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Segmented
        label="Kategori"
        options={SESERAHAN_CATEGORIES.map((value) => ({
          value,
          label: SESERAHAN_CATEGORY_LABEL[value],
        }))}
        value={category}
        onChange={setCategory}
      />
      <Field label="Nama barang" required error={nameError}>
        {(id) => (
          <Input
            id={id}
            autoFocus={!item}
            maxLength={120}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Penanggung jawab">
          {(id) => (
            <Input
              id={id}
              maxLength={60}
              autoComplete="off"
              value={pic}
              onChange={(e) => setPic(e.target.value)}
            />
          )}
        </Field>
        <Field label="Harga">
          {(id) => <MoneyInput id={id} value={price} onValueChange={setPrice} />}
        </Field>
      </div>
      <div className="grid gap-2">
        <span className="text-sm font-medium">Status</span>
        <StatusPicker value={status} onChange={setStatus} />
      </div>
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

function DeleteDialog({
  item,
  onClose,
  onDeleted,
}: {
  item: SeserahanItem | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.seserahan.remove(id),
    meta: { toast: "Seserahan dihapus" },
    onSuccess: async () => {
      onDeleted();
      await refresh("seserahan");
      onClose();
    },
  });
  return (
    <Dialog open={item !== null} onClose={onClose} title="Hapus barang?">
      {item && (
        <>
          <p>
            <strong>{item.name}</strong> dihapus dari daftar.
          </p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(item.id)}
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
