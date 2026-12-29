import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { type PanitiaMember, type PanitiaTask, panitiaMessage, whatsappUrl } from "@wedding/shared";
import { Copy, KeyRound, ListPlus, SquarePen, Trash2, UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, useFresh } from "@/components/data-table/data-table";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { FormFooter } from "@/components/kit/invitation-kit";
import { Panel } from "@/components/kit/panel";
import { Select } from "@/components/kit/select";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { adminApi } from "../lib/admin-api.js";
import { formatDue, formatPhone } from "../lib/format.js";
import { coupleNames } from "../lib/message.js";
import { panitiaQuery, settingsQuery, useRefresh } from "../lib/queries.js";
import { SuggestionsDialog, useSuggestedTasks } from "./panitia-suggestions.js";

const WIB_OFFSET_MS = 7 * 3600_000;
const todayWib = () => new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);

type TaskEditing = { kind: "new" } | { kind: "edit"; task: PanitiaTask };
type MemberEditing = { kind: "new" } | { kind: "edit"; member: PanitiaMember };

/**
 * Tugas persiapan untuk panitia keluarga. Satu tugas satu penanggung jawab; tiap anggota menerima
 * tautan pribadi lewat WhatsApp dan mencentang tugasnya sendiri dari HP tanpa akun.
 */
