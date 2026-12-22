import { queryOptions } from "@tanstack/react-query";
import type {
  CoupleProfile,
  Faq,
  GalleryItem,
  InvitationEvent,
  InvitationResponse,
  InvitationTexts,
  Live,
  MediaRef,
  SectionKey,
  StoryItem,
} from "@wedding/shared";
import { hasWeddingStarted, isWeddingOver, resolveInvitationTexts } from "@wedding/shared";
import { createContext, Fragment, type ReactNode, useContext } from "react";
import { publicApi } from "../../../lib/public-api.js";

/**
 * Isi halaman undangan dari database (diisi lewat menu admin "Undangan"). Bagian yang belum diisi
 * tidak tampil; foto yang belum diunggah memakai foto contoh (atau gambar SVG pengganti).
 */

export const invitationQuery = queryOptions({
  queryKey: ["public", "invitation"],
  queryFn: () => publicApi.invitation(),
  staleTime: 30_000,
});

export const giftsQuery = (code: string) =>
  queryOptions({
    queryKey: ["public", "gifts", code],
    queryFn: () => publicApi.gifts(code),
    enabled: !!code,
  });

export const claimsQuery = (code: string) =>
  queryOptions({
    queryKey: ["public", "claims", code],
    queryFn: () => publicApi.claims(code),
    enabled: !!code,
  });

export type Orang = {
  short: string;
  full: string;
  parents: string | null;
  bio: string | null;
  instagram: string | null;
  photo: MediaRef | null;
};

export type Undangan = {
  bride: Orang;
  groom: Orang;
  /** "Hasri & Ramli". */
  names: string;
  /** Profil mempelai sudah diisi (minimal satu). */
  hasCouple: boolean;
  greeting: string | null;
  cover: MediaRef | null;
  /** Foto penutup pilihan admin; bila kosong foto galeri terakhir, atau foto sampul. */
  closing: MediaRef | null;
  story: StoryItem[];
  storyInstagram: string | null;
  /** Foto profil di tautan Instagram cerita; bila kosong foto sampul. */
  storyIgPhoto: MediaRef | null;
  texts: InvitationTexts;
  live: Live | null;
  /** Semua acara, urut waktu. */
  events: InvitationEvent[];
  /** Bagian yang tampil, sesuai urutan di admin (Susunan). */
  order: SectionKey[];
  gallery: GalleryItem[];
  faqs: Faq[];
  /** Acara utama (dilingkari di kalender): resepsi, atau acara terakhir. */
  event: InvitationEvent | null;
  /** Hari acara pertama sudah tiba (WIB): tamu bisa mengirim foto. */
  mulai: boolean;
  /** Semua acara sudah lewat harinya (WIB): RSVP dan tiket berganti ucapan terima kasih. */
  usai: boolean;
  /** Musik latar, diputar setelah sampul dibuka. */
  musicUrl: string | null;
  /** Waktu acara utama (ISO), untuk tanggal di sampul dan pembuka. */
  date: string | null;
  visible: (key: SectionKey) => boolean;
};

const firstWord = (s: string) => s.trim().split(/\s+/)[0] ?? s;

function orang(p: CoupleProfile | null, fallback: string | undefined, label: string): Orang {
  const short = p?.nickname || (p ? firstWord(p.fullName) : fallback) || label;
  return {
    short,
    full: p?.fullName ?? fallback ?? label,
    parents: p?.parents ?? null,
    bio: p?.bio ?? null,
    instagram: p?.instagram ?? null,
    photo: p?.photo ?? null,
  };
}

export function toUndangan(r: InvitationResponse): Undangan {
  const bride = orang(r.couple.bride, r.names?.bride, "Mempelai wanita");
  const groom = orang(r.couple.groom, r.names?.groom, "Mempelai pria");
  const event =
    r.events.find((e) => /resepsi/i.test(e.name)) ?? r.events[r.events.length - 1] ?? null;
  const hidden = new Set(r.sections.filter((s) => !s.visible).map((s) => s.key));
  return {
    bride,
    groom,
    names: `${bride.short} & ${groom.short}`,
    hasCouple: !!(r.couple.bride || r.couple.groom),
    greeting: r.cover.greeting,
    cover: r.cover.photo,
    closing: r.closingPhoto ?? r.gallery[r.gallery.length - 1]?.photo ?? r.cover.photo,
    story: r.story,
    storyInstagram: r.storyInstagram,
    storyIgPhoto: r.storyIgPhoto ?? r.cover.photo,
    texts: resolveInvitationTexts(r.texts),
    live: r.live,
    events: r.events,
    order: r.sections.filter((s) => s.visible).map((s) => s.key),
    gallery: r.gallery,
    faqs: r.faqs,
    event,
    mulai: hasWeddingStarted(r.events),
    usai: isWeddingOver(r.events),
    musicUrl: r.musicUrl,
    date: event?.startsAt ?? r.eventDate,
    visible: (key) => !hidden.has(key),
  };
}

export const DataCtx = createContext<Undangan | null>(null);

export function useUndangan(): Undangan {
  const d = useContext(DataCtx);
  if (!d) throw new Error("useUndangan di luar DataCtx");
  return d;
}

// --- Tanggal dalam WIB ----------------------------------------------------------------------------

const TZ = "Asia/Jakarta";

/** Bagian tanggal di WIB: hari (nama), tanggal, bulan (1–12, nama), tahun. */
export function wib(iso: string) {
  const d = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("id-ID", { timeZone: TZ, ...o }).format(d);
  return {
    weekday: part({ weekday: "long" }),
    day: Number(part({ day: "numeric" })),
    month: Number(part({ month: "numeric" })),
    monthName: part({ month: "long" }),
    year: Number(part({ year: "numeric" })),
    time: part({ hour: "2-digit", minute: "2-digit", hour12: false }).replace(":", "."),
  };
}

/** "Jumat, 21 Mei 2027". */
export function longDate(iso: string) {
  const w = wib(iso);
  return `${w.weekday}, ${w.day} ${w.monthName} ${w.year}`;
}

/** "21.05.2027". */
export function dotDate(iso: string) {
  const w = wib(iso);
  const [dd, mm] = [w.day, w.month].map((n) => String(n).padStart(2, "0"));
  return `${dd}.${mm}.${w.year}`;
}

/** Judul dengan kata miring: "Cerita *kami*" menjadi Cerita <em>kami</em>. */
export function Judul({ text }: { text: string }): ReactNode {
  return text.split(/\*([^*]+)\*/).map((part, i) =>
    // biome-ignore lint/suspicious/noArrayIndexKey: potongan teks tetap urutannya
    i % 2 ? <em key={i}>{part}</em> : <Fragment key={i}>{part}</Fragment>,
  );
}
