import { useMutation, useQuery } from "@tanstack/react-query";
import { type AdminGuestbookEntry, GUESTBOOK_MAX_MESSAGE } from "@wedding/shared";
import { Eye, EyeOff, Reply, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { FlatList } from "@/components/kit/flat-list";
import { Pagination } from "@/components/kit/pagination";
import { ListBar, Panel } from "@/components/kit/panel";
import { SearchInput } from "@/components/kit/search-input";
import { Select } from "@/components/kit/select";
import { TabBar } from "@/components/kit/tab-bar";
import { useUnsaved } from "@/components/kit/unsaved";
import { PageHeader } from "@/components/page-header";
import { Textarea } from "@/components/ui/textarea";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";
import { adminApi } from "../lib/admin-api.js";
import { formatDateTime } from "../lib/datetime.js";
import { guestbookQuery, guestUploadsQuery, useRefresh, voiceQuery } from "../lib/queries.js";
import { GuestUploads } from "./guest-uploads.js";
import { VoiceMessages } from "./voice-messages.js";

type Visibility = "" | "shown" | "hidden";

const PAGE_SIZE = 20;

type Kind = "tulisan" | "suara" | "foto";

/** Menu Ucapan: tulisan dari buku tamu undangan, pesan suara, dan foto dari tamu. */
export function GuestbookPage() {
  const [kind, setKind] = useState<Kind>("tulisan");
  const written = useQuery(guestbookQuery({ page: 1 })).data?.total;
  const voices = useQuery(voiceQuery).data?.items.length;
  const photos = useQuery(guestUploadsQuery(1)).data?.total;
  const tabs = (
    <TabBar
      label="Ucapan"
      value={kind}
      onChange={setKind}
      items={[
        { value: "tulisan", label: "Tulisan", count: written },
        { value: "suara", label: "Pesan suara", count: voices },
        { value: "foto", label: "Foto", count: photos },
      ]}
    />
  );
  return (
    <>
      <PageHeader
        title="Ucapan"
        actions={
          <Button variant="outline" size="lg" asChild>
            <a href="/admin/lihat-undangan" target="_blank" rel="noopener">
              Balas di undangan
            </a>
          </Button>
        }
      />
      {kind === "tulisan" ? (
        <WrittenGuestbook tabs={tabs} />
      ) : kind === "suara" ? (
        <VoiceMessages tabs={tabs} />
      ) : (
        <GuestUploads tabs={tabs} />
      )}
    </>
  );
}

function WrittenGuestbook({ tabs }: { tabs: ReactNode }) {
  const [visibility, setVisibility] = useState<Visibility>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<AdminGuestbookEntry | null>(null);

  const list = useQuery(
    guestbookQuery({
      page,
      q: useDebounced(search.trim(), 300),
      hidden: visibility === "" ? undefined : visibility === "hidden",
    }),
  );
  const pageCount = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <ListBar
        tabs={tabs}
        tools={
          <div className="flex gap-2">
            <SearchInput
              placeholder="Cari nama atau isi ucapan"
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              className="@4xl/content:w-75 @4xl/content:flex-none"
            />
            <Select
              aria-label="Yang ditampilkan"
              value={visibility}
              onChange={(event) => {
                setVisibility(event.target.value as Visibility);
                setPage(1);
              }}
              className="h-11 w-auto shrink-0 bg-card max-md:max-w-[40%]"
            >
              <option value="">Semua</option>
              <option value="shown">Tampil</option>
              <option value="hidden">Disembunyikan</option>
            </Select>
          </div>
        }
      />

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      <Panel>
        {list.data?.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted-foreground">
            {search || visibility ? "Tidak ada ucapan yang cocok." : "Belum ada ucapan."}
          </p>
        ) : (
          <FlatList>
            {list.data?.items.map((entry) => (
              <Entry key={entry.id} entry={entry} onDelete={() => setDeleting(entry)} />
            ))}
          </FlatList>
        )}
      </Panel>

      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onPage={setPage} />}

      <DeleteDialog entry={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

/** Satu ucapan: pengirim di kiri, isinya di tengah, Balas di kanan; di HP isinya di bawah. */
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

  return (
    <li className="row-line grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 px-4 py-3 md:grid-cols-[13rem_minmax(0,1fr)_auto] md:px-5">
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold break-words md:text-base">{entry.name}</p>
        <p className="text-[0.8125rem] text-muted-foreground md:text-sm">
          {formatDateTime(entry.createdAt)}
        </p>
        {(entry.parentName || entry.isHidden) && (
          <p className="text-[0.8125rem] text-muted-foreground md:text-sm">
            {[
              entry.parentName && `Membalas ${entry.parentName}`,
              entry.isHidden && (entry.parentName ? "disembunyikan" : "Disembunyikan"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
      {!replying && (
        <div className="-me-2 flex items-center gap-1 self-start md:col-start-3 md:row-start-1">
          {!entry.reply && !entry.parentId && (
            <Button variant="outline" onClick={() => setReplying(true)}>
              Balas
            </Button>
          )}
          <DataTableRowActions
            actions={[
              {
                label: entry.reply ? "Ubah balasan" : "Balas",
                icon: <Reply />,
                onSelect: () => setReplying(true),
              },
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
      <div className="col-span-full grid gap-2 text-[0.9375rem] md:col-span-1 md:col-start-2 md:row-start-1 md:py-0.5">
        <p
          className={cn(
            "max-w-prose break-words whitespace-pre-wrap",
            entry.isHidden && "text-muted-foreground",
          )}
        >
          {entry.message}
        </p>
        {entry.reply && !replying && (
          <p className="max-w-prose break-words whitespace-pre-wrap text-muted-foreground">
            Dibalas: {entry.reply}
          </p>
        )}
        {replying && (
          <form onSubmit={onSubmit} className="flex flex-col gap-2">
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
                Simpan balasan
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
        )}
        {toggleHidden.error && <Alert tone="error">{toggleHidden.error.message}</Alert>}
      </div>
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
