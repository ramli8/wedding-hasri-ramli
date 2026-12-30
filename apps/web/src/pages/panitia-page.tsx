import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { type PanitiaMember, type PanitiaTask, panitiaMessage, whatsappUrl } from "@wedding/shared";
import { Check, KeyRound, Link2, ListPlus, MessageCircle, Trash2, UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, useFresh } from "@/components/data-table/data-table";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import {
  DetailGroup,
  DetailNote,
  DetailPanel,
  DetailRows,
  useDetail,
} from "@/components/kit/detail-panel";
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
import { formatShortDateTime } from "../lib/datetime.js";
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
  const [tab, setTab] = useState("belum");
  const today = todayWib();
  const suggestions = useSuggestedTasks(tasks);
  const [suggesting, setSuggesting] = useState(false);
  const { fresh, addFresh } = useFresh();
  const isMobile = useIsMobile();

  const done = useMutation({
    mutationFn: (v: { id: string; done: boolean }) => adminApi.panitia.setDone(v.id, v.done),
    meta: { toast: false, errorToast: true },
    onSuccess: () => refresh("panitia"),
  });
  const resetToken = useMutation({
    mutationFn: (id: string) => adminApi.panitia.resetToken(id),
    meta: { toast: "Tautan baru dibuat; tautan lama tidak berlaku", errorToast: true },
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

  const tabs = {
    belum: { label: "Belum selesai", match: (task: PanitiaTask) => !task.doneAt },
    terlambat: { label: "Terlambat", match: isLate },
    selesai: { label: "Selesai", match: (task: PanitiaTask) => task.doneAt !== null },
  };
  const taskDetail = useDetail(
    tab in tabs ? tasks.filter(tabs[tab as keyof typeof tabs].match) : [],
    idOf,
    { pool: tasks },
  );
  const memberDetail = useDetail(members, (member) => member.id);
  const task = tab === "anggota" ? null : taskDetail.item;
  const member = tab === "anggota" ? memberDetail.item : null;
  const changeTab = (next: string) => {
    setTab(next);
    taskDetail.reset();
    memberDetail.reset();
  };

  const dueText = (item: PanitiaTask) =>
    item.dueOn && (
      <span
        className={cn(
          "font-medium",
          isLate(item) && "font-semibold text-destructive",
          item.doneAt && "font-normal text-muted-foreground",
        )}
      >
        {formatDue(item.dueOn)}
      </span>
    );

  const columns: ColumnDef<PanitiaTask, unknown>[] = [
    {
      id: "selesai",
      meta: { card: "check", className: "w-12" },
      cell: ({ row }) => {
        const item = row.original;
        return (
          <Checkbox
            className="size-6.5 rounded-full data-[state=checked]:border-leaf data-[state=checked]:bg-leaf dark:data-[state=checked]:bg-leaf"
            checked={item.doneAt !== null}
            disabled={done.isPending && done.variables?.id === item.id}
            onCheckedChange={(checked) => done.mutate({ id: item.id, done: checked === true })}
            aria-label={`Selesai: ${item.title}`}
          />
        );
      },
    },
    {
      id: "tugas",
      accessorFn: (item) => item.title,
      header: "Tugas",
      filterFn: (row, _id, value: string) => {
        const needle = value.toLowerCase();
        return [row.original.title, row.original.note, memberName(row.original.memberId)].some(
          (text) => text?.toLowerCase().includes(needle),
        );
      },
      cell: ({ row, table }) => {
        const item = row.original;
        if (!isMobile)
          return (
            <TitleCell
              title={item.title}
              done={item.doneAt !== null}
              onOpen={() => taskDetail.open(item.id)}
            />
          );
        return (
          <CompactRow
            row={row}
            table={table}
            title={item.title}
            lead={memberName(item.memberId) ?? "Belum ada penanggung jawab"}
            details={[]}
            end={dueText(item)}
            done={item.doneAt !== null}
            onOpen={() => taskDetail.open(item.id)}
          />
        );
      },
    },
    {
      id: "pj",
      meta: { card: "hidden" },
      header: "Penanggung jawab",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{memberName(row.original.memberId)}</span>
      ),
    },
    {
      id: "tenggat",
      meta: { card: "hidden", className: "text-end" },
      header: "Tenggat",
      cell: ({ row }) => dueText(row.original),
    },
  ];

  const hasSuggestions = query.isSuccess && suggestions.length > 0;
  const owner = task && members.find((m) => m.id === task.memberId);

  return (
    <>
      <PageHeader
        title="Tugas"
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
        selectedId={taskDetail.markedId}
        searchPlaceholder="Cari tugas atau penanggung jawab"
        searchKey="tugas"
        emptyText={query.isPending ? "Memuat…" : "Tidak ada tugas"}
        tabs={{
          label: "Tugas",
          all: null,
          value: tab,
          onChange: changeTab,
          items: [
            { value: "belum", ...tabs.belum },
            (tab === "terlambat" || tasks.some(isLate)) && {
              value: "terlambat",
              ...tabs.terlambat,
            },
            { value: "selesai", ...tabs.selesai },
            {
              value: "anggota",
              label: "Anggota",
              count: members.length,
              content: (
                <Panel>
                  <FlatList>
                    {members.map((item) => {
                      const mine = tasks.filter((t) => t.memberId === item.id);
                      return (
                        <FlatRow
                          key={item.id}
                          title={item.name}
                          note={item.phone && formatPhone(item.phone)}
                          end={
                            <span className="font-normal text-muted-foreground">
                              {mine.length > 0
                                ? `${mine.filter((t) => t.doneAt).length} dari ${mine.length} selesai`
                                : "Belum ada tugas"}
                            </span>
                          }
                          selected={memberDetail.markedId === item.id}
                          onClick={() => memberDetail.open(item.id)}
                        />
                      );
                    })}
                    {members.length === 0 && (
                      <FlatRow
                        title="Tambah anggota"
                        onClick={() => setMemberEditing({ kind: "new" })}
                      />
                    )}
                  </FlatList>
                </Panel>
              ),
            },
          ],
        }}
      />

      {task && (
        <DetailPanel
          open
          onClose={taskDetail.close}
          title={task.title}
          note={owner?.name ?? "Belum ada penanggung jawab"}
          onEdit={() => setTaskEditing({ kind: "edit", task })}
          more={[{ label: "Hapus", icon: <Trash2 />, onSelect: () => setDeletingTask(task) }]}
          footer={
            <>
              {owner && (
                <LinkButtons
                  phone={owner.phone}
                  message={messageFor(owner)}
                  onCopy={() => void copy(linkFor(owner))}
                />
              )}
              <Button
                size="xl"
                variant={task.doneAt ? "outline" : "default"}
                disabled={done.isPending}
                onClick={() => done.mutate({ id: task.id, done: !task.doneAt })}
              >
                {task.doneAt ? (
                  "Batal selesai"
                ) : (
                  <>
                    <Check aria-hidden />
                    Tandai selesai
                  </>
                )}
              </Button>
            </>
          }
        >
          <DetailRows
            rows={[
              ["Tenggat", dueText(task)],
              ["Selesai", task.doneAt && formatShortDateTime(task.doneAt)],
              ["No. HP", owner?.phone && formatPhone(owner.phone)],
            ]}
          />
          <DetailNote>{task.note}</DetailNote>
        </DetailPanel>
      )}

      {member && (
        <DetailPanel
          open
          onClose={memberDetail.close}
          title={member.name}
          note={member.phone && formatPhone(member.phone)}
          onEdit={() => setMemberEditing({ kind: "edit", member })}
          more={[
            {
              label: "Ganti tautan",
              icon: <KeyRound />,
              onSelect: () => resetToken.mutate(member.id),
            },
            { label: "Hapus", icon: <Trash2 />, onSelect: () => setDeletingMember(member) },
          ]}
          footer={
            <LinkButtons
              main
              phone={member.phone}
              message={messageFor(member)}
              onCopy={() => void copy(linkFor(member))}
            />
          }
        >
          {tasks.some((item) => item.memberId === member.id) && (
            <DetailGroup title="Tugas">
              <DetailRows
                rows={tasks
                  .filter((item) => item.memberId === member.id)
                  .map((item) => [item.title, item.doneAt ? "Selesai" : (dueText(item) ?? "–")])}
              />
            </DetailGroup>
          )}
        </DetailPanel>
      )}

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
        onDeleted={taskDetail.close}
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
        onDeleted={memberDetail.close}
        remove={() => adminApi.panitia.removeMember(deletingMember?.id ?? "")}
      />
    </>
  );
}

