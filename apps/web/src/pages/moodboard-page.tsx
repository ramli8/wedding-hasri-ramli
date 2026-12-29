import { useMutation, useQuery } from "@tanstack/react-query";
import {
  MAX_UPLOAD_MB,
  type MediaRef,
  MOODBOARD_KIND_LABEL,
  MOODBOARD_KINDS,
  MOODBOARD_MATCH_LABEL,
  MOODBOARD_MATCHES,
  type MoodboardAdminResponse,
  type MoodboardColor,
  type MoodboardKind,
  type MoodboardPhoto,
  type MoodboardSection,
  type MoodboardSectionInput,
} from "@wedding/shared";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  SquarePen,
  Trash2,
} from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { DataTableRowActions, type RowAction } from "@/components/data-table/row-actions";
import { ImageField, uploadSizeError } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { useFileDrop } from "@/components/kit/file-drop";
import { FormFooter } from "@/components/kit/invitation-kit";
import { Panel } from "@/components/kit/panel";
import { Select } from "@/components/kit/select";
import { toast } from "@/components/kit/toast";
import { Palette, SectionContent } from "@/components/moodboard/moodboard-view";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { adminApi } from "../lib/admin-api.js";
import { moodboardQuery, settingsQuery, useRefresh } from "../lib/queries.js";

type SectionEditing = { kind: "new" } | { kind: "edit"; section: MoodboardSection };
type ColorEditing = { kind: "new" } | { kind: "edit"; color: MoodboardColor };
type PhotoRef = { photo: MoodboardPhoto; section: MoodboardSection };
/** Kemajuan unggahan: foto ke-berapa dari berapa, dan bagian yang sudah terkirim (0–1). */
type Progress = { done: number; total: number; sent: number; step: "send" | "save" };

function progressLabel(p: Progress) {
  const of = p.total > 1 ? ` ${p.done + 1}/${p.total}` : "";
  if (p.step === "save") return `Menyimpan${of}…`;
  return `Mengunggah${of} · ${Math.round(p.sent * 100)}%`;
}

const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const isImage = (file: File) => PHOTO_ACCEPT.split(",").includes(file.type);

/**
 * Moodboard untuk vendor: palet warna dan bagian-bagian berisi foto referensi, catatan, dan lagu
 * (momen). Halaman ini menampilkan moodboard persis seperti yang dilihat vendor, ditambah tombol
 * ubah. Foto bisa diunggah, diseret ke bagiannya, ditempel (Ctrl+V), atau diambil dari tautan
 * Pinterest.
 */
