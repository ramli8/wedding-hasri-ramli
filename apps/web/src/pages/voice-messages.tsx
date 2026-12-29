import { useMutation, useQuery } from "@tanstack/react-query";
import type { VoiceMessage } from "@wedding/shared";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { FlatList } from "@/components/kit/flat-list";
import { ListBar, Panel } from "@/components/kit/panel";
import { Select } from "@/components/kit/select";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatDateTime } from "../lib/datetime.js";
import { useRefresh, voiceQuery } from "../lib/queries.js";

type Visibility = "" | "shown" | "hidden";

const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Pesan suara tamu dari halaman undangan: diputar di sini, disembunyikan, diunduh sebagai ZIP. */
export function VoiceMessages({ tabs }: { tabs: ReactNode }) {
  const list = useQuery(voiceQuery);
  const [visibility, setVisibility] = useState<Visibility>("");
  const [deleting, setDeleting] = useState<VoiceMessage | null>(null);
  const all = list.data?.items ?? [];
  const items = all.filter((item) =>
    visibility === "" ? true : visibility === "hidden" ? item.hidden : !item.hidden,
  );

  return (
    <>
      <ListBar
        tabs={tabs}
        tools={
          all.length > 0 && (
            <div className="flex items-center gap-2">
              <Select
                aria-label="Yang ditampilkan"
                value={visibility}
                onChange={(event) => setVisibility(event.target.value as Visibility)}
                className="h-11 w-auto bg-card"
              >
                <option value="">Semua</option>
                <option value="shown">Tampil</option>
                <option value="hidden">Disembunyikan</option>
              </Select>
              {all.some((item) => !item.hidden) && (
                <Button variant="outline" size="lg" asChild>
                  <a href={downloads.voiceZip}>Unduh ZIP</a>
                </Button>
              )}
            </div>
          )
        }
      />

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      <Panel>
        {list.data && items.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted-foreground">Belum ada pesan suara.</p>
        ) : (
          <FlatList>
            {items.map((item) => (
              <VoiceRow key={item.id} item={item} onDelete={() => setDeleting(item)} />
            ))}
          </FlatList>
        )}
      </Panel>

      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function VoiceRow({ item, onDelete }: { item: VoiceMessage; onDelete: () => void }) {
  const refresh = useRefresh();
  const toggleHidden = useMutation({
    mutationFn: () => adminApi.voice.hide(item.id, !item.hidden),
    meta: { toast: item.hidden ? "Pesan suara ditampilkan" : "Pesan suara disembunyikan" },
    onSuccess: () => refresh("voice"),
  });
  return (
    <li className="row-line grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[16rem_minmax(0,1fr)_auto] md:px-5">
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold break-words md:text-base">{item.guestName}</p>
        <p className="text-[0.8125rem] text-muted-foreground md:text-sm">
          {[
            item.groupName,
            formatDateTime(item.createdAt),
            duration(item.durationMs),
            item.hidden && "disembunyikan",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="-me-2 md:col-start-3 md:row-start-1">
        <DataTableRowActions
          actions={[
            {
              label: item.hidden ? "Tampilkan" : "Sembunyikan",
              icon: item.hidden ? <Eye /> : <EyeOff />,
              onSelect: () => toggleHidden.mutate(),
            },
            "separator",
            { label: "Hapus", icon: <Trash2 />, destructive: true, onSelect: onDelete },
          ]}
        />
      </div>
      {/* biome-ignore lint/a11y/useMediaCaption: rekaman suara tamu, tanpa teks */}
      <audio
        controls
        preload="none"
        src={downloads.voiceAudio(item.id)}
        className="w-full max-w-xl max-md:col-span-full md:col-start-2 md:row-start-1"
      />
      {toggleHidden.error && <Alert tone="error">{toggleHidden.error.message}</Alert>}
    </li>
  );
}

function DeleteDialog({ item, onClose }: { item: VoiceMessage | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.voice.remove(id),
    meta: { toast: "Pesan suara dihapus" },
    onSuccess: async () => {
      await refresh("voice");
      onClose();
    },
  });
  return (
    <Dialog open={item !== null} onClose={onClose} title="Hapus pesan suara?">
      {item && (
        <>
          <p>Pesan suara dari {item.guestName} dihapus permanen.</p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(item.id)}
            >
              Hapus
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
