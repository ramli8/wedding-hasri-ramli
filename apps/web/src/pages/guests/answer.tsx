import { useMutation } from "@tanstack/react-query";
import { type Guest, MAX_PAX, type RsvpStatus } from "@wedding/shared";
import { useEffect, useRef, useState } from "react";
import { Segmented } from "@/components/kit/segmented";
import { Stepper } from "@/components/kit/stepper";
import { adminApi } from "../../lib/admin-api.js";
import { useRefresh } from "../../lib/queries.js";
import { ANSWER_OPTIONS, invitationTo } from "../../lib/rsvp.js";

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
      <Segmented
        label={`Kehadiran di ${event.name}`}
        options={ANSWER_OPTIONS}
        value={answer.status}
        onChange={answer.choose}
      />
      {answer.askPax && (
        <div className="flex items-center justify-between gap-3 text-[0.9375rem]">
          <span className="text-muted-foreground">Jumlah orang</span>
          <Stepper label="Jumlah orang" value={answer.pax} max={MAX_PAX} onChange={answer.setPax} />
        </div>
      )}
      {answer.status && (
        <button
          type="button"
          onClick={() => answer.choose(null)}
          className="relative justify-self-center text-sm text-muted-foreground underline-offset-4 after:absolute after:-inset-3 hover:underline"
        >
          Kosongkan jawaban
        </button>
      )}
      {answer.error && <p className="text-sm text-destructive">{answer.error.message}</p>}
    </div>
  );
}
