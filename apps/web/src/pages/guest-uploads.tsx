import { useMutation, useQuery } from "@tanstack/react-query";
import type { GuestUpload } from "@wedding/shared";
import { Download, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Pagination } from "@/components/kit/pagination";
import { Panel } from "@/components/kit/panel";
import { HeaderTools } from "@/components/page-header";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatShortDateTime } from "../lib/datetime.js";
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
      {zipParts > 0 && (
        <HeaderTools>
          {Array.from({ length: zipParts }, (_, i) => i + 1).map((part) => (
            <Button key={part} variant="outline" size="lg" asChild>
              <a href={downloads.guestUploadsZip(part)}>
                {zipParts > 1 ? `ZIP ${part}` : "Unduh ZIP"}
              </a>
            </Button>
          ))}
        </HeaderTools>
      )}

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      <Panel padded>
        {list.data && total === 0 ? (
          <p className="py-4 text-center text-muted-foreground">Belum ada foto</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {list.data?.items.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  onClick={() => setViewing(photo)}
                  className="group grid w-full gap-2 rounded-2xl text-start focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="block overflow-hidden rounded-2xl bg-muted">
                    <img
                      src={photo.media.thumb}
                      alt={`Foto dari ${photo.guestName}`}
                      loading="lazy"
                      className="aspect-square w-full object-cover"
                    />
                  </span>
                  <span className="grid gap-0.5 px-0.5">
                    <span className="truncate text-[0.9375rem] font-semibold">
                      {photo.guestName}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">
                      {[photo.groupName, formatShortDateTime(photo.createdAt)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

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
              className="mx-auto h-auto max-h-[60vh] w-auto max-w-full rounded-2xl object-contain"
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
