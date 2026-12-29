import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import type { CoupleRole, Section } from "@wedding/shared";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog } from "@/components/kit/dialog";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { SHEET } from "@/components/kit/panel";
import { toast } from "@/components/kit/toast";
import { useUnsaved } from "@/components/kit/unsaved";
import { MoreMenu } from "@/components/more-menu";
import { PageHeader } from "@/components/page-header";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { adminApi } from "../../lib/admin-api.js";
import { guestbookQuery, useRefresh } from "../../lib/queries.js";
import type { PreviewMessage, PreviewTarget } from "../ticket/preview-message.js";
import { DraftError, type InvitationDraft, useInvitationDraft } from "./draft.js";
import { isHidden, listedSections, movableSections, moveSection } from "./order.js";
import { PreviewFrame } from "./preview-frame.js";
import { type FocusKey, SectionForm, VisibleSwitch } from "./section-form.js";
import { type InvitationSection, isInvitationSection, SECTION_INFO } from "./sections.js";

/** Lebar isi halaman (px) yang cukup untuk daftar, isian, dan pratinjau berdampingan. */
const PREVIEW_WIDTH = 960;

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
 * bagian, jadi satu draf dan satu tombol Simpan berlaku untuk semuanya. Laptop: daftar bagian,
 * isian, dan undangan seukuran HP yang ikut berubah selama mengetik. HP: daftar, lalu satu bagian
 * selayar penuh dengan tombol Lihat hasil.
 */
