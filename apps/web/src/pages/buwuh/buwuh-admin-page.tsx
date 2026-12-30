import { useMutation, useQuery } from "@tanstack/react-query";
import { type BuwuhEntry, DEFAULT_BUWUH_CATALOG, formatBuwuhItems } from "@wedding/shared";
import { Download, ListPlus, Trash2 } from "lucide-react";
import { type FormEvent, type Ref, useEffect, useRef, useState } from "react";
import {
  BuwuhFields,
  type BuwuhValue,
  buwuhErrors,
  buwuhPayload,
} from "@/components/buwuh/buwuh-fields";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import {
  DetailNote,
  DetailPanel,
  DetailRows,
  useDetail,
  useWide,
} from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { MoneyInput } from "@/components/kit/money-input";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { HeaderSearch, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { adminApi, downloads } from "../../lib/admin-api.js";
import { formatShortDateTime } from "../../lib/datetime.js";
import { formatRupiah } from "../../lib/format.js";
import { buwuhCatalogQuery, buwuhQuery, useRefresh } from "../../lib/queries.js";
import { CatalogForm } from "./buwuh-list-forms.js";
import { GiftTable } from "./gift-table.js";
import { OpenEnvelopes, useSaveAmount } from "./open-envelopes.js";
import { BuwuhTotals } from "./totals.js";

const matches = (entry: BuwuhEntry, needle: string) =>
  [entry.name, entry.address, entry.note, formatBuwuhItems(entry.items)].some((text) =>
    text?.toLowerCase().includes(needle),
  );

/**
 * Catatan meja buwuh, satu tabel tanpa tab. Pencatatannya di HP meja (`/buwuh`); di sini admin mengisi
 * nominal amplop yang dibuka setelah acara, membetulkan catatan, dan mengekspor ke Excel untuk dibalas
 * saat pemberi punya hajat. Nominal bisa diisi untuk siapa pun: amplop perempuan tidak ditandai di
 * meja. Laptop: cari nama, Enter, ketik nominal, Enter, lalu cari nama berikutnya.
 */
export function BuwuhAdminPage() {
  const isWide = useWide();
  const list = useQuery(buwuhQuery);
  const catalog = useQuery(buwuhCatalogQuery);
  const goodsList = catalog.data?.items ?? [...DEFAULT_BUWUH_CATALOG];
  const items = list.data?.items ?? [];
  const summary = list.data?.summary;

  const [search, setSearch] = useState("");
  const [searchFocus, setSearchFocus] = useState(0);
  const [editing, setEditing] = useState<BuwuhEntry | null>(null);
  const [deleting, setDeleting] = useState<BuwuhEntry | null>(null);
  const [listOpen, setListOpen] = useState(false);
  /** HP: amplop yang sedang diisi, sekaligus tanda layar buka amplop sedang tampil. */
  const [opening, setOpening] = useState<string | null>(null);
  const amountInput = useRef<HTMLInputElement>(null);

  const needle = search.trim().toLowerCase();
  const rows = needle ? items.filter((entry) => matches(entry, needle)) : items;
  const detail = useDetail(rows, (entry) => entry.id, { ready: list.isSuccess, pool: items });
  const current = detail.item;

  return (
    <>
      <PageHeader
        title="Buwuh"
        actions={
          <MoreMenu
            items={[
              {
                label: "Atur daftar barang",
                icon: <ListPlus />,
                onSelect: () => setListOpen(true),
              },
              { label: "Ekspor Excel", icon: <Download />, href: downloads.buwuhXlsx },
            ]}
          />
        }
      />
      <HeaderSearch
        value={search}
        onChange={(value) => {
          setSearch(value);
          detail.reset();
        }}
        placeholder="Cari nama, alamat, atau barang"
        focusKey={searchFocus}
        onEnter={() => {
          if (!isWide) return;
          amountInput.current?.focus();
          amountInput.current?.select();
        }}
      />

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      {/* Di HP hasil pencarian langsung di bawah kotaknya. */}
      {summary && summary.count > 0 && (isWide || !needle) && (
        <BuwuhTotals summary={summary} catalog={goodsList} />
      )}

      <GiftTable
        rows={rows}
        entries={items}
        catalog={goodsList}
        selectedId={detail.markedId}
        onOpen={detail.open}
        emptyText={
          list.isPending ? "Memuat…" : needle ? "Tidak ada yang cocok" : "Belum ada catatan"
        }
      />

      {current && (
        <DetailPanel
          open
          onClose={detail.close}
          title={current.name}
          onEdit={() => setEditing(current)}
          more={[{ label: "Hapus", icon: <Trash2 />, onSelect: () => setDeleting(current) }]}
          footer={
            isWide ? (
              <Button size="xl" type="submit" form={AMOUNT_FORM}>
                Simpan
              </Button>
            ) : (
              <Button
                size="xl"
                variant={current.amount > 0 ? "outline" : "default"}
                onClick={() => setOpening(current.id)}
              >
                {current.amount > 0 ? "Ubah isi amplop" : "Isi amplop"}
              </Button>
            )
          }
        >
          {!isWide && current.amount > 0 && (
            <p className="text-[2rem] leading-tight font-semibold tracking-[-0.025em] tabular-nums">
              {formatRupiah(current.amount)}
            </p>
          )}
          <DetailRows
            rows={[
              ["Alamat", current.address],
              ["Barang", formatBuwuhItems(current.items)],
              ["Amplop diterima", current.envelopeAt && formatShortDateTime(current.envelopeAt)],
              ["Dicatat", formatShortDateTime(current.recordedAt)],
              ["Dicatat di", current.deviceName],
            ]}
          />
          {isWide && (
            <AmountForm
              key={current.id}
              entry={current}
              inputRef={amountInput}
              onSaved={() => {
                // Baris yang baru diisi tetap tampil di panel sampai nama berikutnya dicari.
                detail.open(current.id);
                setSearch("");
                setSearchFocus((count) => count + 1);
              }}
            />
          )}
          <DetailNote>{current.note}</DetailNote>
        </DetailPanel>
      )}

      {opening && (
        <OpenEnvelopes items={items} initial={opening} onClose={() => setOpening(null)} />
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Ubah catatan" wide>
        {editing && <EntryForm entry={editing} onDone={() => setEditing(null)} />}
      </Dialog>
      <Dialog open={listOpen} onClose={() => setListOpen(false)} title="Daftar barang">
        {listOpen && <CatalogForm onDone={() => setListOpen(false)} />}
      </Dialog>
      <DeleteDialog entry={deleting} onClose={() => setDeleting(null)} onDeleted={detail.reset} />
    </>
  );
}

const AMOUNT_FORM = "isi-amplop";

/** Nominal amplop di panel samping (laptop). */
function AmountForm({
  entry,
  inputRef,
  onSaved,
}: {
  entry: BuwuhEntry;
  inputRef: Ref<HTMLInputElement>;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState<number | null>(entry.amount || null);
  // Nominalnya berubah dari tempat lain (Ubah, HP lain): isian lama tidak boleh menimpanya.
  useEffect(() => setAmount(entry.amount || null), [entry.amount]);
  const save = useSaveAmount();
  const unchanged = (amount ?? 0) === entry.amount;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    if (unchanged) return event.currentTarget.querySelector("input")?.focus();
    save.mutate(
      { id: entry.id, amount: amount ?? 0 },
      {
        onSuccess: () => {
          toast(
            amount
              ? `${entry.name}, ${formatRupiah(amount)}`
              : `Isi amplop ${entry.name} dikosongkan`,
          );
          onSaved();
        },
      },
    );
  }

  return (
    <form id={AMOUNT_FORM} onSubmit={onSubmit} className="grid gap-3">
      <Field label="Isi amplop">
        {(id) => (
          <MoneyInput
            id={id}
            ref={inputRef}
            value={amount}
            maxLength={15}
            onValueChange={setAmount}
            className="h-20 rounded-[1.75rem] ps-14 text-[2rem]! font-semibold tracking-[-0.02em]"
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
    </form>
  );
}

function EntryForm({ entry, onDone }: { entry: BuwuhEntry; onDone: () => void }) {
  const refresh = useRefresh();
  const catalog = useQuery(buwuhCatalogQuery);
  const [initial] = useState<BuwuhValue>(() => ({
    gender: entry.gender,
    name: entry.name,
    address: entry.address ?? "",
    items: entry.items,
    envelope: entry.envelopeAt !== null,
    amount: entry.amount || null,
  }));
  const [value, setValue] = useState(initial);
  const [note, setNote] = useState(entry.note ?? "");
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? buwuhErrors(value) : null;

  const save = useMutation({
    mutationFn: () => adminApi.buwuh.update(entry.id, { ...buwuhPayload(value, initial), note }),
    meta: { toast: "Catatan diperbarui" },
    onSuccess: async () => {
      await refresh("buwuh");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const found = buwuhErrors(value);
    if (found.name || found.gift) return;
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <BuwuhFields
        value={value}
        onChange={setValue}
        catalog={catalog.data?.items ?? [...DEFAULT_BUWUH_CATALOG]}
        errors={errors}
      />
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
  entry,
  onClose,
  onDeleted,
}: {
  entry: BuwuhEntry | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.buwuh.remove(id),
    meta: { toast: "Catatan dihapus" },
    onSuccess: async () => {
      onClose();
      onDeleted();
      await refresh("buwuh");
    },
  });

  return (
    <Dialog open={entry !== null} onClose={onClose} title="Hapus catatan buwuh?">
      {entry && (
        <>
          <p>
            Catatan dari <strong>{entry.name}</strong> dihapus dan totalnya ikut berkurang.
          </p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(entry.id)}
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
