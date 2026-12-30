import {
  formatEventDate,
  hasClockTime,
  MOODBOARD_KIND_LABEL,
  MOODBOARD_KINDS,
  MOODBOARD_MATCH_LABEL,
  type Moodboard,
  type MoodboardPhoto,
  type MoodboardSection,
  noteLines,
} from "@wedding/shared";
import { type ReactNode, useEffect, useState } from "react";
import { HdImage } from "@/components/hd-image";
import { Panel } from "@/components/kit/panel";
import { safeHref } from "@/lib/safe-url";
import { cn } from "@/lib/utils";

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

/** Untuk vendor, di samping judul bagian: jam momennya dan seberapa mirip hasil yang diminta. */
const sectionMeta = (section: MoodboardSection) =>
  [section.time && `${section.time} WIB`, MOODBOARD_MATCH_LABEL[section.match].toLowerCase()]
    .filter(Boolean)
    .join(" · ");

/**
 * Moodboard yang dibuka vendor dari tautannya: sampul, judul, info acara, palet, lalu satu lembar
 * per bagian. Bagian yang masih kosong tidak ditampilkan.
 */
export function MoodboardView({ board }: { board: Moodboard }) {
  const groups = MOODBOARD_KINDS.map((kind) => ({
    kind,
    sections: board.sections.filter((s) => s.kind === kind && hasContent(s)),
  })).filter((g) => g.sections.length > 0);
  const dated = board.events.filter((e) => e.startsAt || e.venueName);

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4 px-4 pt-4">
      {board.cover && (
        <HdImage
          key={board.cover.id}
          media={board.cover}
          className="h-44 rounded-[1.75rem] sm:h-64"
          eager
        />
      )}
      <header className="grid gap-1 px-3">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance md:text-4xl">
          Moodboard{board.couple ? ` ${board.couple}` : ""}
        </h1>
        {board.concept && (
          <p className="max-w-prose text-base whitespace-pre-line text-muted-foreground">
            {board.concept}
          </p>
        )}
      </header>

      {(dated.length > 0 || board.colors.length > 0) && (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {dated.length > 0 && (
            <Panel title="Acara">
              {dated.map((event) => (
                <div key={event.id} className="px-3 py-2.5 text-base">
                  <p className="font-semibold">{event.name}</p>
                  {event.startsAt && (
                    <p className="tabular-nums">
                      {formatEventDate(event.startsAt)}
                      {hasClockTime(event.startsAt) && ` · ${clock(event.startsAt)} WIB`}
                    </p>
                  )}
                  {event.venueName && <p className="text-muted-foreground">{event.venueName}</p>}
                </div>
              ))}
            </Panel>
          )}
          {board.colors.length > 0 && (
            <Panel title="Warna">
              <Palette colors={board.colors} />
            </Panel>
          )}
        </div>
      )}

      {groups.length === 0 && <p className="text-muted-foreground">Moodboard belum diisi.</p>}

      {groups.map((group) => (
        <div key={group.kind} className="grid gap-4 pt-2">
          <h2 className="px-3 text-xl font-semibold tracking-[-0.015em]">
            {MOODBOARD_KIND_LABEL[group.kind]}
          </h2>
          {group.sections.map((section) => (
            <div
              key={section.id}
              id={`bagian-${section.id}`}
              className="scroll-mt-4 break-inside-avoid-page"
            >
              <Panel title={section.title} count={sectionMeta(section)} padded>
                <SectionContent section={section} />
              </Panel>
            </div>
          ))}
        </div>
      ))}

      <SectionMarkers sections={groups.flatMap((g) => g.sections)} />
    </div>
  );
}

/** Warna satu per baris: contoh, nama, dan kodenya. `onColor` membuka ubahannya (admin). */
export function Palette({
  colors,
  onColor,
}: {
  colors: Moodboard["colors"];
  onColor?: (id: string) => void;
}) {
  return (
    <ul>
      {colors.map((color) => {
        const row = (
          <>
            <span
              aria-hidden
              className="size-11 shrink-0 rounded-xl border"
              style={{ background: color.hex }}
            />
            <span className="min-w-0 flex-1 text-start text-base font-semibold">{color.name}</span>
            <span className="text-[0.9375rem] text-muted-foreground tabular-nums">{color.hex}</span>
          </>
        );
        const className = "flex min-h-14 w-full items-center gap-3 rounded-[1.125rem] px-3";
        return (
          <li key={color.id} className="relative">
            {onColor ? (
              <button
                type="button"
                aria-label={`Ubah warna ${color.name}`}
                onClick={() => onColor(color.id)}
                className={cn(
                  className,
                  "outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                )}
              >
                {row}
              </button>
            ) : (
              <div className={className}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Isi satu bagian: foto, catatan, lagu, lalu sumbernya. */
export function SectionContent({
  section,
  photoActions,
}: {
  section: MoodboardSection;
  /** Menu di pojok satu foto (admin). */
  photoActions?: (photo: MoodboardPhoto, index: number) => ReactNode;
}) {
  const notes = noteLines(section.notes);
  const sources = (section.sources ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  return (
    <>
      {section.photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {section.photos.map((photo, index) => (
            <figure key={photo.id} className="relative min-w-0">
              <a href={photo.photo.large} target="_blank" rel="noopener" className="block">
                <HdImage
                  key={photo.photo.id}
                  media={photo.photo}
                  className="aspect-[4/5] w-full rounded-2xl"
                />
              </a>
              {photoActions && (
                <div className="absolute top-1.5 right-1.5 rounded-full bg-background/90 print:hidden">
                  {photoActions(photo, index)}
                </div>
              )}
            </figure>
          ))}
        </div>
      )}
      {notes.length === 1 && <p className="max-w-prose text-base">{notes[0]}</p>}
      {notes.length > 1 && (
        <ol className="max-w-prose list-decimal space-y-1 ps-5 text-base">
          {notes.map((note, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: butir catatan boleh kembar
            <li key={i}>{note}</li>
          ))}
        </ol>
      )}
      {section.songTitle && (
        <p className="text-base">
          Lagu: <span className="font-semibold">{section.songTitle}</span>
          {section.songArtist && ` · ${section.songArtist}`}
          {section.songPart && (
            <span className="block text-muted-foreground">{section.songPart}</span>
          )}
        </p>
      )}
      {sources.length > 0 && (
        <ul className="space-y-0.5 text-[0.9375rem] text-muted-foreground">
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
    </>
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
