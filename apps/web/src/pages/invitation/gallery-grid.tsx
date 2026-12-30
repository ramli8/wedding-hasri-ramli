import { useMutation, useQuery } from "@tanstack/react-query";
import { type GalleryItem, MAX_UPLOAD_MB } from "@wedding/shared";
import { ArrowLeft, ArrowRight, ArrowUpToLine, SquarePen, Trash2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { uploadSizeError } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { useFileDrop } from "@/components/kit/file-drop";
import { FormFooter } from "@/components/kit/invitation-kit";
import { movedIds } from "@/components/kit/item-list";
import { Panel } from "@/components/kit/panel";
import { toast } from "@/components/kit/toast";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { adminApi } from "../../lib/admin-api.js";
import { galleryQuery, useRefresh } from "../../lib/queries.js";

const ACCEPT = "image/jpeg,image/png,image/webp";

export function GalleryGrid() {
  const refresh = useRefresh();
  const gallery = useQuery(galleryQuery);
  const picker = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [deleting, setDeleting] = useState<GalleryItem | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<{ name: string; reason: string }[]>([]);

  // Foto diunggah satu per satu (resolusi asli bisa besar), lalu langsung dipasang ke galeri.
  // Satu berkas gagal tidak menghentikan sisanya; yang gagal dilaporkan di akhir.
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const failures: { name: string; reason: string }[] = [];
      let added = 0;
      setFailed([]);
      for (const [index, file] of files.entries()) {
        setProgress({ done: index, total: files.length });
        // Berkas di atas batas server dilewati tanpa diunggah (ukuran tidak diubah di peramban).
        if (uploadSizeError(file)) {
          failures.push({ name: file.name, reason: `lebih dari ${MAX_UPLOAD_MB} MB` });
          continue;
        }
        try {
          const { media } = await adminApi.media.upload(file);
          await adminApi.invitation.addGallery({ mediaId: media.id });
          added += 1;
          // Segarkan daftar tiap foto selesai, supaya foto muncul satu per satu.
          await refresh("invitation");
        } catch (error) {
          failures.push({
            name: file.name,
            reason: error instanceof Error ? error.message : "gagal diunggah",
          });
        }
      }
      setFailed(failures);
      return { added, failed: failures.length };
    },
    meta: { toast: false },
    onSuccess: ({ added, failed }) => {
      // Daftar yang gagal hilang bila admin pindah bagian, jadi jumlahnya ikut disebut di sini.
      if (failed > 0)
        toast(`${added} foto ditambahkan, ${failed} gagal`, { tone: "error", ms: 6_000 });
      else if (added > 0) toast(`${added} foto ditambahkan`);
    },
    onSettled: async () => {
      setProgress(null);
      await refresh("invitation");
    },
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.invitation.reorderGallery(ids),
    meta: { toast: "Urutan disimpan" },
    onSuccess: () => refresh("invitation"),
  });

  const items = gallery.data ?? [];
  /** Pindahkan langsung ke urutan pertama (tanpa menggeser satu per satu). */
  const moveFirst = (index: number) => {
    const ids = items.map((item) => item.id);
    const [id] = ids.splice(index, 1);
    if (id === undefined) return;
    reorder.mutate([id, ...ids]);
  };

  const { over, drop } = useFileDrop({
    accept: ACCEPT,
    multiple: true,
    disabled: upload.isPending,
    onFiles: (files) => upload.mutate(files),
    onReject: (file) => toast(`“${file.name}” bukan foto JPG, PNG, atau WebP`, { tone: "error" }),
  });
  const move = (index: number, delta: -1 | 1) => {
    const ids = movedIds(items, index, delta);
    if (ids) reorder.mutate(ids);
  };

  return (
    <div {...drop} className="flex flex-col gap-4">
      <input
        ref={picker}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Pilih foto galeri"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) upload.mutate(files);
        }}
      />
      {gallery.isError && <Alert tone="error">{gallery.error.message}</Alert>}
      {upload.error && <Alert tone="error">{upload.error.message}</Alert>}
      {failed.length > 0 && (
        <Alert tone="error">
          <p>
            {failed.length} foto gagal ditambahkan; foto lain tetap tersimpan. Coba pilih ulang foto
            berikut:
          </p>
          <ul className="mt-1 list-disc ps-5">
            {failed.map((file, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: nama berkas boleh kembar
              <li key={index} className="break-all">
                {file.name}: {file.reason}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {reorder.error && <Alert tone="error">{reorder.error.message}</Alert>}

      <Panel
        title={items.length > 0 ? `${items.length} foto` : "Belum ada foto"}
        action={
          <Button
            variant="outline"
            aria-label="Tambah foto"
            onClick={() => picker.current?.click()}
            disabled={upload.isPending}
          >
            {progress ? `Mengunggah ${progress.done + 1} dari ${progress.total}…` : "Tambah"}
          </Button>
        }
        padded
        className={cn(over && "bg-accent ring-2 ring-primary")}
      >
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground max-md:hidden">
            Beberapa foto sekaligus bisa diseret ke sini.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {items.map((item, index) => (
              <li key={item.id} className="relative aspect-square">
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  aria-label={`Keterangan foto ${index + 1}`}
                  className="block size-full overflow-hidden rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <img
                    src={item.photo.thumb}
                    alt={item.caption ?? ""}
                    className="size-full object-cover"
                  />
                  {item.caption && (
                    <span className="absolute inset-x-0 bottom-0 truncate rounded-b-2xl bg-black/60 px-3 py-1.5 text-start text-sm text-white">
                      {item.caption}
                    </span>
                  )}
                </button>
                <div className="absolute inset-e-0 top-0 [&_svg]:size-6 [&_svg]:rounded-md [&_svg]:bg-background/90 [&_svg]:p-1">
                  <DataTableRowActions
                    actions={[
                      {
                        label: "Keterangan",
                        icon: <SquarePen />,
                        onSelect: () => setEditing(item),
                      },
                      {
                        label: "Jadikan pertama",
                        icon: <ArrowUpToLine />,
                        disabled: index === 0 || reorder.isPending,
                        onSelect: () => moveFirst(index),
                      },
                      {
                        label: "Majukan",
                        icon: <ArrowLeft />,
                        disabled: index === 0 || reorder.isPending,
                        onSelect: () => move(index, -1),
                      },
                      {
                        label: "Mundurkan",
                        icon: <ArrowRight />,
                        disabled: index === items.length - 1 || reorder.isPending,
                        onSelect: () => move(index, 1),
                      },
                      "separator",
                      {
                        label: "Hapus",
                        icon: <Trash2 />,
                        destructive: true,
                        onSelect: () => setDeleting(item),
                      },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Keterangan foto">
        {editing && <CaptionForm item={editing} onDone={() => setEditing(null)} />}
      </Dialog>
      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}

function CaptionForm({ item, onDone }: { item: GalleryItem; onDone: () => void }) {
  const refresh = useRefresh();
  const [caption, setCaption] = useState(item.caption ?? "");
  const save = useMutation({
    mutationFn: () => adminApi.invitation.captionGallery(item.id, { caption }),
    meta: { toast: "Keterangan disimpan" },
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
      <Field label="Keterangan">
        {(id) => (
          <Input
            id={id}
            maxLength={160}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

function DeleteDialog({ item, onClose }: { item: GalleryItem | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.invitation.removeGallery(id),
    meta: { toast: "Foto dihapus" },
    onSuccess: async () => {
      await refresh("invitation");
      onClose();
    },
  });

  return (
    <Dialog open={item !== null} onClose={onClose} title="Hapus foto ini?">
      {item && (
        <>
          <p>Foto dihapus dari galeri dan dari server.</p>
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
              Hapus foto
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
