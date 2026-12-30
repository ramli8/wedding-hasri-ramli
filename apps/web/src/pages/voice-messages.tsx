import { useMutation, useQuery } from "@tanstack/react-query";
import type { VoiceMessage } from "@wedding/shared";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Panel, SHEET } from "@/components/kit/panel";
import { HeaderTools } from "@/components/page-header";
import { cn } from "@/lib/utils";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatShortDateTime } from "../lib/datetime.js";
import { useRefresh, voiceQuery } from "../lib/queries.js";

const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Pesan suara tamu dari halaman undangan: diputar di sini, disembunyikan, diunduh sebagai ZIP. */
export function VoiceMessages() {
  const list = useQuery(voiceQuery);
  const [deleting, setDeleting] = useState<VoiceMessage | null>(null);
  const items = list.data?.items ?? [];

  return (
    <>
      {items.some((item) => !item.hidden) && (
        <HeaderTools>
          <Button variant="outline" size="lg" asChild>
            <a href={downloads.voiceZip}>Unduh ZIP</a>
          </Button>
        </HeaderTools>
      )}

      {list.isError && <Alert tone="error">{list.error.message}</Alert>}

      {list.data && items.length === 0 && (
        <Panel>
          <p className="px-3 py-8 text-center text-muted-foreground">Belum ada pesan suara</p>
        </Panel>
      )}
      <ul className="grid gap-3 md:gap-6">
        {items.map((item) => (
          <VoiceRow key={item.id} item={item} onDelete={() => setDeleting(item)} />
        ))}
      </ul>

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
    <li
      className={cn(
        SHEET,
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 max-md:p-5! md:px-3!",
      )}
    >
      <div className="min-w-0">
        <p className="text-base font-semibold break-words">{item.guestName}</p>
        <p className="text-[0.9375rem] text-muted-foreground">
          {[
            item.groupName,
            formatShortDateTime(item.createdAt),
            duration(item.durationMs),
            item.hidden && "disembunyikan",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div>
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
        className="col-span-full w-full max-w-xl"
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
