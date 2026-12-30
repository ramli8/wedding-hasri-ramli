import { useMutation, useQuery } from "@tanstack/react-query";
import { type AdminGuestbookEntry, GUESTBOOK_MAX_MESSAGE } from "@wedding/shared";
import { ExternalLink, Eye, EyeOff, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Pagination } from "@/components/kit/pagination";
import { Panel, SHEET } from "@/components/kit/panel";
import { TabBar } from "@/components/kit/tab-bar";
import { useUnsaved } from "@/components/kit/unsaved";
import { MoreMenu } from "@/components/more-menu";
import { HeaderSearch, PageHeader } from "@/components/page-header";
import { Textarea } from "@/components/ui/textarea";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";
import { adminApi } from "../lib/admin-api.js";
import { formatShortDateTime } from "../lib/datetime.js";
import { guestbookQuery, guestUploadsQuery, useRefresh, voiceQuery } from "../lib/queries.js";
import { GuestUploads } from "./guest-uploads.js";
import { VoiceMessages } from "./voice-messages.js";

const PAGE_SIZE = 20;

type Kind = "tulisan" | "tersembunyi" | "suara" | "foto";

/** Menu Ucapan: tulisan dari buku tamu undangan, pesan suara, dan foto dari tamu. */
export function GuestbookPage() {
  const [kind, setKind] = useState<Kind>("tulisan");
  const written = useQuery(guestbookQuery({ page: 1 })).data?.total;
  const hidden = useQuery(guestbookQuery({ page: 1, hidden: true })).data?.total ?? 0;
  const voices = useQuery(voiceQuery).data?.items.length;
  const photos = useQuery(guestUploadsQuery(1)).data?.total;
  return (
    <>
      <PageHeader
        title="Ucapan"
        actions={
          <MoreMenu
            items={[
              {
                label: "Balas di undangan",
                icon: <ExternalLink />,
                href: "/admin/lihat-undangan",
                newTab: true,
              },
            ]}
          />
        }
      />
      <TabBar
        label="Ucapan"
        value={kind}
        onChange={setKind}
        items={[
          { value: "tulisan", label: "Ucapan", count: written },
          (hidden > 0 || kind === "tersembunyi") && {
            value: "tersembunyi",
            label: "Disembunyikan",
            count: hidden,
          },
          { value: "suara", label: "Pesan suara", count: voices },
          { value: "foto", label: "Foto", count: photos },
        ]}
      />
      {kind === "suara" ? (
        <VoiceMessages />
      ) : kind === "foto" ? (
        <GuestUploads />
      ) : (
        <WrittenGuestbook key={kind} onlyHidden={kind === "tersembunyi"} />
      )}
    </>
  );
}

