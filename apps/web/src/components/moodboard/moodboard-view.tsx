import {
  formatEventDate,
  hasClockTime,
  type MediaRef,
  MOODBOARD_KIND_LABEL,
  MOODBOARD_KINDS,
  MOODBOARD_MATCH_LABEL,
  type Moodboard,
  type MoodboardPhoto,
  type MoodboardSection,
  noteLines,
} from "@wedding/shared";
import { Lightbulb, Music } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { safeHref } from "@/lib/safe-url";
import { cn } from "@/lib/utils";

/**
 * Foto HD yang terasa cepat: `thumb` (beberapa KB) tampil buram lebih dulu, lalu `large` asli
 * memudar masuk setelah selesai diunduh. Resolusi foto tidak pernah diturunkan.
 */
function HdImage({
  media,
  className,
  eager,
}: {
  media: MediaRef;
  className?: string;
  eager?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // Foto yang sudah ada di cache bisa selesai sebelum onLoad terpasang. Pemanggil memberi `key`
  // per foto, jadi ganti foto = komponen baru.
  useEffect(() => {
    setLoaded(!!ref.current?.complete && ref.current.naturalWidth > 0);
  }, []);
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {!loaded && (
        <img
          src={media.thumb}
          alt=""
          aria-hidden
          className="absolute inset-0 size-full scale-110 object-cover blur-md"
        />
      )}
      <img
        ref={ref}
        src={media.large}
        alt=""
        width={media.width}
        height={media.height}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={cn(
          "relative size-full object-cover transition-opacity duration-500",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}

/** Tombol dan isian tambahan untuk halaman admin; tanpa ini tampilan baca-saja (vendor). */
export type MoodboardSlots = {
  /** Di bawah judul: tombol ubah konsep dan sampul. */
  concept?: ReactNode;
  /** Setelah kotak-kotak warna. */
  palette?: ReactNode;
  /** Diklik untuk mengubah satu warna. */
  onColor?: (id: string) => void;
  /** Di ujung pita judul bagian (menu bagian). */
  sectionActions?: (section: MoodboardSection, index: number, count: number) => ReactNode;
  /** Pembungkus kisi foto satu bagian (mis. tempat menjatuhkan berkas). */
  photosWrapper?: (section: MoodboardSection, children: ReactNode) => ReactNode;
  /** Ubin terakhir kisi foto (tambah foto). */
  addPhoto?: (section: MoodboardSection) => ReactNode;
  /** Tombol tambah catatan di bagian yang belum punya catatan. */
  addNote?: (section: MoodboardSection) => ReactNode;
  /** Menu di pojok satu foto. */
  photoActions?: (photo: MoodboardPhoto, index: number, section: MoodboardSection) => ReactNode;
  /** Di bawah semua bagian. */
  footer?: ReactNode;
};

const clock = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(iso))
    .replace(":", ".");

const hasContent = (s: MoodboardSection) =>
  s.photos.length > 0 || !!s.notes || !!s.songTitle || !!s.sources;

/**
 * Moodboard sebagai satu halaman panjang yang tinggal digulir (ala Notion): sampul, judul, info
 * acara, palet, lalu bagian "Gaya" dan "Momen". Setiap bagian: pita judul, foto di kiri dan
 * catatan di kanan (selalu sama, supaya konsisten). Vendor tidak melihat bagian yang masih kosong.
 */
export function MoodboardView({ board, slots }: { board: Moodboard; slots?: MoodboardSlots }) {
  const admin = !!slots;
  const groups = MOODBOARD_KINDS.map((kind) => ({
    kind,
    sections: board.sections.filter((s) => s.kind === kind && (admin || hasContent(s))),
  })).filter((g) => g.sections.length > 0);
  const all = groups.flatMap((g) => g.sections);
  const dated = board.events.filter((e) => e.startsAt || e.venueName);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div
        className={cn(
          "relative h-40 overflow-hidden rounded-b-xl bg-muted sm:h-56",
          !board.cover && "bg-gradient-to-br from-muted via-background to-muted",
        )}
      >
        {board.cover && (
          <HdImage key={board.cover.id} media={board.cover} className="size-full" eager />
        )}
      </div>

      <header className="relative -mt-8 flex flex-col gap-2 px-1">
        <span className="grid size-16 place-items-center rounded-2xl border bg-background text-xl font-bold tracking-tight shadow-xs">
          {initials(board.couple)}
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Moodboard{board.couple ? ` ${board.couple}` : ""}
        </h1>
        {board.concept && (
          <p className="max-w-prose whitespace-pre-line text-muted-foreground">{board.concept}</p>
        )}
        {slots?.concept}
      </header>

      {(dated.length > 0 || board.colors.length > 0 || slots?.palette) && (
        <div className="mt-6 grid gap-4 px-1 sm:grid-cols-2">
          {dated.length > 0 && (
            <dl className="overflow-hidden rounded-xl border text-sm">
              {dated.map((event) => (
                <div
                  key={event.id}
                  className="grid grid-cols-[6.5rem_1fr] gap-2 border-b px-3 py-2 last:border-b-0"
                >
                  <dt className="font-medium text-muted-foreground">{event.name}</dt>
                  <dd className="min-w-0">
                    {event.startsAt && (
                      <span className="block tabular-nums">
                        {formatEventDate(event.startsAt)}
                        {hasClockTime(event.startsAt) && ` · ${clock(event.startsAt)} WIB`}
                      </span>
                    )}
                    {event.venueName && (
                      <span className="block text-muted-foreground">{event.venueName}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {(board.colors.length > 0 || slots?.palette) && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                {board.colors.map((color) => {
                  const body = (
                    <>
                      <span className="block h-12" style={{ background: color.hex }} />
                      <span className="block px-2 py-1.5 text-start text-xs leading-tight">
                        {color.name}
                        <span className="block text-muted-foreground tabular-nums">
                          {color.hex}
                        </span>
                      </span>
                    </>
                  );
                  const cls = "min-w-16 flex-1 overflow-hidden rounded-lg border";
                  return slots?.onColor ? (
                    <button
                      key={color.id}
                      type="button"
                      className={cn(cls, "hover:ring-2 hover:ring-ring")}
                      aria-label={`Ubah warna ${color.name}`}
                      onClick={() => slots.onColor?.(color.id)}
                    >
                      {body}
                    </button>
                  ) : (
                    <div key={color.id} className={cls}>
                      {body}
                    </div>
                  );
                })}
              </div>
              {slots?.palette}
            </div>
          )}
        </div>
      )}

      {groups.length === 0 && !admin && (
        <p className="mt-10 px-1 text-muted-foreground">Moodboard belum diisi.</p>
      )}

      {groups.map((group) => (
        <div key={group.kind} className="px-1">
          <p className="mt-10 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {MOODBOARD_KIND_LABEL[group.kind]}
          </p>
          {group.sections.map((section, index) => (
            <SectionBlock
              key={section.id}
              section={section}
              actions={slots?.sectionActions?.(section, index, group.sections.length)}
              slots={slots}
            />
          ))}
        </div>
      ))}

      {slots?.footer}
      <SectionMarkers sections={all} />
    </div>
  );
}

function initials(couple: string) {
  const parts = couple
    .split(/\s*(?:&|dan)\s*/i)
    .map((p) => p.trim()[0])
    .filter(Boolean);
  return parts.length >= 2 ? `${parts[0]}&${parts[1]}` : (parts[0] ?? "♥");
}

function SectionBlock({
  section,
  actions,
  slots,
}: {
  section: MoodboardSection;
  actions: ReactNode;
  slots?: MoodboardSlots;
}) {
  const notes = noteLines(section.notes);
  const sources = (section.sources ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const count = section.photos.length + (slots?.addPhoto ? 1 : 0);
  const cols = count === 3 || count >= 6 ? "grid-cols-3" : "grid-cols-2";

  const grid = (
    <div className={cn("grid gap-2", cols)}>
      {section.photos.map((photo, index) => (
        <figure key={photo.id} className="relative min-w-0">
          <a href={photo.photo.large} target="_blank" rel="noopener" className="block">
            <HdImage
              key={photo.photo.id}
              media={photo.photo}
              className="aspect-[4/5] w-full rounded-md"
            />
          </a>
          {slots?.photoActions && (
            <div className="absolute top-1 right-1 rounded-md bg-background/90 print:hidden">
              {slots.photoActions(photo, index, section)}
            </div>
          )}
        </figure>
      ))}
      {slots?.addPhoto?.(section)}
    </div>
  );

  const showPhotos = section.photos.length > 0 || !!slots?.addPhoto;
  const noteButton = notes.length === 0 ? slots?.addNote?.(section) : null;
  const showText = notes.length > 0 || !!section.songTitle || sources.length > 0 || !!noteButton;

  return (
    <section id={`bagian-${section.id}`} className="mt-5 scroll-mt-20 break-inside-avoid-page">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted px-3 py-1.5">
        <h2 className="text-lg font-semibold tracking-tight">{section.title}</h2>
        {section.time && (
          <span className="text-sm text-muted-foreground tabular-nums">{section.time} WIB</span>
        )}
        <span
          className={cn(
            "ms-auto rounded-full border bg-background px-2 py-0.5 text-xs",
            section.match === "mirip" ? "text-warning" : "text-success",
          )}
        >
          {MOODBOARD_MATCH_LABEL[section.match]}
        </span>
        {actions && <div className="-me-1.5 print:hidden">{actions}</div>}
      </div>

      {(showPhotos || showText) && (
        <div
          className={cn(
            "mt-3 grid items-start gap-4",
            showPhotos && showText && "md:grid-cols-[1.25fr_1fr]",
          )}
        >
          {showPhotos && (
            <div className="min-w-0">
              {slots?.photosWrapper ? slots.photosWrapper(section, grid) : grid}
            </div>
          )}
          {showText && (
            <div className="flex min-w-0 flex-col gap-2">
              {noteButton}
              {notes.length > 0 && (
                <div className="flex gap-2.5 rounded-xl border bg-muted/40 p-3 text-sm">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  {notes.length === 1 ? (
                    <p>{notes[0]}</p>
                  ) : (
                    <ol className="list-decimal space-y-1 ps-4">
                      {notes.map((note, i) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: butir catatan boleh kembar
                        <li key={i}>{note}</li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
              {section.songTitle && (
                <div className="flex gap-2.5 rounded-xl border border-dashed p-3 text-sm">
                  <Music className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <p>
                    <span className="font-medium">{section.songTitle}</span>
                    {section.songArtist && ` · ${section.songArtist}`}
                    {section.songPart && (
                      <span className="block text-muted-foreground">{section.songPart}</span>
                    )}
                  </p>
                </div>
              )}
              {sources.length > 0 && (
                <ul className="space-y-0.5 text-xs text-muted-foreground">
                  {sources.map((source, i) => {
                    const href = safeHref(source);
                    return (
                      // biome-ignore lint/suspicious/noArrayIndexKey: sumber boleh kembar
                      <li key={i} className="break-all">
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-2"
                          >
                            {source}
                          </a>
                        ) : (
                          source
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Garis-garis penanda posisi di kanan layar lebar; yang sedang dibaca ditebalkan. */
function SectionMarkers({ sections }: { sections: MoodboardSection[] }) {
  const [active, setActive] = useState<string | null>(null);
  const ids = sections.map((s) => s.id).join(",");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id.replace("bagian-", ""));
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const id of ids.split(",")) {
      const el = id && document.getElementById(`bagian-${id}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids]);

  if (sections.length < 2) return null;
  return (
    <nav
      aria-label="Loncat ke bagian"
      className="group fixed top-1/2 right-4 z-10 hidden -translate-y-1/2 flex-col gap-2 xl:flex print:hidden"
    >
      {sections.map((s) => (
        <a
          key={s.id}
          href={`#bagian-${s.id}`}
          className="relative flex h-2 items-center justify-end"
          aria-current={active === s.id ? "location" : undefined}
        >
          <span
            className={cn(
              "h-0.5 rounded bg-border transition-all",
              active === s.id ? "w-5 bg-foreground" : "w-3.5",
            )}
          />
          <span className="pointer-events-none absolute right-7 rounded-md border bg-background px-2 py-0.5 text-xs whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100">
            {s.title}
          </span>
        </a>
      ))}
    </nav>
  );
}