const idOf = (task: PanitiaTask) => task.id;

/** Mengirim tautan pribadi seorang anggota lewat WhatsApp, atau menyalinnya. */
function LinkButtons({
  phone,
  message,
  main,
  onCopy,
}: {
  phone: string | null;
  message: string;
  /** Mengirim tautan adalah tujuan panelnya: tombolnya jadi tombol utama. */
  main?: boolean;
  onCopy: () => void;
}) {
  return (
    <div className={cn("grid gap-2", phone && "grid-cols-2")}>
      <Button variant="outline" size="xl" className="text-[0.9375rem]" onClick={onCopy}>
        <Link2 aria-hidden />
        Salin tautan
      </Button>
      {phone && (
        <Button
          variant={main ? "default" : "outline"}
          size="xl"
          className="text-[0.9375rem]"
          asChild
        >
          <a href={whatsappUrl(phone, message)} target="_blank" rel="noopener">
            <MessageCircle aria-hidden />
            {main ? "Kirim tautan" : "WhatsApp"}
          </a>
        </Button>
      )}
    </div>
  );
}

function TaskForm({
  task,
  members,
  onCreated,
  onDone,
}: {
  task: PanitiaTask | null;
  members: PanitiaMember[];
  onCreated: (id: string) => void;
  onDone: () => void;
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
            <Input id={id} type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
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
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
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
  onDeleted,
  remove,
}: {
  open: boolean;
  title: string;
  text: string;
  toast: string;
  onClose: () => void;
  onDeleted: () => void;
  remove: () => Promise<unknown>;
}) {
  const refresh = useRefresh();
  const mutation = useMutation({
    mutationFn: remove,
    meta: { toast },
    onSuccess: async () => {
      onDeleted();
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