export function PanitiaPage() {
  const refresh = useRefresh();
  const query = useQuery(panitiaQuery);
  const settings = useQuery(settingsQuery);
  const members = query.data?.members ?? [];
  const tasks = query.data?.tasks ?? [];
  const memberName = (id: string | null) => members.find((m) => m.id === id)?.name ?? null;
  const [taskEditing, setTaskEditing] = useState<TaskEditing | null>(null);
  const [memberEditing, setMemberEditing] = useState<MemberEditing | null>(null);
  const [deletingTask, setDeletingTask] = useState<PanitiaTask | null>(null);
  const [deletingMember, setDeletingMember] = useState<PanitiaMember | null>(null);
  const today = todayWib();
  const suggestions = useSuggestedTasks(tasks);
  const [suggesting, setSuggesting] = useState(false);
  const { fresh, addFresh } = useFresh();
  const isMobile = useIsMobile();

  const done = useMutation({
    mutationFn: (v: { id: string; done: boolean }) => adminApi.panitia.setDone(v.id, v.done),
    meta: { toast: false },
    onSuccess: () => refresh("panitia"),
  });
  const resetToken = useMutation({
    mutationFn: (id: string) => adminApi.panitia.resetToken(id),
    meta: { toast: "Tautan baru dibuat; tautan lama tidak berlaku" },
    onSuccess: () => refresh("panitia"),
  });

  const base = settings.data?.publicBaseUrl?.replace(/\/+$/, "") || window.location.origin;
  const linkFor = (member: PanitiaMember) => `${base}/tugas/${member.token}`;
  const messageFor = (member: PanitiaMember) =>
    panitiaMessage({
      name: member.name,
      link: linkFor(member),
      couple: coupleNames(settings.data),
    });

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("Tautan disalin");
    } catch {
      toast("Gagal menyalin; salin manual saja", { tone: "error" });
    }
  }

  const isLate = (task: PanitiaTask) => !task.doneAt && task.dueOn !== null && task.dueOn < today;

  const columns: ColumnDef<PanitiaTask, unknown>[] = [
    {
      id: "selesai",
      meta: { card: "check", className: "w-10" },
      cell: ({ row }) => {
        const task = row.original;
        return (
          <Checkbox
            className="size-6 rounded-full data-[state=checked]:border-leaf data-[state=checked]:bg-leaf dark:data-[state=checked]:bg-leaf"
            checked={task.doneAt !== null}
            disabled={done.isPending && done.variables?.id === task.id}
            onCheckedChange={(checked) => done.mutate({ id: task.id, done: checked === true })}
            aria-label={`Selesai: ${task.title}`}
          />
        );
      },
      enableSorting: false,
    },
    {
      id: "tugas",
      accessorFn: (task) => task.title,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Tugas" />,
      filterFn: (row, _id, value: string) => {
        const needle = value.toLowerCase();
        return [row.original.title, row.original.note, memberName(row.original.memberId)].some(
          (text) => text?.toLowerCase().includes(needle),
        );
      },
      cell: ({ row, table }) => {
        const task = row.original;
        if (isMobile)
          return (
            <CompactRow
              row={row}
              table={table}
              title={task.title}
              lead={memberName(task.memberId) ?? "Belum ada penanggung jawab"}
              details={[]}
              end={
                task.dueOn &&
                (isLate(task) ? (
                  <span className="font-semibold text-destructive">{formatDue(task.dueOn)}</span>
                ) : (
                  <span className="text-muted-foreground">{formatDue(task.dueOn)}</span>
                ))
              }
              done={task.doneAt !== null}
              onOpen={() => setTaskEditing({ kind: "edit", task })}
            />
          );
        return (
          <TitleCell
            title={task.title}
            note={task.note}
            done={task.doneAt !== null}
            onOpen={() => setTaskEditing({ kind: "edit", task })}
          />
        );
      },
    },
    {
      id: "pj",
      meta: { card: "hidden" },
      accessorFn: (task) => memberName(task.memberId) ?? "",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Penanggung jawab" />,
      cell: ({ row }) =>
        memberName(row.original.memberId) ?? <span className="text-muted-foreground">–</span>,
    },
    {
      id: "tenggat",
      meta: { card: "hidden" },
      accessorFn: (task) => task.dueOn ?? "9999",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Tenggat" />,
      cell: ({ row }) => {
        const { dueOn } = row.original;
        if (!dueOn) return <span className="text-muted-foreground">–</span>;
        return (
          <span className={cn(isLate(row.original) && "font-semibold text-destructive")}>
            {formatDue(dueOn)}
          </span>
        );
      },
    },
    {
      id: "aksi",
      meta: { card: "hidden" },
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DataTableRowActions
            actions={[
              {
                label: "Ubah",
                icon: <SquarePen />,
                onSelect: () => setTaskEditing({ kind: "edit", task: row.original }),
              },
              "separator",
              {
                label: "Hapus",
                icon: <Trash2 />,
                destructive: true,
                onSelect: () => setDeletingTask(row.original),
              },
            ]}
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
  ];

  const doneCount = tasks.filter((t) => t.doneAt).length;
  const hasSuggestions = query.isSuccess && suggestions.length > 0;

  return (
    <>
      <PageHeader
        title="Tugas"
        summary={
          tasks.length > 0 && (
            <>
              <b className="font-semibold text-foreground">{doneCount}</b> dari {tasks.length}{" "}
              selesai
            </>
          )
        }
        actions={
          <>
            <AddButton noun="tugas" onClick={() => setTaskEditing({ kind: "new" })} />
            <MoreMenu
              items={[
                {
                  label: "Tambah anggota",
                  icon: <UserPlus />,
                  onSelect: () => setMemberEditing({ kind: "new" }),
                },
                hasSuggestions && {
                  label: "Daftar siap pakai",
                  icon: <ListPlus />,
                  onSelect: () => setSuggesting(true),
                },
              ]}
            />
          </>
        }
      />

      {query.isError && <Alert tone="error">{query.error.message}</Alert>}

      <DataTable
        columns={columns}
        data={tasks}
        getRowId={idOf}
        fresh={fresh}
        searchPlaceholder="Cari tugas atau penanggung jawab"
        searchKey="tugas"
        emptyText={
          query.isPending
            ? "Memuat…"
            : "Belum ada tugas. Mulai dari “Daftar siap pakai” atau “Tambah tugas”."
        }
        tabs={{
          label: "Tugas",
          items: [
            tasks.some(isLate) && { value: "terlambat", label: "Terlambat", match: isLate },
            { value: "belum", label: "Belum selesai", match: (task) => !task.doneAt },
            { value: "selesai", label: "Selesai", match: (task) => Boolean(task.doneAt) },
            members.length > 0 && {
              value: "anggota",
              label: "Anggota",
              count: members.length,
              content: (
                <Panel>
                  <FlatList>
                    {members.map((member) => {
                      const mine = tasks.filter((t) => t.memberId === member.id);
                      const mineDone = mine.filter((t) => t.doneAt).length;
                      return (
                        <FlatRow
                          key={member.id}
                          title={member.name}
                          note={[
                            `${mineDone} dari ${mine.length} selesai`,
                            member.phone && formatPhone(member.phone),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                          onClick={() => setMemberEditing({ kind: "edit", member })}
                          action={
                            <div className="flex items-center gap-1">
                              {member.phone ? (
                                <Button
                                  variant="outline"
                                  onClick={() =>
                                    window.open(
                                      whatsappUrl(member.phone ?? "", messageFor(member)),
                                      "_blank",
                                      "noopener",
                                    )
                                  }
                                >
                                  Kirim tautan
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  onClick={() => void copy(linkFor(member))}
                                >
                                  Salin tautan
                                </Button>
                              )}
                              <DataTableRowActions
                                actions={[
                                  ...(member.phone
                                    ? [
                                        {
                                          label: "Salin tautan",
                                          icon: <Copy />,
                                          onSelect: () => void copy(linkFor(member)),
                                        },
                                      ]
                                    : []),
                                  {
                                    label: "Ubah",
                                    icon: <SquarePen />,
                                    onSelect: () => setMemberEditing({ kind: "edit", member }),
                                  },
                                  {
                                    label: "Ganti tautan",
                                    icon: <KeyRound />,
                                    onSelect: () => resetToken.mutate(member.id),
                                  },
                                  "separator",
                                  {
                                    label: "Hapus",
                                    icon: <Trash2 />,
                                    destructive: true,
                                    onSelect: () => setDeletingMember(member),
                                  },
                                ]}
                              />
                            </div>
                          }
                        />
                      );
                    })}
                  </FlatList>
                </Panel>
              ),
            },
          ],
        }}
      />

      <SuggestionsDialog
        open={suggesting}
        onClose={() => setSuggesting(false)}
        suggestions={suggestions}
      />
      <Dialog
        open={taskEditing !== null}
        onClose={() => setTaskEditing(null)}
        title={taskEditing?.kind === "edit" ? "Ubah tugas" : "Tambah tugas"}
      >
        {taskEditing && (
          <TaskForm
            task={taskEditing.kind === "edit" ? taskEditing.task : null}
            members={members}
            onCreated={addFresh}
            onDone={() => setTaskEditing(null)}
            onDelete={() => {
              if (taskEditing.kind === "edit") setDeletingTask(taskEditing.task);
              setTaskEditing(null);
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={memberEditing !== null}
        onClose={() => setMemberEditing(null)}
        title={memberEditing?.kind === "edit" ? "Ubah anggota" : "Tambah anggota"}
      >
        {memberEditing && (
          <MemberForm
            member={memberEditing.kind === "edit" ? memberEditing.member : null}
            onDone={() => setMemberEditing(null)}
          />
        )}
      </Dialog>
      <ConfirmDelete
        open={deletingTask !== null}
        title="Hapus tugas?"
        toast="Tugas dihapus"
        text={deletingTask ? `“${deletingTask.title}” dihapus.` : ""}
        onClose={() => setDeletingTask(null)}
        remove={() => adminApi.panitia.removeTask(deletingTask?.id ?? "")}
      />
      <ConfirmDelete
        open={deletingMember !== null}
        title="Hapus anggota?"
        toast="Anggota dihapus"
        text={
          deletingMember
            ? `${deletingMember.name} dihapus dan tautannya tidak berlaku. Tugasnya tetap ada tanpa penanggung jawab.`
            : ""
        }
        onClose={() => setDeletingMember(null)}
        remove={() => adminApi.panitia.removeMember(deletingMember?.id ?? "")}
      />
    </>
  );
}

const idOf = (task: PanitiaTask) => task.id;

function TaskForm({
  task,
  members,
  onCreated,
  onDone,
  onDelete,
}: {
  task: PanitiaTask | null;
  members: PanitiaMember[];
  onCreated: (id: string) => void;
  onDone: () => void;
  onDelete: () => void;
}) {
  const refresh = useRefresh();
  const [title, setTitle] = useState(task?.title ?? "");
  const [memberId, setMemberId] = useState(task?.memberId ?? "");
  const [dueOn, setDueOn] = useState(task?.dueOn ?? "");
  const [note, setNote] = useState(task?.note ?? "");
  const [submitted, setSubmitted] = useState(false);

  const save = useMutation({
    mutationFn: () => {
      const input = { title, memberId: memberId || null, dueOn: dueOn || null, note };
      return task
        ? adminApi.panitia.updateTask(task.id, input)
        : adminApi.panitia.createTask(input);
    },
    meta: { toast: task ? "Tugas diperbarui" : "Tugas ditambahkan" },
    onSuccess: async ({ task: saved }) => {
      if (!task) onCreated(saved.id);
      await refresh("panitia");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (title.trim()) save.mutate();
  }

  const inputClass = "h-11 text-base md:h-9 md:text-sm";
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Tugas" required error={submitted && !title.trim() ? "Tugas wajib diisi" : null}>
        {(id) => (
          <Input
            id={id}
            autoFocus={!task}
            maxLength={160}
            autoComplete="off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Penanggung jawab">
          {(id) => (
            <Select id={id} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="">Belum ditentukan</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Tenggat">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={dueOn}
              onChange={(e) => setDueOn(e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
      </div>
      <Field label="Catatan">
        {(id) => (
          <Input
            id={id}
            maxLength={500}
            autoComplete="off"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter
        onCancel={onDone}
        pending={save.isPending}
        onDelete={task ? onDelete : undefined}
      />
    </form>
  );
}

function MemberForm({ member, onDone }: { member: PanitiaMember | null; onDone: () => void }) {
  const refresh = useRefresh();
  const [name, setName] = useState(member?.name ?? "");
  const [phone, setPhone] = useState(member?.phone ? formatPhone(member.phone) : "");
  const [submitted, setSubmitted] = useState(false);

  const save = useMutation({
    mutationFn: () => {
      const input = { name, phone };
      return member
        ? adminApi.panitia.updateMember(member.id, input)
        : adminApi.panitia.createMember(input);
    },
    meta: { toast: member ? "Anggota diperbarui" : "Anggota ditambahkan" },
    onSuccess: async () => {
      await refresh("panitia");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (name.trim()) save.mutate();
  }

  const inputClass = "h-11 text-base md:h-9 md:text-sm";
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Nama" required error={submitted && !name.trim() ? "Nama wajib diisi" : null}>
        {(id) => (
          <Input
            id={id}
            autoFocus
            maxLength={60}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <Field label="No. HP">
        {(id) => (
          <Input
            id={id}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="08…"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

function ConfirmDelete({
  open,
  title,
  text,
  toast,
  onClose,
  remove,
}: {
  open: boolean;
  title: string;
  text: string;
  toast: string;
  onClose: () => void;
  remove: () => Promise<unknown>;
}) {
  const refresh = useRefresh();
  const mutation = useMutation({
    mutationFn: remove,
    meta: { toast },
    onSuccess: async () => {
      await refresh("panitia");
      onClose();
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p>{text}</p>
      {mutation.error && <Alert tone="error">{mutation.error.message}</Alert>}
      <DialogActions>
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          variant="destructive"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          Hapus
        </Button>
      </DialogActions>
    </Dialog>
  );
}
