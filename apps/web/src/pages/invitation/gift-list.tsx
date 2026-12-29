import { useMutation, useQuery } from "@tanstack/react-query";
import {
  GIFT_KIND_LABEL,
  GIFT_KINDS,
  type Gift,
  type GiftKind,
  type MediaRef,
} from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { ImageField } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { ItemList } from "@/components/kit/item-list";
import { Panel } from "@/components/kit/panel";
import { Select } from "@/components/kit/select";
import { Input } from "@/components/ui/input";
import { adminApi } from "../../lib/admin-api.js";
import { giftsQuery, useRefresh } from "../../lib/queries.js";
import { logoBank } from "../ticket/undangan/bank.js";

type Editing = { kind: "new" } | { kind: "edit"; item: Gift };

export function GiftList() {
  const refresh = useRefresh();
  const gifts = useQuery(giftsQuery);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Gift | null>(null);

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.invitation.reorderGifts(ids),
    meta: { toast: "Urutan disimpan" },
    onSuccess: () => refresh("invitation"),
  });

  const items = gifts.data ?? [];

  return (
    <>
      {gifts.isError && <Alert tone="error">{gifts.error.message}</Alert>}
      {reorder.error && <Alert tone="error">{reorder.error.message}</Alert>}
      <Panel
        title={items.length > 0 ? `${items.length} rekening` : "Belum ada rekening"}
        action={
          <Button
            variant="outline"
            aria-label="Tambah rekening"
            onClick={() => setEditing({ kind: "new" })}
          >
            Tambah
          </Button>
        }
      >
        {items.length > 0 && (
          <ItemList
            items={items}
            image={(item) => <ProviderLogo provider={item.provider} />}
            title={(item) => <span className="tabular-nums">{item.accountNumber}</span>}
            note={(item) =>
              [`a.n. ${item.accountName}`, item.qr && "dengan QRIS"].filter(Boolean).join(" · ")
            }
            onEdit={(item) => setEditing({ kind: "edit", item })}
            onDelete={setDeleting}
            onReorder={(ids) => reorder.mutate(ids)}
            busy={reorder.isPending}
          />
        )}
      </Panel>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        wide
        title={editing?.kind === "edit" ? "Ubah rekening" : "Tambah rekening"}
      >
        {editing && (
          <GiftForm
            item={editing.kind === "edit" ? editing.item : null}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

/** Logo bank yang sama dengan di undangan; bank tanpa logo ditulis namanya. */
function ProviderLogo({ provider }: { provider: string }) {
  const logo = logoBank(provider);
  return (
    <span className="grid h-12 w-20 shrink-0 place-items-center">
      {logo ? (
        <img
          src={logo.src}
          alt={provider}
          style={{ height: logo.tinggi }}
          className="max-w-full object-contain"
        />
      ) : (
        <span className="text-sm font-semibold break-words">{provider}</span>
      )}
    </span>
  );
}

function GiftForm({ item, onDone }: { item: Gift | null; onDone: () => void }) {
  const refresh = useRefresh();
  const [kind, setKind] = useState<GiftKind>(item?.kind ?? "bank");
  const [provider, setProvider] = useState(item?.provider ?? "");
  const [accountName, setAccountName] = useState(item?.accountName ?? "");
  const [accountNumber, setAccountNumber] = useState(item?.accountNumber ?? "");
  const [qr, setQr] = useState<MediaRef | null>(item?.qr ?? null);

  const save = useMutation({
    mutationFn: () => {
      const input = { kind, provider, accountName, accountNumber, qrMediaId: qr?.id ?? null };
      return item
        ? adminApi.invitation.updateGift(item.id, input)
        : adminApi.invitation.createGift(input);
    },
    meta: { toast: item ? "Rekening diperbarui" : "Rekening ditambahkan" },
    onSuccess: async () => {
      await refresh("invitation");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  const ready = provider.trim() && accountName.trim() && accountNumber.trim();

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Jenis">
          {(id) => (
            <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as GiftKind)}>
              {GIFT_KINDS.map((value) => (
                <option key={value} value={value}>
                  {GIFT_KIND_LABEL[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={kind === "bank" ? "Nama bank" : "Nama e-wallet"} required>
          {(id) => (
            <Input
              placeholder={kind === "bank" ? "BCA" : "DANA"}
              id={id}
              required
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
            />
          )}
        </Field>
        <Field label={kind === "bank" ? "Nomor rekening" : "Nomor"} required>
          {(id) => (
            <Input
              id={id}
              required
              inputMode="numeric"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
            />
          )}
        </Field>
        <Field label="Atas nama" required>
          {(id) => (
            <Input
              id={id}
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            />
          )}
        </Field>
      </div>
      <ImageField
        label="Gambar QRIS"
        value={qr}
        onChange={setQr}
        recommendation="Persegi 1:1, dengan tepi putih di sekeliling kode"
      />

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} disabled={!ready} />
    </form>
  );
}

function DeleteDialog({ item, onClose }: { item: Gift | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.invitation.removeGift(id),
    meta: { toast: "Rekening dihapus" },
    onSuccess: async () => {
      await refresh("invitation");
      onClose();
    },
  });

  return (
    <Dialog open={item !== null} onClose={onClose} title={`Hapus ${item?.provider}?`}>
      {item && (
        <>
          <p>Rekening ini dihapus dari undangan.</p>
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
              Hapus rekening
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
