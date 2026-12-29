import { useMutation, useQuery } from "@tanstack/react-query";
import type { Faq } from "@wedding/shared";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { FormFooter } from "@/components/kit/invitation-kit";
import { ItemList } from "@/components/kit/item-list";
import { Panel } from "@/components/kit/panel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../../lib/admin-api.js";
import { faqsQuery, useRefresh } from "../../lib/queries.js";

type Editing = { kind: "new"; question?: string } | { kind: "edit"; item: Faq };

/** Contoh pertanyaan di keadaan kosong; mengetuknya membuka formulir dengan pertanyaan terisi. */
const EXAMPLE_QUESTIONS = [
  "Apa dress code acaranya?",
  "Di mana tempat parkir?",
  "Bolehkah membawa anak?",
  "Jam berapa sebaiknya datang?",
];

export function FaqList() {
  const refresh = useRefresh();
  const faqs = useQuery(faqsQuery);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Faq | null>(null);

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.invitation.reorderFaqs(ids),
    meta: { toast: "Urutan disimpan" },
    onSuccess: () => refresh("invitation"),
  });

  const items = faqs.data ?? [];

  return (
    <>
      {faqs.isError && <Alert tone="error">{faqs.error.message}</Alert>}
      {reorder.error && <Alert tone="error">{reorder.error.message}</Alert>}
      <Panel
        title={items.length > 0 ? `${items.length} pertanyaan` : "Belum ada pertanyaan"}
        action={
          <Button
            variant="outline"
            aria-label="Tambah pertanyaan"
            onClick={() => setEditing({ kind: "new" })}
          >
            Tambah
          </Button>
        }
      >
        {faqs.data && items.length === 0 && (
          <FlatList>
            {EXAMPLE_QUESTIONS.map((question) => (
              <FlatRow
                key={question}
                title={question}
                end="Jawab"
                chevron
                onClick={() => setEditing({ kind: "new", question })}
              />
            ))}
          </FlatList>
        )}
        {items.length > 0 && (
          <ItemList
            items={items}
            title={(item) => item.question}
            note={(item) => item.answer}
            onEdit={(item) => setEditing({ kind: "edit", item })}
            onDelete={setDeleting}
            onReorder={(ids) => reorder.mutate(ids)}
            busy={reorder.isPending}
          />
        )}
      </Panel>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        wide
        title={editing?.kind === "edit" ? "Ubah pertanyaan" : "Tambah pertanyaan"}
      >
        {editing && (
          <FaqForm
            item={editing.kind === "edit" ? editing.item : null}
            initialQuestion={editing.kind === "new" ? editing.question : undefined}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
      <DeleteDialog item={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function FaqForm({
  item,
  initialQuestion,
  onDone,
}: {
  item: Faq | null;
  initialQuestion?: string;
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const [question, setQuestion] = useState(item?.question ?? initialQuestion ?? "");
  const [answer, setAnswer] = useState(item?.answer ?? "");

  const save = useMutation({
    mutationFn: () => {
      const input = { question, answer };
      return item
        ? adminApi.invitation.updateFaq(item.id, input)
        : adminApi.invitation.createFaq(input);
    },
    meta: { toast: item ? "Pertanyaan diperbarui" : "Pertanyaan ditambahkan" },
    onSuccess: async () => {
      await refresh("invitation");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Pertanyaan" required>
        {(id) => (
          <Input
            id={id}
            required
            maxLength={200}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        )}
      </Field>
      <Field label="Jawaban" required>
        {(id) => (
          <Textarea
            id={id}
            required
            className="min-h-28"
            maxLength={1000}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter
        onCancel={onDone}
        pending={save.isPending}
        disabled={!question.trim() || !answer.trim()}
      />
    </form>
  );
}

function DeleteDialog({ item, onClose }: { item: Faq | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.invitation.removeFaq(id),
    meta: { toast: "Pertanyaan dihapus" },
    onSuccess: async () => {
      await refresh("invitation");
      onClose();
    },
  });

  return (
    <Dialog open={item !== null} onClose={onClose} title="Hapus pertanyaan ini?">
      {item && (
        <>
          <p className="font-semibold">{item.question}</p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(item.id)}
              disabled={remove.isPending}
            >
              Hapus pertanyaan
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
