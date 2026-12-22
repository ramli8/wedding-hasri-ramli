import { useMutation, useQuery } from "@tanstack/react-query";
import type { GuestUpload } from "@wedding/shared";
import { Download, Images, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Pagination } from "@/components/kit/pagination";
import { Card } from "@/components/ui/card";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatDateTime } from "../lib/datetime.js";
import { guestUploadsQuery, useRefresh } from "../lib/queries.js";

const PAGE_SIZE = 24;

/** Foto kiriman tamu dari halaman undangan: dilihat, diunduh, dan dihapus di sini. */
export function GuestUploads() {
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<GuestUpload | null>(null);
  const [deleting, setDeleting] = useState<GuestUpload | null>(null);
  const list = useQuery(guestUploadsQuery(page));
  const total = list.data?.total ?? 0;
  const zipParts = list.data?.zipParts ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Menghapus foto terakhir di halaman terakhir: pindah ke halaman yang masih ada isinya.
  useEffect(() => {
    if (list.data && page > pageCount) setPage(pageCount);
  }, [list.data, page, pageCount]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">{total} foto</p>
        {zipParts > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: zipParts }, (_, i) => i + 1).map((part) => (
              <Button key={part} variant="outline" asChild>
                <a href={downloads.guestUploadsZip(part)}>
                  <Download aria-hidden />
                  {zipParts > 1 ? `Unduh ZIP ${part}` : "Unduh ZIP"}
                </a>
              </Button>
            ))}
          </div>
        )}
      </div>

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      {list.data && total === 0 ? (
        <Card className="items-center px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-muted">
            <Images className="size-6" aria-hidden />
          </span>
          <div className="space-y-1">
            <p className="font-semibold">Belum ada foto</p>
            <p className="text-sm text-muted-foreground">
              Mulai hari acara, tamu bisa mengirim foto dari halaman undangannya.
            </p>
          </div>
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {list.data?.items.map((photo) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => setViewing(photo)}
                className="group grid w-full gap-2 rounded-xl text-start focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="block overflow-hidden rounded-xl border bg-muted shadow-xs">
                  <img
                    src={photo.media.thumb}
                    alt={`Foto dari ${photo.guestName}`}
                    loading="lazy"
                    className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </span>
                <span className="grid gap-0.5 px-0.5">
                  <span className="truncate text-sm font-medium">{photo.guestName}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[photo.groupName, formatDateTime(photo.createdAt)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onPage={setPage} />}

      <Dialog
        open={viewing !== null}
        onClose={() => setViewing(null)}
        wide
        title={viewing?.guestName ?? ""}
      >
        {viewing && (
          <>
            <img
              src={viewing.media.large}
              width={viewing.media.width}
              height={viewing.media.height}
              alt={`Foto dari ${viewing.guestName}`}
              className="mx-auto h-auto max-h-[60vh] w-auto max-w-full rounded-lg border object-contain"
            />
            <DialogActions>
              <Button
                variant="outline"
                className="text-destructive"
                onClick={() => {
                  setDeleting(viewing);
                  setViewing(null);
                }}
              >
                <Trash2 aria-hidden />
                Hapus
              </Button>
              <Button asChild>
                <a href={viewing.media.large} download={`foto-tamu-${viewing.id}.jpg`}>
                  <Download aria-hidden />
                  Unduh
                </a>
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      <DeleteDialog photo={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function DeleteDialog({ photo, onClose }: { photo: GuestUpload | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.guestUploads.remove(id),
    meta: { toast: "Foto dihapus" },
    onSuccess: async () => {
      await refresh("guest-uploads");
      onClose();
    },
  });
  return (
    <Dialog open={photo !== null} onClose={onClose} title="Hapus foto ini?">
      {photo && (
        <>
          <p>Foto dari {photo.guestName} dihapus permanen.</p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(photo.id)}
            >
              Hapus foto
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
