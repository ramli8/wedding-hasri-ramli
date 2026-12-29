import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  estimatePortions,
  type PortionConfig,
  portionConfigSchema,
  type RsvpListResponse,
  type RsvpRow,
} from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { Input } from "@/components/ui/input";
import { adminApi } from "../lib/admin-api.js";

const number = new Intl.NumberFormat("id-ID");

/** Perkiraan porsi untuk katering: dihitung dari jawaban RSVP dan tiga anggapan yang bisa diubah. */
export function PortionsDialog({
  open,
  onClose,
  data,
  error,
}: {
  open: boolean;
  onClose: () => void;
  data: RsvpListResponse | undefined;
  error: Error | null;
}) {
  const [editing, setEditing] = useState(false);
  const close = () => {
    setEditing(false);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={editing ? "Ubah perkiraan porsi" : "Perkiraan porsi"}
    >
      {error ? (
        <Alert tone="error">{error.message}</Alert>
      ) : !data ? (
        <p className="text-muted-foreground">Memuat…</p>
      ) : editing ? (
        <PortionsForm config={data.portions} onDone={() => setEditing(false)} />
      ) : (
        <Portions rows={data.items} config={data.portions} onEdit={() => setEditing(true)} />
      )}
    </Dialog>
  );
}

function Portions({
  rows,
  config,
  onEdit,
}: {
  rows: RsvpRow[];
  config: PortionConfig;
  onEdit: () => void;
}) {
  const result = estimatePortions(rows, config);
  const parts = [
    ["Menjawab hadir", result.comingPeople],
    [`Belum jawab atau ragu (${config.unansweredPercent}%)`, result.undecidedPeople],
    ["Panitia dan keluarga", result.extraPeople],
  ] as const;
  return (
    <>
      <dl className="divide-y">
        {parts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{number.format(value)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="font-medium">Jumlah porsi</dt>
          <dd className="text-xl font-bold tabular-nums">{number.format(result.total)}</dd>
        </div>
      </dl>
      {result.undecidedGroups > 0 && (
        <p className="text-sm text-muted-foreground">
          {result.undecidedGroups} rombongan belum menjawab; jumlah orangnya belum diketahui.
        </p>
      )}
      <DialogActions>
        <Button variant="outline" onClick={onEdit}>
          Ubah perkiraan
        </Button>
      </DialogActions>
    </>
  );
}

/** "1,8" atau "1.8"; kosong = NaN supaya ditolak, bukan dianggap nol. */
const parse = (text: string) => (text.trim() ? Number(text.trim().replace(",", ".")) : Number.NaN);

function PortionsForm({ config, onDone }: { config: PortionConfig; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [people, setPeople] = useState(String(config.peoplePerGuest).replace(".", ","));
  const [percent, setPercent] = useState(String(config.unansweredPercent));
  const [extra, setExtra] = useState(String(config.extraPeople));
  const [submitted, setSubmitted] = useState(false);

  const input = portionConfigSchema.safeParse({
    peoplePerGuest: parse(people),
    unansweredPercent: parse(percent),
    extraPeople: parse(extra),
  });
  const errorOf = (key: keyof PortionConfig) =>
    submitted ? input.error?.issues.find((issue) => issue.path[0] === key)?.message : undefined;

  const save = useMutation({
    mutationFn: (next: PortionConfig) => adminApi.rsvps.savePortions(next),
    meta: { toast: "Perkiraan porsi diperbarui" },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["rsvp"] });
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (input.success) save.mutate(input.data);
  }

  const fields = [
    ["peoplePerGuest", "Orang per tamu", people, setPeople, "decimal"],
    ["unansweredPercent", "Belum menjawab yang datang (%)", percent, setPercent, "numeric"],
    ["extraPeople", "Panitia dan keluarga (orang)", extra, setExtra, "numeric"],
  ] as const;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {fields.map(([key, label, value, setValue, mode]) => (
        <Field key={key} label={label} error={errorOf(key)}>
          {(id) => (
            <Input
              id={id}
              inputMode={mode}
              autoComplete="off"
              maxLength={6}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-11 text-base md:h-9 md:text-sm"
            />
          )}
        </Field>
      ))}
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}
