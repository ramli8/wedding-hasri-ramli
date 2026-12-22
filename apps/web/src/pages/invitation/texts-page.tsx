import { useMutation, useQuery } from "@tanstack/react-query";
import {
  INVITATION_TEXT_DEFAULTS,
  INVITATION_TEXT_GROUPS,
  INVITATION_TEXT_LONG,
  type InvitationTextKey,
} from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../../lib/admin-api.js";
import { layoutQuery, useRefresh } from "../../lib/queries.js";

/**
 * Semua teks tetap halaman undangan (judul, label, ayat, penutup). Isian kosong memakai teks bawaan
 * yang tampil samar di dalamnya. Pada judul, *kata* dicetak miring.
 */
export function TextsPage() {
  const layout = useQuery(layoutQuery);
  if (layout.isError) return <Alert tone="error">{layout.error.message}</Alert>;
  if (!layout.data) return null;
  return <TextsForm saved={layout.data.texts} />;
}

function TextsForm({ saved }: { saved: Record<string, string> }) {
  const refresh = useRefresh();
  const [texts, setTexts] = useState<Record<string, string>>(saved);
  const save = useMutation({
    mutationFn: () => adminApi.invitation.saveTexts(texts),
    meta: { toast: "Teks disimpan" },
    onSuccess: () => refresh("invitation"),
  });
  const set = (key: InvitationTextKey, value: string) => setTexts((t) => ({ ...t, [key]: value }));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {INVITATION_TEXT_GROUPS.map((group) => (
          <Card key={group.title} className="gap-4">
            <CardHeader>
              <CardTitle>{group.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {group.fields.map(({ key, label }) => (
                <Field key={key} label={label}>
                  {(id) =>
                    INVITATION_TEXT_LONG.includes(key) ? (
                      <Textarea
                        id={id}
                        className="min-h-24"
                        maxLength={1000}
                        placeholder={INVITATION_TEXT_DEFAULTS[key]}
                        value={texts[key] ?? ""}
                        onChange={(e) => set(key, e.target.value)}
                      />
                    ) : (
                      <Input
                        id={id}
                        maxLength={1000}
                        placeholder={INVITATION_TEXT_DEFAULTS[key]}
                        value={texts[key] ?? ""}
                        onChange={(e) => set(key, e.target.value)}
                      />
                    )
                  }
                </Field>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <div className="sticky bottom-0 flex justify-end border-t bg-background py-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Menyimpan…" : "Simpan teks"}
        </Button>
      </div>
    </form>
  );
}
