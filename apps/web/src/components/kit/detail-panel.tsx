import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, Pencil } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/kit/button";
import { Panel } from "@/components/kit/panel";
import { type MoreItem, MoreMenu } from "@/components/more-menu";
import { cn } from "@/lib/utils";

/** Tempat panel rincian di samping lembar halaman (app-layout.tsx). */
export const DETAIL_SLOT_ID = "panel-rincian";

const wide = () => window.matchMedia("(min-width: 1180px)");
/** Cukup lebar untuk daftar dan rinciannya berdampingan? Di bawahnya rincian selayar penuh. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = wide();
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => wide().matches,
  );
}

/**
 * Baris yang rinciannya tampil. Di layar lebar panelnya selalu terisi: tanpa pilihan, baris pertama.
 * Baris pertama itu diingat, supaya panelnya tidak berpindah ke baris lain saat urutan atau isi
 * daftarnya berubah. Di HP kosong sampai sebuah baris diketuk.
 */
export function useDetail<T>(
  items: readonly T[],
  idOf: (item: T) => string,
  {
    ready = true,
    pool = items,
    keep = false,
    value,
    onChange,
  }: {
    /** `false` selama isi daftarnya masih milik saringan sebelumnya. */
    ready?: boolean;
    /** Seluruh baris, bila `items` sudah disaring tab: baris yang keluar dari tabnya tetap tampil. */
    pool?: readonly T[];
    /** Baris yang dibuka tetap tampil walau sudah tergeser dari daftar, mis. daftar "terbaru". */
    keep?: boolean;
    /** Diisi bila pilihannya disimpan di alamat halaman. */
    value?: string | null;
    onChange?: (id: string | null) => void;
  } = {},
) {
  const [own, setOwn] = useState<string | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const isWide = useWide();
  const chosen = onChange ? (value ?? null) : own;
  const set = onChange ?? setOwn;
  const top = items[0];
  const topId = ready && top ? idOf(top) : null;
  useEffect(() => {
    if (first === null && topId !== null) setFirst(topId);
  }, [first, topId]);
  const id = chosen ?? (isWide ? first : null);
  const opened = useRef<T | null>(null);
  const found = pool.find((entry) => idOf(entry) === id);
  if (found) opened.current = found;
  const kept = keep && chosen !== null && opened.current && idOf(opened.current) === chosen;
  const item = found ?? (kept ? opened.current : isWide ? top : null) ?? null;
  return {
    item,
    id,
    /** Baris yang ditandai di daftar; di HP rinciannya menutup daftar, jadi tidak perlu ditandai. */
    markedId: isWide ? (item ? idOf(item) : id) : null,
    open: set,
    close: () => set(null),
    /** Kembali ke baris pertama, mis. setelah tabnya berganti. */
    reset: () => {
      set(null);
      setFirst(null);
    },
  };
}

/**
 * Rincian satu baris: nama, isinya, dan tombol aksinya di dasar. Di laptop panel putih di samping
 * daftar; di HP dan tablet halaman penuh dengan tombol kembali.
 */
export function DetailPanel({
  open,
  onClose,
  title,
  note,
  onEdit,
  more = [],
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  note?: ReactNode;
  onEdit?: () => void;
  more?: (MoreItem | false)[];
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const isWide = useWide();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(DETAIL_SLOT_ID)), []);

  const tools = (
    <div className="flex shrink-0 items-center gap-1.5">
      {onEdit && (
        <Button variant="outline" size="icon" aria-label="Ubah" onClick={onEdit}>
          <Pencil aria-hidden />
        </Button>
      )}
      <MoreMenu items={more} />
    </div>
  );

  if (isWide) {
    if (!open || !slot) return null;
    return createPortal(
      <aside
        aria-label={title}
        className="sticky top-3 flex h-[calc(100svh-1.5rem)] flex-col gap-6 overflow-y-auto rounded-(--radius-sheet) bg-card p-6 ps-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid min-w-0 gap-0.5">
            <h2 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.015em] break-words">
              {title}
            </h2>
            {note && <p className="text-[0.9375rem] text-muted-foreground">{note}</p>}
          </div>
          {tools}
        </div>
        {children}
        {footer && <div className="mt-auto grid gap-2 pt-2">{footer}</div>}
      </aside>,
      slot,
    );
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          data-slot="detail-content"
          // Mengetuk notifikasi (tombol "Urungkan") bukan ketukan di luar.
          onInteractOutside={(event) => {
            if ((event.target as Element | null)?.closest("[data-toaster]")) event.preventDefault();
          }}
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-ground px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-right-8"
        >
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-3 **:data-[slot=button]:bg-card">
              <DialogPrimitive.Close asChild>
                <Button variant="outline" size="icon" aria-label="Kembali">
                  <ArrowLeft aria-hidden />
                </Button>
              </DialogPrimitive.Close>
              {tools}
            </div>
            <div className="px-3 pb-1">
              <DialogPrimitive.Title className="text-[1.75rem] leading-tight font-semibold tracking-[-0.022em] break-words">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                className={cn("text-base text-muted-foreground", !note && "sr-only")}
              >
                {note ?? title}
              </DialogPrimitive.Description>
            </div>
            <div className="grid gap-6 rounded-[1.75rem] bg-card p-5">{children}</div>
            {footer && (
              <div className="sticky bottom-0 mt-auto grid gap-2 bg-ground pt-2 **:data-[slot=button]:data-[variant=outline]:bg-card pb-[max(1rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * Isi pendamping halaman (pratinjau pesan, palet warna): di layar lebar lembar putih di samping, di
 * bawahnya lembar biasa di tempatnya sendiri.
 */
export function SidePanel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const isWide = useWide();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(DETAIL_SLOT_ID)), []);
  if (!isWide)
    return (
      <Panel title={title} action={action} padded>
        {children}
      </Panel>
    );
  if (!slot) return null;
  return createPortal(
    <aside
      aria-label={title}
      className="sticky top-3 flex h-[calc(100svh-1.5rem)] flex-col gap-5 overflow-y-auto rounded-(--radius-sheet) bg-card p-6 ps-7"
    >
      <div className="flex min-h-10.5 items-center justify-between gap-3">
        <h2 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.015em]">{title}</h2>
        {action}
      </div>
      {children}
    </aside>,
    slot,
  );
}

/** Judul kelompok di dalam rincian, mis. "Pembayaran". */
export function DetailGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-1">
      <h3 className="text-[1.0625rem] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Daftar "label: nilai"; baris tanpa nilai tidak tampil. */
export function DetailRows({ rows }: { rows: [string, ReactNode][] }) {
  const shown = rows.filter(([, value]) => value);
  if (shown.length === 0) return null;
  return (
    <dl className="grid">
      {shown.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2 text-[0.9375rem]">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd className="min-w-0 text-end font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Catatan bebas di dasar rincian; kosong = tidak tampil. */
export function DetailNote({ children }: { children: string | null | undefined }) {
  if (!children) return null;
  return (
    <DetailGroup title="Catatan">
      <p className="py-1 text-base leading-relaxed whitespace-pre-wrap">{children}</p>
    </DetailGroup>
  );
}

/** Batang kemajuan: hijau untuk yang sudah dibayar, datang, atau selesai. */
export function Progress({ value, className }: { value: number; className?: string }) {
  const part = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div aria-hidden className={cn("h-2.5 overflow-clip rounded-full bg-track", className)}>
      {part > 0 && (
        <div
          className="h-full min-w-2.5 rounded-full bg-leaf"
          style={{ width: `${part * 100}%` }}
        />
      )}
    </div>
  );
}
