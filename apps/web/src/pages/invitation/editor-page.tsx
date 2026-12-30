import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import type { CoupleRole, Section } from "@wedding/shared";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, ExternalLink, Smartphone } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useUploading } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { DETAIL_SLOT_ID, useWide } from "@/components/kit/detail-panel";
import { Dialog } from "@/components/kit/dialog";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { SwitchRow } from "@/components/kit/form-rows";
import { Panel, SHEET } from "@/components/kit/panel";
import { toast } from "@/components/kit/toast";
import { useUnsaved } from "@/components/kit/unsaved";
import { MoreMenu } from "@/components/more-menu";
import { PageHeader } from "@/components/page-header";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { adminApi } from "../../lib/admin-api.js";
import { guestbookQuery, layoutQuery, useRefresh } from "../../lib/queries.js";
import type { PreviewMessage, PreviewTarget } from "../ticket/preview-message.js";
import { DraftError, type InvitationDraft, useInvitationDraft } from "./draft.js";
import { isHidden, listedSections, movableSections, moveSection } from "./order.js";
import { PreviewFrame } from "./preview-frame.js";
import { type FocusKey, SectionForm, VisibleSwitch } from "./section-form.js";
import { type InvitationSection, isInvitationSection, SECTION_INFO } from "./sections.js";

/** Tempat di undangan yang memuat bagian (atau isian) yang sedang diubah. */
function previewTarget(
  section: InvitationSection,
  focus: FocusKey,
  sections: Section[],
): PreviewTarget {
  switch (section) {
    case "sampul":
      return focus === "openingPhoto" || focus?.startsWith("pembuka") ? "pembuka" : "sampul";
    case "rsvp":
      return focus?.startsWith("usai") ? "usai" : "rsvp";
    case "penutup":
      return focus === "penutupUsai" ? "penutup-usai" : "penutup";
    case "kasih":
      return (
        sections.find((s) => s.visible && (s.key === "amplop" || s.key === "wishlist"))?.key ??
        "amplop"
      );
    case "musik":
      return "sampul";
    default:
      return section;
  }
}

/**
 * Isi undangan (`/admin/undangan` dan `/admin/undangan/<bagian>`). Tetap terpasang saat berpindah
 * bagian, jadi satu draf dan satu tombol Simpan berlaku untuk semuanya. Daftar bagian dengan saklar
 * tampilnya, lalu satu bagian sehalaman. Laptop: undangan seukuran HP di samping, ikut berubah
 * selama mengetik. HP: tombol Pratinjau.
 */