export function InvitationEditorPage() {
  const isMobile = useIsMobile();
  const { bagian } = useParams({ strict: false });
  const chosen = isInvitationSection(bagian) ? bagian : null;
  const section = chosen ?? (isMobile ? null : "sampul");
  const navigate = useNavigate();
  const refresh = useRefresh();
  const draft = useInvitationDraft();
  const [focus, setFocus] = useState<FocusKey>(null);
  const [role, setRole] = useState<CoupleRole>("bride");
  const [ordering, setOrdering] = useState(false);
  const [viewing, setViewing] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const wide = useWiderThan(page, PREVIEW_WIDTH);
  useUnsaved(draft.dirty);

  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saat pindah bagian
  useEffect(() => {
    setFocus(null);
    window.scrollTo(0, 0);
  }, [section]);

  const sections = draft.layout?.sections;
  const saveSections = useMutation({
    mutationFn: ({ items }: { items: Section[]; message: string }) =>
      adminApi.invitation.saveSections(items),
    meta: { toast: false },
    onSuccess: async (_, { message }) => {
      await refresh("invitation");
      toast(message);
    },
  });
  const toggle = (key: Section["key"], visible: boolean) => {
    if (!sections) return;
    const part = Object.values(SECTION_INFO)
      .flatMap((info) =>
        info.parts.map((p) => ({
          key: p.key,
          title: info.parts.length > 1 ? p.label : info.title,
        })),
      )
      .find((p) => p.key === key);
    saveSections.mutate({
      items: sections.map((s) => (s.key === key ? { ...s, visible } : s)),
      message: `${part?.title ?? "Bagian"} ${visible ? "tampil di undangan" : "disembunyikan"}`,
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

  const target = section && previewTarget(section, focus, sections ?? []);
  const { invitation, previewGifts } = draft;
  const content = JSON.stringify([invitation, previewGifts]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `content` mewakili isi keduanya
  const message = useMemo<PreviewMessage | null>(
    () =>
      invitation && previewGifts && target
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

  const info = section && SECTION_INFO[section];
  const [part, second] = info?.parts ?? [];
  // Tanda kasih punya dua saklar di isiannya sendiri.
  const single = part && !second ? part : null;
  const visibleSwitch = single && info && (
    <VisibleSwitch
      title={info.title}
      checked={sections.some((s) => s.key === single.key && s.visible)}
      disabled={saveSections.isPending}
      onChange={(next) => toggle(single.key, next)}
    />
  );
  const saveButton = (
    <Button size="lg" onClick={save} disabled={!draft.dirty || draft.save.isPending}>
      {draft.save.isPending ? "Menyimpan…" : "Simpan"}
    </Button>
  );
  const alerts = (
    <>
      {saveError && !nameError && <Alert tone="error">{saveError.message}</Alert>}
      {saveSections.error && <Alert tone="error">{saveSections.error.message}</Alert>}
    </>
  );
  const form = section && (
    <div key={section} className="flex flex-col gap-4">
      {alerts}
      <SectionForm
        section={section}
        draft={draft}
        onFocus={setFocus}
        role={role}
        onRole={setRole}
        nameError={nameError}
        onToggle={toggle}
        toggling={saveSections.isPending}
        head={isMobile || !info ? undefined : { title: info.title, action: visibleSwitch }}
      />
    </div>
  );
  const dialogs = (
    <>
      <OrderDialog
        open={ordering}
        onClose={() => setOrdering(false)}
        sections={sections}
        busy={saveSections.isPending}
        onSave={(items) => saveSections.mutate({ items, message: "Urutan disimpan" })}
      />
      {viewing && (
        <PreviewScreen message={message} onClose={() => setViewing(false)}>
          {saveButton}
        </PreviewScreen>
      )}
    </>
  );

  if (isMobile) {
    if (!section || !info) {
      return (
        <div ref={page} className="contents">
          <PageHeader
            title="Isi undangan"
            actions={
              <>
                {draft.dirty ? (
                  saveButton
                ) : (
                  <Button variant="outline" asChild>
                    <a href="/" target="_blank" rel="noopener">
                      Buka undangan
                    </a>
                  </Button>
                )}
                <MoreMenu
                  items={[
                    {
                      label: "Atur urutan",
                      icon: <ArrowUpDown />,
                      onSelect: () => setOrdering(true),
                    },
                  ]}
                />
              </>
            }
          />
          <SectionRows draft={draft} sections={sections} />
          {dialogs}
        </div>
      );
    }
    return (
      <div ref={page} data-no-bottom-nav className="contents">
        <header className="flex min-h-11 items-center gap-1">
          <Link
            to="/admin/undangan"
            aria-label="Kembali ke Isi undangan"
            className="-ms-3 grid size-11 shrink-0 place-items-center"
          >
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-serif text-[1.625rem]">{info.title}</h1>
          {visibleSwitch}
        </header>
        {form}
        {/* Tempat untuk bilah tombol di dasar layar. */}
        <div aria-hidden className="h-20 shrink-0" />
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2.5 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&>*]:h-12 [&>*]:flex-1">
          <Button variant="outline" size="lg" onClick={() => setViewing(true)}>
            Lihat hasil
          </Button>
          {saveButton}
        </div>
        {dialogs}
      </div>
    );
  }

  return (
    <div ref={page} className="flex flex-col gap-3">
      <div className="sticky top-0 z-20 -mx-6 -my-1 bg-ground px-6 py-1">
        <PageHeader
          title="Isi undangan"
          actions={
            <>
              {draft.dirty && (
                <span className="me-2 text-sm text-muted-foreground">Belum disimpan</span>
              )}
              {!wide && (
                <Button variant="outline" size="lg" onClick={() => setViewing(true)}>
                  Lihat hasil
                </Button>
              )}
              <Button variant="outline" size="lg" asChild>
                <a href="/" target="_blank" rel="noopener">
                  Buka undangan
                </a>
              </Button>
              {saveButton}
            </>
          }
        />
      </div>
      <div className="grid grid-cols-[12.5rem_minmax(0,1fr)_auto] items-start gap-4">
        <nav aria-label="Bagian undangan" className={cn(SHEET, "sticky top-18 grid gap-0.5 p-2")}>
          {listedSections(sections).map((id) => {
            const hidden = isHidden(sections, id);
            return (
              <Link
                key={id}
                to="/admin/undangan/$bagian"
                params={{ bagian: id }}
                aria-current={id === section ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center justify-between gap-2 rounded-lg px-3 text-[0.9375rem] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  hidden && "text-muted-foreground",
                  id === section &&
                    "bg-accent font-semibold text-accent-foreground hover:bg-accent",
                )}
              >
                <span className="truncate">{SECTION_INFO[id].title}</span>
                {hidden && <span className="text-xs font-normal">Sembunyi</span>}
              </Link>
            );
          })}
          <Button
            variant="ghost"
            onClick={() => setOrdering(true)}
            className="justify-start px-3 text-[0.9375rem] font-normal"
          >
            Atur urutan
          </Button>
        </nav>
        {info && (
          <section aria-label={info.title} className="max-w-2xl">
            {form}
          </section>
        )}
        {wide && (
          <PreviewFrame
            message={message}
            className="sticky top-18 h-[min(calc(100dvh-6rem),42rem)] w-76 rounded-[0.875rem] border"
          />
        )}
      </div>
      {dialogs}
    </div>
  );
}

/** HP: semua bagian dengan jumlah isinya. */
function SectionRows({ draft, sections }: { draft: InvitationDraft; sections: Section[] }) {
  const messages = useQuery(guestbookQuery({ page: 1 })).data?.total;
  const count = (items: unknown[] | null | undefined, noun: string) =>
    items ? (items.length > 0 ? `${items.length} ${noun}` : "Belum ada") : undefined;
  const end: Partial<Record<InvitationSection, string | undefined>> = {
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
        {listedSections(sections).map((id) => (
          <FlatRow
            key={id}
            title={SECTION_INFO[id].title}
            end={
              <span className="font-normal text-muted-foreground">
                {isHidden(sections, id) ? "Disembunyikan" : end[id]}
              </span>
            }
            chevron
            to={`/admin/undangan/${id}`}
            className="min-h-14"
          />
        ))}
      </FlatList>
    </nav>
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
  children: React.ReactNode;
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
      className="fixed inset-0 z-40 flex flex-col bg-primary"
    >
      <PreviewFrame message={message} className="mx-auto min-h-0 w-full max-w-md flex-1" />
      <div className="border-t bg-background">
        <div className="mx-auto flex max-w-md gap-2.5 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&>*]:h-12 [&>*]:flex-1">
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
      <ol className="border-t">
        {rows.map((id, index) => {
          const { title } = SECTION_INFO[id];
          return (
            <li key={id} className="flex h-12 items-center border-b">
              <span className={cn("flex-1", isHidden(sections, id) && "text-muted-foreground")}>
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

/** Lebar elemen (px) sudah mencapai `width`? Mengikuti menu samping yang bisa diringkas. */
function useWiderThan(ref: React.RefObject<HTMLElement | null>, width: number): boolean {
  const [wide, setWide] = useState(false);
  // Elemennya baru ada setelah data dimuat, jadi dicari lagi setiap render sampai ketemu.
  const [element, setElement] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (ref.current !== element) setElement(ref.current);
  });
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(() => setWide(element.clientWidth >= width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, width]);
  return wide;
}
