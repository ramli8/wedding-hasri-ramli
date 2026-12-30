import { useMutation, useQuery } from "@tanstack/react-query";
import type { MediaRef, StoryItem } from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { ImageField } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { ItemList } from "@/components/kit/item-list";
import { Panel } from "@/components/kit/panel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../../lib/admin-api.js";
import { storyQuery, useRefresh } from "../../lib/queries.js";

type Editing = { kind: "new" } | { kind: "edit"; item: StoryItem };

export function StoryList() {
  const refresh = useRefresh();
  const story = useQuery(storyQuery);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<StoryItem | null>(null);

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.invitation.reorderStory(ids),
    meta: { toast: "Urutan disimpan" },
    onSuccess: () => refresh("invitation"),
  });

  const items = story.data ?? [];

  return (
    <>
      {story.isError && <Alert tone="error">{story.error.message}</Alert>}
      {reorder.error && <Alert tone="error">{reorder.error.message}</Alert>}
      <Panel
        title={items.length > 0 ? `${items.length} cerita` : "Belum ada cerita"}
        action={
          <Button
            variant="outline"
            aria-label="Tambah cerita"
            onClick={() => setEditing({ kind: "new" })}
          >
            Tambah
          </Button>
        }
      >
        {items.length > 0 && (
          <ItemList
            items={items}
            title={(item) => item.title}
            note={(item) => [item.whenLabel, item.place].filter(Boolean).join(" · ")}
            image={(item) =>
              item.photo && (
                <img
                  src={item.photo.thumb}
                  alt=""
                  className="size-14 shrink-0 rounded-xl object-cover"
                />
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
        title={editing?.kind === "edit" ? "Ubah cerita" : "Tambah cerita"}
      >
        {editing && (
          <StoryForm
            item={editing.kind === "edit" ? editing.item : null}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function StoryForm({ item, onDone }: { item: StoryItem | null; onDone: () => void }) {
  const refresh = useRefresh();
  const [whenLabel, setWhenLabel] = useState(item?.whenLabel ?? "");
  const [place, setPlace] = useState(item?.place ?? "");
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [photo, setPhoto] = useState<MediaRef | null>(item?.photo ?? null);

  const save = useMutation({
    mutationFn: () => {
      const input = { whenLabel, place, title, body, photoMediaId: photo?.id ?? null };
      return item
        ? adminApi.invitation.updateStory(item.id, input)
        : adminApi.invitation.createStory(input);
    },
    meta: { toast: item ? "Cerita diperbarui" : "Cerita ditambahkan" },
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
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <Field label="Waktu">
          {(id) => (
            <Input
              placeholder="Mei 2022"
              id={id}
              value={whenLabel}
              onChange={(e) => setWhenLabel(e.target.value)}
            />
          )}
        </Field>
        <Field label="Judul" required>
          {(id) => (
            <Input id={id} required value={title} onChange={(e) => setTitle(e.target.value)} />
          )}
        </Field>
      </div>
      <Field label="Tempat">
        {(id) => (
          <Input id={id} maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} />
        )}
      </Field>
      <Field label="Cerita">
        {(id) => (
          <Textarea
            id={id}
            className="min-h-32"
            maxLength={1500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>

      <ImageField
        label="Foto"
        value={photo}
        onChange={setPhoto}
        recommendation="Lanskap 3:2, 2400 × 1600 px"
      />

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} disabled={!title.trim()} />
    </form>
  );
}

function DeleteDialog({ item, onClose }: { item: StoryItem | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.invitation.removeStory(id),
    meta: { toast: "Cerita dihapus" },
    onSuccess: async () => {
      await refresh("invitation");
      onClose();
    },
  });

  return (
    <Dialog open={item !== null} onClose={onClose} title={`Hapus “${item?.title}”?`}>
      {item && (
        <>
          <p>Cerita ini dan fotonya dihapus dari undangan.</p>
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
              Hapus cerita
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