export function InvitationEditorPage() {
  const isMobile = useIsMobile();
  const { bagian } = useParams({ strict: false });
  const section = isInvitationSection(bagian) ? bagian : null;
  const navigate = useNavigate();
  const refresh = useRefresh();
  const queryClient = useQueryClient();
  const uploading = useUploading();
  const draft = useInvitationDraft();
  const [focus, setFocus] = useState<FocusKey>(null);
  const [role, setRole] = useState<CoupleRole>("bride");
  const [ordering, setOrdering] = useState(false);
  const [viewing, setViewing] = useState(false);
  const wide = useWide();
  useUnsaved(draft.dirty);

  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saat pindah bagian
  useEffect(() => {
    setFocus(null);
    window.scrollTo(0, 0);
  }, [section]);

  const sections = draft.layout?.sections;
  const saveSections = useMutation({
    // Dikirim utuh, jadi dimulai dari daftar di server saat itu: admin lain bisa saja baru mengubahnya.
    mutationFn: async ({ apply }: { apply: (latest: Section[]) => Section[]; message: string }) => {
      const { sections: latest } = await queryClient.fetchQuery({
        ...layoutQuery,
        staleTime: 0,
        retry: false,
      });
      return adminApi.invitation.saveSections(apply(latest));
    },
    meta: { toast: false },
    onSuccess: async (_, { message }) => {
      await refresh("invitation");
      toast(message);
    },
  });
  const toggle = (title: string, keys: Section["key"][], visible: boolean) => {
    saveSections.mutate({
      apply: (latest) => latest.map((s) => (keys.includes(s.key) ? { ...s, visible } : s)),
      message: `${title} ${visible ? "tampil di undangan" : "disembunyikan"}`,
    });
  };

  const { error: saveError } = draft.save;
  const nameError =
    saveError instanceof DraftError &&
    saveError.role === role &&
    !draft.values?.[role].fullName.trim()
      ? saveError.message
      : null;
  const save = () =>
    draft.save.mutate(undefined, {
      // Isian yang ditolak bisa berada di bagian lain: buka bagiannya.
      onError: (error) => {
        if (!(error instanceof DraftError)) return;
        if (error.role) setRole(error.role);
        if (error.section !== section)
          void navigate({ to: "/admin/undangan/$bagian", params: { bagian: error.section } });
        setViewing(false);
      },
    });

  const target = previewTarget(section ?? "sampul", focus, sections ?? []);
  const { invitation, previewGifts } = draft;
  const content = JSON.stringify([invitation, previewGifts]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `content` mewakili isi keduanya
  const message = useMemo<PreviewMessage | null>(
    () =>
      invitation && previewGifts
        ? { type: "isi-undangan", invitation, gifts: previewGifts, target }
        : null,
    [content, target],
  );

  if (draft.error) {
    return (
      <>
        <PageHeader title="Isi undangan" />
        <Alert tone="error">{draft.error.message}</Alert>
      </>
    );
  }
  if (!draft.values || !sections) return <p className="text-muted-foreground">Memuat…</p>;

  const saveButton = (
    <Button size="lg" onClick={save} disabled={!draft.dirty || uploading || draft.save.isPending}>
      {draft.save.isPending ? "Menyimpan…" : uploading ? "Mengunggah…" : "Simpan"}
    </Button>
  );
  const alerts = (
    <>
      {saveError && !nameError && <Alert tone="error">{saveError.message}</Alert>}
      {saveSections.error && <Alert tone="error">{saveSections.error.message}</Alert>}
    </>
  );
  const previewButton = !wide && (
    <Button variant="outline" size="lg" onClick={() => setViewing(true)}>
      Pratinjau
    </Button>
  );
  const overlays = (
    <>
      <OrderDialog
        open={ordering}
        onClose={() => setOrdering(false)}
        sections={sections}
        busy={saveSections.isPending}
        onSave={(items) =>
          saveSections.mutate({
            apply: (latest) =>
              items.map((item) => latest.find((section) => section.key === item.key) ?? item),
            message: "Urutan disimpan",
          })
        }
      />
      {wide && <SidePreview message={message} />}
      {viewing && !wide && (
        <PreviewScreen message={message} onClose={() => setViewing(false)}>
          {saveButton}
        </PreviewScreen>
      )}
    </>
  );

  if (!section) {
    return (
      <>
        <PageHeader
          title="Isi undangan"
          actions={
            <>
              {!isMobile && (
                <Button variant="outline" size="lg" onClick={() => setOrdering(true)}>
                  Atur urutan
                </Button>
              )}
              {isMobile && draft.dirty ? null : previewButton}
              {draft.dirty && saveButton}
              <MoreMenu
                items={[
                  isMobile &&
                    draft.dirty && {
                      label: "Pratinjau",
                      icon: <Smartphone />,
                      onSelect: () => setViewing(true),
                    },
                  {
                    phone: true,
                    label: "Atur urutan",
                    icon: <ArrowUpDown />,
                    onSelect: () => setOrdering(true),
                  },
                  { label: "Buka undangan", icon: <ExternalLink />, href: "/", newTab: true },
                ]}
              />
            </>
          }
        />
        {alerts}
        <SectionRows
          draft={draft}
          sections={sections}
          toggling={saveSections.isPending}
          onToggle={toggle}
        />
        {overlays}
      </>
    );
  }

  const info = SECTION_INFO[section];
  const [part, second] = info.parts;
  return (
    <div data-no-bottom-nav className="contents">
      <div className="sticky top-0 z-20 -mx-4 -my-1 px-4 py-1 max-md:bg-ground md:bg-card">
        <PageHeader
          title={info.title}
          back={
            <Button
              variant="outline"
              size="icon"
              className="-ms-3 max-md:bg-card md:-ms-1"
              aria-label="Kembali ke Isi undangan"
              asChild
            >
              <Link to="/admin/undangan">
                <ArrowLeft aria-hidden />
              </Link>
            </Button>
          }
          actions={
            !isMobile && (
              <>
                {previewButton}
                {saveButton}
              </>
            )
          }
        />
      </div>
      <div key={section} className="flex flex-col gap-3 md:gap-6">
        {alerts}
        {/* Tanda kasih punya dua saklar di isiannya sendiri. */}
        {part && !second && (
          <Panel padded>
            <SwitchRow
              title="Tampil di undangan"
              checked={sections.some((s) => s.key === part.key && s.visible)}
              onCheckedChange={(next) => toggle(info.title, [part.key], next)}
            />
          </Panel>
        )}
        <SectionForm
          section={section}
          draft={draft}
          onFocus={setFocus}
          role={role}
          onRole={setRole}
          nameError={nameError}
          onToggle={(key, visible) =>
            toggle(info.parts.find((p) => p.key === key)?.short ?? info.title, [key], visible)
          }
          toggling={saveSections.isPending}
        />
      </div>
      {isMobile && (
        <>
          {/* Tempat untuk tombol di dasar layar. */}
          <div aria-hidden className="h-20 shrink-0" />
          <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 bg-ground px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] *:h-13 *:flex-1 *:data-[variant=outline]:bg-card">
            {previewButton}
            {saveButton}
          </div>
        </>
      )}
      {overlays}
    </div>
  );
}

