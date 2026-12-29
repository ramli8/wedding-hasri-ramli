import { useMutation, useQuery } from "@tanstack/react-query";
import type { AdminWish, MediaRef } from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { ImageField } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { DIALOG_TITLE, Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { ItemList } from "@/components/kit/item-list";
import { Panel } from "@/components/kit/panel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { adminApi } from "../../lib/admin-api.js";
import { useRefresh, wishesQuery } from "../../lib/queries.js";

type Editing = { kind: "new" } | { kind: "edit"; item: AdminWish };
type Releasing = { wish: AdminWish; guestId: string; guestName: string };

export function WishList() {
  const refresh = useRefresh();
  const wishes = useQuery(wishesQuery);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<AdminWish | null>(null);
  const [releasing, setReleasing] = useState<Releasing | null>(null);

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.invitation.reorderWishes(ids),
    meta: { toast: "Urutan disimpan" },
    onSuccess: () => refresh("invitation"),
  });

  const receive = useMutation({
    mutationFn: (v: { wishId: string; guestId: string }) =>
      adminApi.invitation.receiveWishClaim(v.wishId, v.guestId),
    meta: { toast: "Kado ditandai diterima" },
    onSuccess: () => Promise.all([refresh("invitation"), refresh("received-gifts")]),
  });

  const unclaim = useMutation({
    mutationFn: (v: { wishId: string; guestId: string }) =>
      adminApi.invitation.removeWishClaim(v.wishId, v.guestId),
    meta: { toast: "Pilihan tamu dilepas" },
    onSuccess: async () => {
      await refresh("invitation");
      setReleasing(null);
    },
  });

  const items = wishes.data ?? [];

  return (
    <>
      {wishes.isError && <Alert tone="error">{wishes.error.message}</Alert>}
      {reorder.error && <Alert tone="error">{reorder.error.message}</Alert>}
      {receive.error && <Alert tone="error">{receive.error.message}</Alert>}
      <Panel
        title={items.length > 0 ? `${items.length} kado` : "Belum ada kado"}
        action={
          <Button
            variant="outline"
            aria-label="Tambah kado"
            onClick={() => setEditing({ kind: "new" })}
          >
            Tambah
          </Button>
        }
      >
        {items.length > 0 && (
          <ItemList
            items={items}
            image={(item) =>
              item.photo && (
                <img
                  src={item.photo.thumb}
                  alt=""
                  className="size-12 shrink-0 rounded-md object-cover"
                />
              )
            }
            title={(item) => item.name}
            note={(item) =>
              [
                item.isFulfilled
                  ? "Sudah terpenuhi"
                  : item.claimed > 0
                    ? `${item.claimed} dari ${item.quantity} dipilih`
                    : item.quantity > 1 && `Butuh ${item.quantity}`,
                item.note,
              ]
                .filter(Boolean)
                .join(" · ")
            }
            extra={(item) =>
              item.claims.length > 0 && (
                <ul className="mb-2.5 grid gap-1 text-sm">
                  {item.claims.map((claim) => (
                    <li key={claim.guestId} className="flex flex-wrap items-center gap-x-2">
                      <span className="me-auto text-muted-foreground">
                        {claim.guestName}
                        {item.quantity > 1 && ` · ${claim.quantity}`}
                        {claim.receivedGiftId && " · sudah diterima"}
                      </span>
                      {!claim.receivedGiftId && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={receive.isPending}
                          onClick={() =>
                            receive.mutate({ wishId: item.id, guestId: claim.guestId })
                          }
                        >
                          Tandai diterima
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={unclaim.isPending}
                        onClick={() =>
                          setReleasing({
                            wish: item,
                            guestId: claim.guestId,
                            guestName: claim.guestName,
                          })
                        }
                      >
                        Lepas
                      </Button>
                    </li>
                  ))}
                </ul>
              )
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
        title={editing?.kind === "edit" ? "Ubah kado" : "Tambah kado"}
      >
        {editing && (
          <WishForm
            item={editing.kind === "edit" ? editing.item : null}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} />

      <AlertDialog open={releasing !== null} onOpenChange={(open) => !open && setReleasing(null)}>
        <AlertDialogContent>
          <AlertDialogHeader className="text-start">
            <AlertDialogTitle className={DIALOG_TITLE}>
              Lepas pilihan {releasing?.guestName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              “{releasing?.wish.name}” tidak lagi tercatat dipilih oleh tamu ini, dan tamu lain bisa
              memilihnya. Tamu tidak diberi tahu.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {unclaim.error && <Alert tone="error">{unclaim.error.message}</Alert>}
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={unclaim.isPending}
              onClick={(event) => {
                // Tetap terbuka sampai server menjawab; galat tampil di dialog.
                event.preventDefault();
                if (releasing)
                  unclaim.mutate({ wishId: releasing.wish.id, guestId: releasing.guestId });
              }}
            >
              Lepas pilihan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function WishForm({ item, onDone }: { item: AdminWish | null; onDone: () => void }) {
  const refresh = useRefresh();
  const [name, setName] = useState(item?.name ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [url, setUrl] = useState(item?.url ?? "");
  const [photo, setPhoto] = useState<MediaRef | null>(item?.photo ?? null);
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));

  const save = useMutation({
    mutationFn: () => {
      const input = {
        name,
        note,
        url,
        photoMediaId: photo?.id ?? null,
        quantity: Number(quantity),
      };
      return item
        ? adminApi.invitation.updateWish(item.id, input)
        : adminApi.invitation.createWish(input);
    },
    meta: { toast: item ? "Kado diperbarui" : "Kado ditambahkan" },
    onSuccess: async () => {
      await refresh("invitation");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Field label="Nama kado" required>
          {(id) => (
            <Input
              id={id}
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Jumlah dibutuhkan" required>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Keterangan">
        {(id) => (
          <Input
            placeholder="Warna atau ukuran"
            id={id}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      <Field label="Tautan toko">
        {(id) => (
          <Input
            placeholder="https://"
            id={id}
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        )}
      </Field>

      <ImageField
        label="Foto"
        value={photo}
        onChange={setPhoto}
        recommendation="Persegi 1:1, 800 × 800 px"
      />

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} disabled={!name.trim()} />
    </form>
  );
}

function DeleteDialog({ item, onClose }: { item: AdminWish | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.invitation.removeWish(id),
    meta: { toast: "Kado dihapus" },
    onSuccess: async () => {
      await refresh("invitation");
      onClose();
    },
  });

  return (
    <Dialog open={item !== null} onClose={onClose} title={`Hapus “${item?.name}”?`}>
      {item && (
        <>
          <p>Kado ini dan fotonya dihapus dari daftar.</p>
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
              Hapus kado
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