function WrittenGuestbook({ onlyHidden }: { onlyHidden: boolean }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<AdminGuestbookEntry | null>(null);

  const list = useQuery(
    guestbookQuery({
      page,
      q: useDebounced(search.trim(), 300),
      hidden: onlyHidden || undefined,
    }),
  );
  const pageCount = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));
  // Ucapan terakhir di halaman terakhir dihapus: pindah ke halaman yang masih ada isinya.
  useEffect(() => {
    if (list.data && page > pageCount) setPage(pageCount);
  }, [list.data, page, pageCount]);

  return (
    <>
      <HeaderSearch
        placeholder="Cari nama atau isi ucapan"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      {list.data?.items.length === 0 && (
        <Panel>
          <p className="px-3 py-8 text-center text-muted-foreground">
            {search ? "Tidak ada ucapan yang cocok" : "Belum ada ucapan"}
          </p>
        </Panel>
      )}
      <ul className="grid gap-3 md:gap-6">
        {list.data?.items.map((entry) => (
          <Entry key={entry.id} entry={entry} onDelete={() => setDeleting(entry)} />
        ))}
      </ul>

      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onPage={setPage} />}

      <DeleteDialog entry={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

/** Satu ucapan: pengirim dan waktunya, isinya, lalu Balas. */
function Entry({ entry, onDelete }: { entry: AdminGuestbookEntry; onDelete: () => void }) {
  const refresh = useRefresh();
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(entry.reply ?? "");

  const saveReply = useMutation({
    mutationFn: () => adminApi.guestbook.reply(entry.id, reply),
    meta: { toast: "Balasan disimpan" },
    onSuccess: async () => {
      await refresh("guestbook");
      setReplying(false);
    },
  });
  useUnsaved(replying && reply.trim() !== (entry.reply ?? ""));
  const toggleHidden = useMutation({
    mutationFn: () => adminApi.guestbook.hide(entry.id, !entry.isHidden),
    meta: { toast: entry.isHidden ? "Ucapan ditampilkan" : "Ucapan disembunyikan" },
    onSuccess: () => refresh("guestbook"),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    saveReply.mutate();
  }

  const about = [
    entry.parentName && `Membalas ${entry.parentName}`,
    entry.isHidden && (entry.parentName ? "disembunyikan" : "Disembunyikan"),
  ].filter(Boolean);

  return (
    <li className={cn(SHEET, "grid gap-1.5 max-md:p-5! md:px-3!")}>
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 text-base font-semibold break-words">{entry.name}</p>
        <p className="shrink-0 text-[0.9375rem] text-muted-foreground">
          {formatShortDateTime(entry.createdAt)}
        </p>
      </div>
      {about.length > 0 && (
        <p className="text-[0.9375rem] text-muted-foreground">{about.join(", ")}</p>
      )}
      <p
        className={cn(
          "max-w-prose text-base leading-relaxed break-words whitespace-pre-wrap",
          entry.isHidden && "text-muted-foreground",
        )}
      >
        {entry.message}
      </p>
      {entry.reply && !replying && (
        <p className="mt-1 max-w-prose rounded-2xl bg-muted px-4 py-3 text-base leading-relaxed break-words whitespace-pre-wrap">
          {entry.reply}
        </p>
      )}
      {replying ? (
        <form onSubmit={onSubmit} className="mt-2 flex max-w-prose flex-col gap-2">
          <Textarea
            aria-label="Balasan"
            autoFocus
            maxLength={GUESTBOOK_MAX_MESSAGE}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
          />
          {saveReply.error && <Alert tone="error">{saveReply.error.message}</Alert>}
          <div className="flex gap-2">
            <Button type="submit" disabled={saveReply.isPending}>
              Simpan
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setReplying(false);
                setReply(entry.reply ?? "");
              }}
            >
              Batal
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-1 flex items-center justify-between gap-2">
          <Button
            variant="outline"
            onClick={() => {
              // Balasannya bisa saja baru ditulis dari halaman undangan.
              setReply(entry.reply ?? "");
              setReplying(true);
            }}
          >
            {entry.reply ? "Ubah balasan" : "Balas"}
          </Button>
          <DataTableRowActions
            actions={[
              {
                label: entry.isHidden ? "Tampilkan" : "Sembunyikan",
                icon: entry.isHidden ? <Eye /> : <EyeOff />,
                onSelect: () => toggleHidden.mutate(),
              },
              "separator",
              { label: "Hapus", icon: <Trash2 />, destructive: true, onSelect: onDelete },
            ]}
          />
        </div>
      )}
      {toggleHidden.error && <Alert tone="error">{toggleHidden.error.message}</Alert>}
    </li>
  );
}

function DeleteDialog({
  entry,
  onClose,
}: {
  entry: AdminGuestbookEntry | null;
  onClose: () => void;
}) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.guestbook.remove(id),
    meta: { toast: "Ucapan dihapus" },
    onSuccess: async () => {
      await refresh("guestbook");
      onClose();
    },
  });

  return (
    <Dialog open={entry !== null} onClose={onClose} title={`Hapus ucapan dari “${entry?.name}”?`}>
      {entry && (
        <>
          <p>
            Ucapan dan balasannya dihapus permanen. Kalau hanya tidak ingin ditampilkan, pakai
            Sembunyikan.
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
              Hapus ucapan
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