/** Semua bagian dengan jumlah isinya dan saklar tampilnya. */
function SectionRows({
  draft,
  sections,
  toggling,
  onToggle,
}: {
  draft: InvitationDraft;
  sections: Section[];
  toggling: boolean;
  onToggle: (title: string, keys: Section["key"][], visible: boolean) => void;
}) {
  const messages = useQuery(guestbookQuery({ page: 1 })).data?.total;
  const count = (items: unknown[] | null | undefined, noun: string) =>
    items ? (items.length > 0 ? `${items.length} ${noun}` : "Belum ada") : undefined;
  const note: Partial<Record<InvitationSection, string | undefined>> = {
    cerita: count(draft.story, "cerita"),
    galeri: count(draft.gallery, "foto"),
    acara: count(draft.events, "acara"),
    kasih: count(draft.gifts, "rekening"),
    faq: count(draft.faqs, "pertanyaan"),
    ucapan: messages ? `${messages} ucapan` : undefined,
    musik: draft.layout?.music ? undefined : "Belum ada",
  };
  return (
    <nav aria-label="Bagian undangan" className={SHEET}>
      <FlatList>
        {listedSections(sections).map((id) => {
          const { title, parts } = SECTION_INFO[id];
          const hidden = isHidden(sections, id);
          return (
            <FlatRow
              key={id}
              title={<span className={cn(hidden && "text-muted-foreground")}>{title}</span>}
              end={<span className="font-normal text-muted-foreground">{note[id]}</span>}
              action={
                parts.length > 0 && (
                  <VisibleSwitch
                    title={title}
                    checked={!hidden}
                    disabled={toggling}
                    onChange={(next) =>
                      onToggle(
                        title,
                        parts.map((part) => part.key),
                        next,
                      )
                    }
                  />
                )
              }
              chevron
              to={`/admin/undangan/${id}`}
              className="min-h-14"
            />
          );
        })}
      </FlatList>
    </nav>
  );
}

/** Undangan seukuran HP di samping lembar halaman (laptop). */
function SidePreview({ message }: { message: PreviewMessage | null }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(DETAIL_SLOT_ID)), []);
  return (
    slot &&
    createPortal(
      <PreviewFrame
        message={message}
        className="sticky top-3 h-[calc(100svh-1.5rem)] rounded-(--radius-sheet)"
      />,
      slot,
    )
  );
}

/** Undangan selayar penuh dari isian yang belum disimpan (HP dan layar yang tidak cukup lebar). */
function PreviewScreen({
  message,
  onClose,
  children,
}: {
  message: PreviewMessage | null;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hasil di undangan"
      className="fixed inset-0 z-40 flex flex-col bg-ground"
    >
      <PreviewFrame message={message} className="mx-auto min-h-0 w-full max-w-md flex-1" />
      <div className="bg-ground">
        <div className="mx-auto flex max-w-md gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] *:h-13 *:flex-1 *:data-[variant=outline]:bg-card">
          <Button variant="outline" size="lg" autoFocus onClick={onClose}>
            Ubah lagi
          </Button>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function OrderDialog({
  open,
  onClose,
  sections,
  busy,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  sections: Section[];
  busy: boolean;
  onSave: (items: Section[]) => void;
}) {
  const rows = movableSections(sections);
  const move = (id: InvitationSection, delta: -1 | 1) => {
    const items = moveSection(sections, id, delta);
    if (items) onSave(items);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Atur urutan" instant>
      <ol className="-mx-3 grid gap-1">
        {rows.map((id, index) => {
          const { title } = SECTION_INFO[id];
          return (
            <li
              key={id}
              className="flex min-h-13 items-center gap-1 rounded-[1.125rem] bg-muted ps-4 pe-1"
            >
              <span
                className={cn(
                  "flex-1 font-medium",
                  isHidden(sections, id) && "text-muted-foreground",
                )}
              >
                {title}
              </span>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Naikkan ${title}`}
                disabled={busy || index === 0}
                onClick={() => move(id, -1)}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Turunkan ${title}`}
                disabled={busy || index === rows.length - 1}
                onClick={() => move(id, 1)}
              >
                <ArrowDown aria-hidden />
              </Button>
            </li>
          );
        })}
      </ol>
    </Dialog>
  );
}
