import { useMutation } from "@tanstack/react-query";
import { type Guest, MAX_PAX, type RsvpStatus } from "@wedding/shared";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Segmented } from "@/components/kit/segmented";
import { Stepper } from "@/components/kit/stepper";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { adminApi } from "../../lib/admin-api.js";
import { useRefresh } from "../../lib/queries.js";
import { ANSWER_OPTIONS, answerText, invitationTo, NO_ANSWER } from "../../lib/rsvp.js";

export type RsvpEvent = { id: string; name: string; startsAt: string | null };

/** Jeda setelah ketukan terakhir pada jumlah orang sebelum disimpan. */
const PAX_SAVE_MS = 700;

/**
 * Kehadiran seorang tamu, langsung tersimpan saat dipilih. Jumlah orang hanya ditanyakan untuk
 * rombongan; tamu biasa selalu satu orang. Selama menyimpan, pilihan barunya sudah ditampilkan.
 */
function useAnswer(guest: Guest, event: RsvpEvent) {
  const refresh = useRefresh();
  const answer = invitationTo(guest, event.id)?.rsvp ?? null;
  const save = useMutation({
    mutationFn: async ({ status, pax }: { status: RsvpStatus | null; pax?: number }) =>
      status === null
        ? adminApi.rsvps.clear(guest.id, event.id)
        : adminApi.rsvps.record({ guestId: guest.id, eventId: event.id, status, pax }),
    meta: { toast: `Kehadiran ${guest.displayName} disimpan` },
    onSuccess: () => refresh("guests", "rsvp", "home"),
  });
  const pending = save.isPending ? save.variables : undefined;
  const status = pending ? pending.status : (answer?.status ?? null);
  const savedPax = pending?.pax ?? answer?.pax ?? 1;

  const [draftPax, setDraftPax] = useState<number | null>(null);
  const flush = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (draftPax === null) return;
    const run = () => {
      flush.current = null;
      setDraftPax(null);
      if (draftPax !== savedPax) save.mutate({ status: "hadir", pax: draftPax });
    };
    flush.current = run;
    const timer = setTimeout(run, PAX_SAVE_MS);
    return () => clearTimeout(timer);
  }, [draftPax, savedPax, save.mutate]);
  // Dialog ditutup sebelum jedanya habis: tetap disimpan.
  useEffect(() => () => flush.current?.(), []);

  return {
    status,
    error: save.error,
    choose: (next: RsvpStatus | null) => {
      if (next === status) return;
      flush.current = null;
      setDraftPax(null);
      save.mutate({
        status: next,
        pax: guest.isRombongan && next === "hadir" ? (answer?.pax ?? 1) : undefined,
      });
    },
    askPax: guest.isRombongan && status === "hadir",
    pax: draftPax ?? savedPax,
    setPax: setDraftPax,
  };
}

/** Pilihan kehadiran di rincian tamu: tiga tombol besar dan jumlah orang. */
export function AnswerFields({ guest, event }: { guest: Guest; event: RsvpEvent }) {
  const answer = useAnswer(guest, event);
  return (
    <div className="grid gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">Kehadiran di {event.name}</span>
        {answer.status && (
          <button
            type="button"
            onClick={() => answer.choose(null)}
            className="relative text-sm text-muted-foreground underline-offset-4 after:absolute after:-inset-3 hover:underline"
          >
            Kosongkan
          </button>
        )}
      </div>
      <Segmented
        label={`Kehadiran di ${event.name}`}
        options={ANSWER_OPTIONS}
        value={answer.status}
        onChange={answer.choose}
      />
      {answer.askPax && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm">Jumlah orang</span>
          <Stepper label="Jumlah orang" value={answer.pax} max={MAX_PAX} onChange={answer.setPax} />
        </div>
      )}
      {answer.error && <p className="text-sm text-destructive">{answer.error.message}</p>}
    </div>
  );
}

/** Kehadiran di sel tabel laptop: diketuk untuk menggantinya di tempat. */
export function AnswerMenu({ guest, event }: { guest: Guest; event: RsvpEvent }) {
  const answer = useAnswer(guest, event);
  const [open, setOpen] = useState(false);
  const saved = invitationTo(guest, event.id)?.rsvp ?? null;
  const shown = answer.status
    ? { status: answer.status, pax: answer.pax, submittedAt: saved?.submittedAt ?? "" }
    : null;
  const options = [...ANSWER_OPTIONS, { value: null, label: NO_ANSWER }];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "-ms-2 flex h-9 items-center gap-1.5 rounded-md px-2 text-start whitespace-nowrap hover:bg-accent",
          shown ? "font-medium" : "text-muted-foreground",
        )}
      >
        {answerText(guest, shown)}
        <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-1.5">
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option.value === answer.status}
            onClick={() => {
              answer.choose(option.value);
              // Rombongan yang hadir masih perlu mengisi jumlah orangnya.
              if (!(guest.isRombongan && option.value === "hadir")) setOpen(false);
            }}
            className={cn(
              "flex h-10 w-full items-center justify-between rounded-md px-3 text-sm hover:bg-accent",
              option.value === answer.status && "bg-accent font-medium",
            )}
          >
            {option.label}
            {option.value === answer.status && <Check aria-hidden className="size-4" />}
          </button>
        ))}
        {answer.askPax && (
          <div className="mt-1.5 flex items-center justify-between border-t ps-3 pt-1.5 text-sm">
            Jumlah orang
            <Stepper
              label="Jumlah orang"
              value={answer.pax}
              max={MAX_PAX}
              onChange={answer.setPax}
            />
          </div>
        )}
        {answer.error && (
          <p className="px-3 py-2 text-sm text-destructive">{answer.error.message}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
