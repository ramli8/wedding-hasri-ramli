import { useMutation, useQuery } from "@tanstack/react-query";
import {
  mainEvent,
  type PanitiaTask,
  type SuggestedTask,
  suggestedTasks,
  TASK_SECTIONS,
} from "@wedding/shared";
import { useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Checkbox } from "@/components/kit/checkbox";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { adminApi } from "../lib/admin-api.js";
import { formatDue } from "../lib/format.js";
import { eventsQuery, useRefresh } from "../lib/queries.js";

/** Tugas siap pakai yang belum ada di daftar (dibandingkan dari judulnya). */
export function useSuggestedTasks(tasks: PanitiaTask[]): SuggestedTask[] {
  const events = useQuery(eventsQuery);
  if (!events.data) return [];
  const taken = new Set(tasks.map((task) => task.title.trim().toLowerCase()));
  return suggestedTasks({
    akadAt: events.data.find((e) => /akad/i.test(e.name))?.startsAt ?? null,
    mainAt: mainEvent(events.data)?.startsAt ?? null,
  }).filter((task) => !taken.has(task.title.toLowerCase()));
}

/** Pilih tugas siap pakai (semua tercentang), lalu tambahkan sekaligus. */
export function SuggestionsDialog({
  open,
  onClose,
  suggestions,
}: {
  open: boolean;
  onClose: () => void;
  suggestions: SuggestedTask[];
}) {
  return (
    <Dialog open={open} onClose={onClose} wide title="Daftar tugas siap pakai">
      {open && <Suggestions suggestions={suggestions} onDone={onClose} />}
    </Dialog>
  );
}

function Suggestions({
  suggestions,
  onDone,
}: {
  suggestions: SuggestedTask[];
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const chosen = suggestions.filter((task) => !skipped.has(task.title));

  const save = useMutation({
    mutationFn: () =>
      adminApi.panitia.createTasks({
        tasks: chosen.map(({ title, note, dueOn }) => ({ title, note, dueOn })),
      }),
    meta: { toast: `${chosen.length} tugas ditambahkan` },
    onSuccess: async () => {
      // Ditutup dulu: setelah segar, tugas yang baru ditambahkan hilang dari daftar ini.
      onDone();
      await refresh("panitia");
    },
  });

  const toggle = (titles: string[], checked: boolean) =>
    setSkipped((current) => {
      const next = new Set(current);
      for (const title of titles) {
        if (checked) next.delete(title);
        else next.add(title);
      }
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      {/* Di laptop hanya daftarnya yang digulir, supaya tombol Tambah selalu terlihat. */}
      <div className="flex flex-col gap-5 md:-m-1 md:max-h-[60dvh] md:overflow-y-auto md:p-1 md:pe-3">
        {TASK_SECTIONS.map((section) => {
          const tasks = suggestions.filter((task) => task.section === section);
          if (tasks.length === 0) return null;
          const all = tasks.every((task) => !skipped.has(task.title));
          return (
            <fieldset key={section} aria-label={section} className="grid gap-1">
              <div className="flex items-center justify-between gap-4 border-b pb-1">
                <h3 className="text-sm font-semibold">{section}</h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    toggle(
                      tasks.map((task) => task.title),
                      !all,
                    )
                  }
                >
                  {all ? "Kosongkan" : "Pilih semua"}
                </Button>
              </div>
              {tasks.map((task) => (
                <Checkbox
                  key={task.title}
                  checked={!skipped.has(task.title)}
                  onChange={(e) => toggle([task.title], e.target.checked)}
                  className="w-full items-start gap-3 py-2 font-normal"
                >
                  <span className="grid min-w-0 flex-1 gap-1 leading-snug">
                    <span className="font-medium">{task.title}</span>
                    {task.note && <span className="text-muted-foreground">{task.note}</span>}
                  </span>
                  {task.dueOn && (
                    <span className="shrink-0 leading-snug text-muted-foreground tabular-nums">
                      {formatDue(task.dueOn)}
                    </span>
                  )}
                </Checkbox>
              ))}
            </fieldset>
          );
        })}
      </div>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <DialogActions>
        <Button variant="outline" onClick={onDone}>
          Batal
        </Button>
        <Button onClick={() => save.mutate()} disabled={save.isPending || chosen.length === 0}>
          {save.isPending ? "Menyimpan…" : `Tambah ${chosen.length} tugas`}
        </Button>
      </DialogActions>
    </div>
  );
}