export function MoodboardPage() {
  const refresh = useRefresh();
  const board = useQuery(moodboardQuery);
  const settings = useQuery(settingsQuery);
  const [conceptOpen, setConceptOpen] = useState(false);
  const [sectionEditing, setSectionEditing] = useState<SectionEditing | null>(null);
  const [colorEditing, setColorEditing] = useState<ColorEditing | null>(null);
  const [deletingSection, setDeletingSection] = useState<MoodboardSection | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState<PhotoRef | null>(null);
  const [linkFor, setLinkFor] = useState<MoodboardSection | null>(null);
  /** Bagian tujuan foto yang ditempel (Ctrl+V): yang terakhir diklik. */
  const [active, setActive] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  const base = settings.data?.publicBaseUrl?.replace(/\/+$/, "") || window.location.origin;
  const shareLink = board.data ? `${base}/moodboard/${board.data.token}` : null;

  const resetToken = useMutation({
    mutationFn: () => adminApi.moodboard.resetToken(),
    meta: { toast: "Tautan baru dibuat; tautan lama tidak berlaku" },
    onSuccess: () => refresh("moodboard"),
  });

  async function copyLink() {
    if (!shareLink) return;
    try {
      await navigator.clipboard.writeText(shareLink);
      toast("Tautan moodboard disalin");
    } catch {
      toast("Gagal menyalin; salin manual saja", { tone: "error" });
    }
  }

  // Foto diunggah satu per satu dengan resolusi asli; satu gagal tidak menghentikan sisanya.
  const upload = useMutation({
    mutationFn: async ({ sectionId, files }: { sectionId: string; files: File[] }) => {
      let added = 0;
      const failures: string[] = [];
      for (const [done, file] of files.entries()) {
        const total = files.length;
        setProgress({ done, total, sent: 0, step: "send" });
        if (uploadSizeError(file)) {
          failures.push(`${file.name}: lebih dari ${MAX_UPLOAD_MB} MB`);
          continue;
        }
        try {
          const { media } = await adminApi.media.uploadWithProgress(file, (sent) =>
            setProgress({ done, total, sent, step: sent >= 1 ? "save" : "send" }),
          );
          setProgress({ done, total, sent: 1, step: "save" });
          await adminApi.moodboard.addPhoto(sectionId, media.id);
          added += 1;
          await refresh("moodboard");
        } catch (error) {
          failures.push(`${file.name}: ${error instanceof Error ? error.message : "gagal"}`);
        }
      }
      return { added, failures };
    },
    meta: { toast: false },
    onSettled: () => setProgress(null),
    onSuccess: ({ added, failures }) => {
      if (failures.length > 0) toast(`Gagal: ${failures.join("; ")}`, { tone: "error", ms: 6_000 });
      else if (added > 0) toast(`${added} foto ditambahkan`);
    },
  });

  const fromUrl = useMutation({
    mutationFn: ({ sectionId, url }: { sectionId: string; url: string }) =>
      adminApi.moodboard.addPhotoFromUrl(sectionId, url),
    meta: { toast: "Foto dari Pinterest ditambahkan" },
    onSuccess: () => refresh("moodboard"),
    onError: (error) => toast(error.message, { tone: "error", ms: 5_000 }),
  });

  const busySection = upload.isPending
    ? upload.variables?.sectionId
    : fromUrl.isPending
      ? fromUrl.variables?.sectionId
      : null;

  // Tempel (Ctrl+V) gambar atau tautan Pinterest ke bagian yang terakhir diklik.
  const pasteTarget = useRef<string | null>(null);
  pasteTarget.current = active;
  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const sectionId = pasteTarget.current;
      const target = event.target as HTMLElement | null;
      if (!sectionId || target?.closest("input, textarea, [contenteditable=true]")) return;
      if (document.querySelector("[role=dialog]")) return;
      const files = Array.from(event.clipboardData?.files ?? []).filter(isImage);
      if (files.length > 0) {
        event.preventDefault();
        upload.mutate({ sectionId, files });
        return;
      }
      const text = event.clipboardData?.getData("text")?.trim();
      if (text && /^https:\/\/\S+$/.test(text)) {
        event.preventDefault();
        fromUrl.mutate({ sectionId, url: text });
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [upload.mutate, fromUrl.mutate]);

  const reorderSections = useMutation({
    mutationFn: ({ kind, ids }: { kind: MoodboardKind; ids: string[] }) =>
      adminApi.moodboard.reorderSections(kind, ids),
    meta: { toast: false },
    onSettled: () => refresh("moodboard"),
  });
  const reorderPhotos = useMutation({
    mutationFn: ({ sectionId, ids }: { sectionId: string; ids: string[] }) =>
      adminApi.moodboard.reorderPhotos(sectionId, ids),
    meta: { toast: false },
    onSettled: () => refresh("moodboard"),
  });

  const data = board.data;
  const moments = data?.sections.filter((s) => s.kind === "momen") ?? [];
  const ordered = [...(data?.sections.filter((s) => s.kind !== "momen") ?? []), ...moments];
  const moveSection = (section: MoodboardSection, delta: -1 | 1) => {
    if (!data) return;
    const ids = data.sections.filter((s) => s.kind === section.kind).map((s) => s.id);
    const index = ids.indexOf(section.id);
    const other = ids[index + delta];
    if (other === undefined) return;
    ids[index + delta] = section.id;
    ids[index] = other;
    reorderSections.mutate({ kind: section.kind, ids });
  };
  const movePhoto = (section: MoodboardSection, index: number, delta: -1 | 1) => {
    const ids = section.photos.map((p) => p.id);
    const a = ids[index];
    const b = ids[index + delta];
    if (a === undefined || b === undefined) return;
    ids[index] = b;
    ids[index + delta] = a;
    reorderPhotos.mutate({ sectionId: section.id, ids });
  };

  return (
    <>
      <PageHeader
        title="Moodboard"
        summary={data?.concept && <span className="line-clamp-2">{data.concept}</span>}
        actions={
          <>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="lg" className="max-md:hidden" disabled={!shareLink}>
                  Tautan vendor
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onSelect={() => void copyLink()}>
                  <Copy />
                  Salin tautan
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={shareLink ?? "#"} target="_blank" rel="noopener">
                    <ExternalLink />
                    Buka
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => resetToken.mutate()}>
                  <KeyRound />
                  Ganti tautan
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <AddButton
              noun="bagian"
              onClick={() => setSectionEditing({ kind: "new" })}
              disabled={!data}
            />
            <MoreMenu
              items={[
                {
                  label: "Ubah konsep dan sampul",
                  icon: <SquarePen />,
                  disabled: !data,
                  onSelect: () => setConceptOpen(true),
                },
                { phone: true, heading: "Tautan vendor" },
                {
                  phone: true,
                  label: "Salin tautan",
                  icon: <Copy />,
                  disabled: !shareLink,
                  onSelect: () => void copyLink(),
                },
                {
                  phone: true,
                  label: "Buka",
                  icon: <ExternalLink />,
                  disabled: !shareLink,
                  href: shareLink ?? "#",
                  newTab: true,
                },
                {
                  phone: true,
                  label: "Ganti tautan",
                  icon: <KeyRound />,
                  onSelect: () => resetToken.mutate(),
                },
              ]}
            />
          </>
        }
      />

      {board.isError && <Alert tone="error">{board.error.message}</Alert>}
      {board.isPending && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Memuat…
        </p>
      )}

      {data && (
        <div className="grid items-start gap-4 @5xl/content:grid-cols-[minmax(0,1fr)_21.625rem]">
          <div className="grid min-w-0 gap-4">
            {data.sections.length === 0 && (
              <Panel padded>
                <p className="py-4 text-center text-muted-foreground">
                  Belum ada bagian. Klik “Tambah bagian”.
                </p>
              </Panel>
            )}
            {ordered.map((section) => {
              const siblings = data.sections.filter((s) => s.kind === section.kind);
              const index = siblings.findIndex((s) => s.id === section.id);
              return (
                <SectionPanel
                  key={section.id}
                  section={section}
                  active={active === section.id}
                  busy={upload.isPending || fromUrl.isPending}
                  progress={
                    busySection !== section.id
                      ? null
                      : upload.isPending && progress
                        ? progressLabel(progress)
                        : "Mengambil dari Pinterest…"
                  }
                  onActivate={() => setActive(section.id)}
                  onFiles={(files) => {
                    setActive(section.id);
                    upload.mutate({ sectionId: section.id, files });
                  }}
                  actions={[
                    {
                      label: "Ubah",
                      icon: <SquarePen />,
                      onSelect: () => setSectionEditing({ kind: "edit", section }),
                    },
                    {
                      label: "Foto dari Pinterest",
                      icon: <Link2 />,
                      disabled: upload.isPending || fromUrl.isPending,
                      onSelect: () => {
                        setActive(section.id);
                        setLinkFor(section);
                      },
                    },
                    {
                      label: "Naikkan",
                      icon: <ArrowUp />,
                      disabled: index === 0 || reorderSections.isPending,
                      onSelect: () => moveSection(section, -1),
                    },
                    {
                      label: "Turunkan",
                      icon: <ArrowDown />,
                      disabled: index === siblings.length - 1 || reorderSections.isPending,
                      onSelect: () => moveSection(section, 1),
                    },
                    "separator",
                    {
                      label: "Hapus",
                      icon: <Trash2 />,
                      destructive: true,
                      onSelect: () => setDeletingSection(section),
                    },
                  ]}
                  photoActions={(photo, photoIndex) => (
                    <DataTableRowActions
                      actions={[
                        {
                          label: "Geser kiri",
                          icon: <ArrowLeft />,
                          disabled: photoIndex === 0 || reorderPhotos.isPending,
                          onSelect: () => movePhoto(section, photoIndex, -1),
                        },
                        {
                          label: "Geser kanan",
                          icon: <ArrowRight />,
                          disabled:
                            photoIndex === section.photos.length - 1 || reorderPhotos.isPending,
                          onSelect: () => movePhoto(section, photoIndex, 1),
                        },
                        "separator",
                        {
                          label: "Hapus",
                          icon: <Trash2 />,
                          destructive: true,
                          onSelect: () => setDeletingPhoto({ photo, section }),
                        },
                      ]}
                    />
                  )}
                />
              );
            })}
          </div>
          <div className="grid gap-4 @5xl/content:sticky @5xl/content:top-4">
            <Panel
              title="Warna"
              action={
                <Button
                  variant="outline"
                  aria-label="Tambah warna"
                  onClick={() => setColorEditing({ kind: "new" })}
                >
                  Tambah
                </Button>
              }
            >
              {data.colors.length > 0 && (
                <Palette
                  colors={data.colors}
                  onColor={(id) => {
                    const color = data.colors.find((c) => c.id === id);
                    if (color) setColorEditing({ kind: "edit", color });
                  }}
                />
              )}
            </Panel>
            {moments.length > 0 && (
              <Panel title="Momen" className="@max-5xl/content:hidden">
                <ul>
                  {moments.map((section) => (
                    <li key={section.id} className="row-line">
                      <a
                        href={`#bagian-${section.id}`}
                        className="flex min-h-13 items-center gap-3 px-5 text-[0.9375rem] outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      >
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          {section.title}
                        </span>
                        <span className="text-sm text-muted-foreground">{section.time}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        </div>
      )}

      <Dialog open={conceptOpen} onClose={() => setConceptOpen(false)} title="Konsep & sampul">
        {data && <ConceptForm board={data} onDone={() => setConceptOpen(false)} />}
      </Dialog>
      <Dialog
        open={sectionEditing !== null}
        onClose={() => setSectionEditing(null)}
        title={sectionEditing?.kind === "edit" ? "Ubah bagian" : "Tambah bagian"}
      >
        {sectionEditing && (
          <SectionForm
            section={sectionEditing.kind === "edit" ? sectionEditing.section : null}
            onDone={() => setSectionEditing(null)}
          />
        )}
      </Dialog>
      <Dialog
        open={colorEditing !== null}
        onClose={() => setColorEditing(null)}
        title={colorEditing?.kind === "edit" ? "Ubah warna" : "Tambah warna"}
      >
        {colorEditing && (
          <ColorForm
            color={colorEditing.kind === "edit" ? colorEditing.color : null}
            onDone={() => setColorEditing(null)}
          />
        )}
      </Dialog>
      <Dialog open={linkFor !== null} onClose={() => setLinkFor(null)} title="Foto dari Pinterest">
        {linkFor && (
          <LinkForm
            pending={fromUrl.isPending}
            error={fromUrl.error?.message ?? null}
            onCancel={() => setLinkFor(null)}
            onSubmit={(url) =>
              fromUrl.mutate({ sectionId: linkFor.id, url }, { onSuccess: () => setLinkFor(null) })
            }
          />
        )}
      </Dialog>
      <ConfirmDelete
        open={deletingSection !== null}
        title={`Hapus bagian “${deletingSection?.title ?? ""}”?`}
        body={
          deletingSection?.photos.length
            ? `${deletingSection.photos.length} foto di bagian ini ikut terhapus.`
            : "Bagian ini dihapus dari moodboard."
        }
        confirmLabel="Hapus bagian"
        toast="Bagian dihapus"
        onClose={() => setDeletingSection(null)}
        action={() =>
          deletingSection ? adminApi.moodboard.removeSection(deletingSection.id) : Promise.resolve()
        }
      />
      <ConfirmDelete
        open={deletingPhoto !== null}
        title="Hapus foto ini?"
        body="Foto dihapus dari moodboard dan dari server."
        confirmLabel="Hapus foto"
        toast="Foto dihapus"
        onClose={() => setDeletingPhoto(null)}
        action={() =>
          deletingPhoto ? adminApi.moodboard.removePhoto(deletingPhoto.photo.id) : Promise.resolve()
        }
      />
    </>
  );
}

/** Satu bagian: foto, catatan, dan lagunya. Foto bisa dijatuhkan di mana pun di lembarnya. */
function SectionPanel({
  section,
  active,
  busy,
  progress,
  onActivate,
  onFiles,
  actions,
  photoActions,
}: {
  section: MoodboardSection;
  /** Tujuan foto yang ditempel (Ctrl+V). */
  active: boolean;
  busy: boolean;
  /** Bagian ini sedang menerima foto: kemajuannya. */
  progress: string | null;
  onActivate: () => void;
  onFiles: (files: File[]) => void;
  actions: RowAction[];
  photoActions: (photo: MoodboardPhoto, index: number) => ReactNode;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const { over, drop } = useFileDrop({
    accept: PHOTO_ACCEPT,
    multiple: true,
    disabled: busy,
    onFiles,
    onReject: (file) => toast(`“${file.name}” bukan foto JPG, PNG, atau WebP`, { tone: "error" }),
  });
  const empty = !(section.photos.length || section.notes || section.songTitle || section.sources);
  return (
    <div {...drop} id={`bagian-${section.id}`} onPointerDown={onActivate} className="scroll-mt-4">
      <input
        ref={picker}
        type="file"
        multiple
        accept={PHOTO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label={`Pilih foto untuk ${section.title}`}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
      <Panel
        title={section.title}
        count={
          [section.time, section.match === "mirip" && "harus mirip"].filter(Boolean).join(" · ") ||
          undefined
        }
        className={cn(active && "border-ring", over && "bg-accent ring-2 ring-primary")}
        action={
          <div className="-me-2 flex shrink-0 items-center gap-1">
            <Button
              variant="outline"
              aria-label={progress ?? `Tambah foto ke ${section.title}`}
              disabled={busy}
              onClick={() => picker.current?.click()}
              className="tabular-nums"
            >
              {progress ?? (
                <span>
                  Tambah<span className="max-md:sr-only"> foto</span>
                </span>
              )}
            </Button>
            <DataTableRowActions actions={actions} />
          </div>
        }
      >
        {!empty && (
          <div className="grid gap-4 p-4 md:px-5">
            <SectionContent section={section} photoActions={photoActions} />
          </div>
        )}
      </Panel>
    </div>
  );
}

function ConceptForm({ board, onDone }: { board: MoodboardAdminResponse; onDone: () => void }) {
  const refresh = useRefresh();
  const [concept, setConcept] = useState(board.concept ?? "");
  const [cover, setCover] = useState<MediaRef | null>(board.cover);
  const save = useMutation({
    mutationFn: () => adminApi.moodboard.saveConcept({ concept, coverMediaId: cover?.id ?? null }),
    meta: { toast: "Konsep disimpan" },
    onSuccess: async () => {
      await refresh("moodboard");
      onDone();
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Konsep">
        {(id) => (
          <Textarea
            id={id}
            rows={3}
            maxLength={600}
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
          />
        )}
      </Field>
      <ImageField label="Foto sampul" value={cover} onChange={setCover} />
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

const emptySection = (): MoodboardSectionInput => ({
  kind: "gaya",
  title: "",
  time: "",
  match: "vibe",
  notes: "",
  songTitle: "",
  songArtist: "",
  songPart: "",
  sources: "",
});

function SectionForm({
  section,
  onDone,
}: {
  section: MoodboardSection | null;
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const [form, setForm] = useState<MoodboardSectionInput>(() =>
    section
      ? {
          kind: section.kind,
          title: section.title,
          time: section.time ?? "",
          match: section.match,
          notes: section.notes ?? "",
          songTitle: section.songTitle ?? "",
          songArtist: section.songArtist ?? "",
          songPart: section.songPart ?? "",
          sources: section.sources ?? "",
        }
      : emptySection(),
  );
  const set = <K extends keyof MoodboardSectionInput>(key: K, value: MoodboardSectionInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const save = useMutation({
    mutationFn: (): Promise<unknown> =>
      section
        ? adminApi.moodboard.updateSection(section.id, form)
        : adminApi.moodboard.addSection(form),
    meta: { toast: section ? "Bagian diperbarui" : "Bagian ditambahkan" },
    onSuccess: async () => {
      await refresh("moodboard");
      onDone();
    },
  });
  const momen = form.kind === "momen";

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Jenis">
          {(id) => (
            <Select
              id={id}
              value={form.kind}
              onChange={(e) => set("kind", e.target.value as MoodboardKind)}
            >
              {MOODBOARD_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {MOODBOARD_KIND_LABEL[kind]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Patokan">
          {(id) => (
            <Select
              id={id}
              value={form.match}
              onChange={(e) => set("match", e.target.value as MoodboardSectionInput["match"])}
            >
              {MOODBOARD_MATCHES.map((match) => (
                <option key={match} value={match}>
                  {MOODBOARD_MATCH_LABEL[match]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <div className={cn("grid gap-4", momen && "sm:grid-cols-[1fr_8rem]")}>
        <Field label="Judul" required>
          {(id) => (
            <Input
              id={id}
              required
              maxLength={80}
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
            />
          )}
        </Field>
        {momen && (
          <Field label="Jam">
            {(id) => (
              <Input
                id={id}
                type="time"
                value={form.time ?? ""}
                onChange={(e) => set("time", e.target.value)}
              />
            )}
          </Field>
        )}
      </div>
      <Field label="Catatan">
        {(id) => (
          <Textarea
            id={id}
            rows={4}
            maxLength={2000}
            value={form.notes ?? ""}
            onChange={(e) => set("notes", e.target.value)}
          />
        )}
      </Field>
      {momen && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Lagu">
            {(id) => (
              <Input
                id={id}
                maxLength={120}
                value={form.songTitle ?? ""}
                onChange={(e) => set("songTitle", e.target.value)}
              />
            )}
          </Field>
          <Field label="Penyanyi">
            {(id) => (
              <Input
                id={id}
                maxLength={120}
                value={form.songArtist ?? ""}
                onChange={(e) => set("songArtist", e.target.value)}
              />
            )}
          </Field>
          <div className="sm:col-span-2">
            <Field label="Bagian lagu">
              {(id) => (
                <Input
                  id={id}
                  maxLength={200}
                  value={form.songPart ?? ""}
                  onChange={(e) => set("songPart", e.target.value)}
                />
              )}
            </Field>
          </div>
        </div>
      )}
      <Field label="Tautan sumber">
        {(id) => (
          <Textarea
            id={id}
            rows={2}
            maxLength={1000}
            value={form.sources ?? ""}
            onChange={(e) => set("sources", e.target.value)}
          />
        )}
      </Field>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

function ColorForm({ color, onDone }: { color: MoodboardColor | null; onDone: () => void }) {
  const refresh = useRefresh();
  const [name, setName] = useState(color?.name ?? "");
  const [hex, setHex] = useState(color?.hex ?? "#A8BBA0");
  const save = useMutation({
    mutationFn: (): Promise<unknown> =>
      color
        ? adminApi.moodboard.updateColor(color.id, { name, hex })
        : adminApi.moodboard.addColor({ name, hex }),
    meta: { toast: color ? "Warna diperbarui" : "Warna ditambahkan" },
    onSuccess: async () => {
      await refresh("moodboard");
      onDone();
    },
  });
  const remove = useMutation({
    mutationFn: (): Promise<unknown> =>
      color ? adminApi.moodboard.removeColor(color.id) : Promise.resolve(),
    meta: { toast: "Warna dihapus" },
    onSuccess: async () => {
      await refresh("moodboard");
      onDone();
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Nama" required>
        {(id) => (
          <Input
            id={id}
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <Field label="Warna" required>
        {(id) => (
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Pilih warna"
              value={/^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#000000"}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              className="h-11 w-14 shrink-0 cursor-pointer rounded-md border bg-transparent p-1 md:h-9"
            />
            <Input
              id={id}
              required
              maxLength={7}
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              className="tabular-nums"
            />
          </div>
        )}
      </Field>
      {(save.error || remove.error) && (
        <Alert tone="error">{(save.error ?? remove.error)?.message}</Alert>
      )}
      {color && (
        <div>
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            <Trash2 aria-hidden />
            Hapus warna
          </Button>
        </div>
      )}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

function LinkForm({
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (url: string) => void;
}) {
  const [url, setUrl] = useState("");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(url.trim());
      }}
    >
      <Field label="Tautan pin" required>
        {(id) => (
          <Input
            id={id}
            type="url"
            required
            inputMode="url"
            placeholder="https://pin.it/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        )}
      </Field>
      {error && <Alert tone="error">{error}</Alert>}
      <FormFooter onCancel={onCancel} pending={pending} submitLabel="Ambil foto" />
    </form>
  );
}

function ConfirmDelete({
  open,
  title,
  body,
  confirmLabel,
  toast,
  onClose,
  action,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  toast: string;
  onClose: () => void;
  action: () => Promise<unknown>;
}) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: action,
    meta: { toast },
    onSuccess: async () => {
      await refresh("moodboard");
      onClose();
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p>{body}</p>
      {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
      <DialogActions>
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
