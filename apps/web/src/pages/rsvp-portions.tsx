import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  estimatePortions,
  type PortionConfig,
  portionConfigSchema,
  type RsvpRow,
} from "@wedding/shared";
import { SquarePen } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FormFooter } from "@/components/kit/invitation-kit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { adminApi } from "../lib/admin-api.js";

const number = new Intl.NumberFormat("id-ID");

/** Perkiraan porsi untuk katering: dihitung dari jawaban RSVP dan tiga anggapan yang bisa diubah. */
export function PortionsCard({ rows, config }: { rows: RsvpRow[]; config: PortionConfig }) {
  const [editing, setEditing] = useState(false);
  const result = estimatePortions(rows, config);
  const parts = [
    ["Menjawab hadir", result.comingPeople],
    [`Belum menjawab atau belum pasti (${config.unansweredPercent}%)`, result.undecidedPeople],
    ["Panitia dan keluarga", result.extraPeople],
  ] as const;

  return (
    <Card className="gap-3 py-6">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-medium">Perkiraan porsi</CardTitle>
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
          <SquarePen aria-hidden />
          Ubah
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10">
        <p className="shrink-0 text-2xl font-bold tabular-nums">
          {number.format(result.total)}{" "}
          <span className="text-sm font-normal text-muted-foreground">porsi</span>
        </p>
        <dl className="grid flex-1 gap-1.5 text-sm md:max-w-md">
          {parts.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium tabular-nums">{number.format(value)}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
      {result.undecidedGroups > 0 && (
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {result.undecidedGroups} rombongan belum menjawab; jumlah orangnya belum diketahui.
          </p>
        </CardContent>
      )}
      <Dialog open={editing} onClose={() => setEditing(false)} title="Ubah perkiraan porsi">
        {editing && <PortionsForm config={config} onDone={() => setEditing(false)} />}
      </Dialog>
    </Card>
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
