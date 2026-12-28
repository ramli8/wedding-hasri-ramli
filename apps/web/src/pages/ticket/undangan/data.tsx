import { queryOptions } from "@tanstack/react-query";
import type {
  CoupleProfile,
  Faq,
  GalleryItem,
  GiftsResponse,
  InvitationEvent,
  InvitationResponse,
  InvitationTexts,
  MediaRef,
  SectionKey,
  StoryItem,
} from "@wedding/shared";
import {
  coupleShortName,
  hasWeddingStarted,
  isWeddingOver,
  mainEvent,
  resolveInvitationTexts,
} from "@wedding/shared";
import { createContext, useContext } from "react";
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

/**
 * Isi Tanda kasih yang boleh tampil: tidak kosong dan tidak disembunyikan admin. Dipakai bagiannya
 * sendiri dan susunan halaman, supaya bagian kosong tidak ikut mengambil giliran warna latar.
 */
export function isiKado(d: Undangan, gifts: GiftsResponse | undefined) {
  return {
    bank: d.visible("amplop") && !!gifts?.gifts.length,
    wish: d.visible("wishlist") && !!gifts?.wishes.length,
  };
}

export type Orang = {
  short: string;
  full: string;
  parents: string | null;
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
  cover: MediaRef | null;
  /** Foto pembuka pilihan admin; bila kosong foto galeri pertama (bukan foto sampul lagi), atau foto sampul. */
  opening: MediaRef | null;
  /** Foto penutup pilihan admin; bila kosong foto galeri terakhir, atau foto sampul. */
  closing: MediaRef | null;
  story: StoryItem[];
  storyInstagram: string | null;
  /** Foto profil di tautan Instagram cerita; bila kosong foto sampul. */
  storyIgPhoto: MediaRef | null;
  texts: InvitationTexts;
  /** Semua acara, urut waktu. */
  events: InvitationEvent[];
  /** Bagian yang tampil, sesuai urutan di admin (Susunan). */
  order: SectionKey[];
  gallery: GalleryItem[];
  faqs: Faq[];
  /** Acara utama: resepsi, atau acara terakhir. */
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

function orang(p: CoupleProfile | null, fallback: string | undefined, label: string): Orang {
  const short = coupleShortName(p, fallback) ?? label;
  return {
    short,
    full: p?.fullName ?? fallback ?? label,
    parents: p?.parents ?? null,
    instagram: p?.instagram ?? null,
    photo: p?.photo ?? null,
  };
}

export function toUndangan(r: InvitationResponse): Undangan {
  const bride = orang(r.couple.bride, r.names?.bride, "Mempelai wanita");
  const groom = orang(r.couple.groom, r.names?.groom, "Mempelai pria");
  const event = mainEvent(r.events);
  const hidden = new Set(r.sections.filter((s) => !s.visible).map((s) => s.key));
  return {
    bride,
    groom,
    names: `${bride.short} & ${groom.short}`,
    hasCouple: !!(r.couple.bride || r.couple.groom),
    cover: r.cover.photo,
    opening: r.openingPhoto ?? r.gallery[0]?.photo ?? r.cover.photo,
    closing: r.closingPhoto ?? r.gallery[r.gallery.length - 1]?.photo ?? r.cover.photo,
    story: r.story,
    storyInstagram: r.storyInstagram,
    storyIgPhoto: r.storyIgPhoto ?? r.cover.photo,
    texts: resolveInvitationTexts(r.texts),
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
