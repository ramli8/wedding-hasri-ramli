import type { InvitationTextKey, SectionKey } from "@wedding/shared";

export const INVITATION_SECTIONS = [
  "sampul",
  "mempelai",
  "cerita",
  "galeri",
  "acara",
  "rsvp",
  "foto",
  "kasih",
  "faq",
  "ucapan",
  "penutup",
  "musik",
] as const;
export type InvitationSection = (typeof INVITATION_SECTIONS)[number];

export const isInvitationSection = (value: unknown): value is InvitationSection =>
  (INVITATION_SECTIONS as readonly unknown[]).includes(value);

type SectionInfo = {
  title: string;
  /** Kata lain untuk pencarian, termasuk nama menu sebelum 29 Des 2026. */
  keywords: string;
  /** Bagian undangan yang bisa disembunyikan; Tanda kasih terdiri dari dua. */
  parts: { key: SectionKey; label: string; short?: string }[];
  /** Teks tetap yang diubah di bagian ini. */
  texts: { key: InvitationTextKey; label: string }[];
};

/** Bagian-bagian halaman Isi undangan, urut seperti di undangan bawaan. */
export const SECTION_INFO: Record<InvitationSection, SectionInfo> = {
  sampul: {
    title: "Sampul",
    keywords: "pembuka foto depan salam susunan teks",
    parts: [],
    texts: [
      { key: "sampulLabel", label: "Label sampul" },
      { key: "sampulKepada", label: "Sapaan tamu" },
      { key: "pembukaSalam", label: "Salam pembuka" },
      { key: "pembukaKalimat", label: "Kalimat pembuka" },
    ],
  },
  mempelai: {
    title: "Mempelai",
    keywords: "pengantin nama orang tua potret",
    parts: [{ key: "mempelai", label: "Tampil di undangan" }],
    texts: [
      { key: "mempelaiWanita", label: "Sebutan mempelai wanita" },
      { key: "mempelaiPria", label: "Sebutan mempelai pria" },
    ],
  },
  cerita: {
    title: "Cerita kami",
    keywords: "story garis waktu instagram",
    parts: [{ key: "cerita", label: "Tampil di undangan" }],
    texts: [
      { key: "ceritaJudul", label: "Judul" },
      { key: "ceritaInstagram", label: "Teks tautan Instagram" },
    ],
  },
  galeri: {
    title: "Galeri",
    keywords: "foto potret kami album",
    parts: [{ key: "galeri", label: "Tampil di undangan" }],
    texts: [{ key: "galeriJudul", label: "Judul" }],
  },
  acara: {
    title: "Waktu dan tempat",
    keywords: "acara jadwal lokasi peta",
    parts: [{ key: "acara", label: "Tampil di undangan" }],
    texts: [{ key: "acaraJudul", label: "Judul" }],
  },
  rsvp: {
    title: "Konfirmasi kehadiran",
    keywords: "rsvp tiket setelah acara",
    parts: [{ key: "rsvp", label: "Tampil di undangan" }],
    texts: [
      { key: "rsvpJudul", label: "Judul" },
      { key: "usaiJudul", label: "Judul setelah acara" },
      { key: "usaiTeks", label: "Teks setelah acara" },
    ],
  },
  foto: {
    title: "Foto dari tamu",
    keywords: "unggah kiriman",
    parts: [{ key: "foto", label: "Tampil di undangan" }],
    texts: [
      { key: "fotoJudul", label: "Judul" },
      { key: "fotoPengantar", label: "Pengantar" },
    ],
  },
  kasih: {
    title: "Tanda kasih",
    keywords: "amplop rekening bank gopay qris wishlist kado hadiah alamat",
    parts: [
      { key: "amplop", label: "Rekening tampil di undangan", short: "Rekening" },
      { key: "wishlist", label: "Daftar kado tampil di undangan", short: "Daftar kado" },
    ],
    texts: [
      { key: "kadoJudul", label: "Judul" },
      { key: "kadoPengantar", label: "Pengantar" },
      { key: "kadoAmplop", label: "Tombol amplop" },
      { key: "kadoWishlist", label: "Tombol daftar kado" },
    ],
  },
  faq: {
    title: "Tanya jawab",
    keywords: "faq informasi pertanyaan",
    parts: [{ key: "faq", label: "Tampil di undangan" }],
    texts: [
      { key: "infoJudul", label: "Judul" },
      { key: "infoPengantar", label: "Pengantar" },
    ],
  },
  ucapan: {
    title: "Ucapan",
    keywords: "buku tamu doa komentar",
    parts: [{ key: "ucapan", label: "Tampil di undangan" }],
    texts: [{ key: "ucapanJudul", label: "Judul" }],
  },
  penutup: {
    title: "Penutup",
    keywords: "terima kasih foto akhir",
    parts: [],
    texts: [
      { key: "penutupJudul", label: "Judul" },
      { key: "penutupTeks", label: "Teks" },
      { key: "penutupSalam", label: "Salam" },
      { key: "penutupUsai", label: "Teks setelah acara" },
    ],
  },
  musik: { title: "Musik", keywords: "lagu latar suara", parts: [], texts: [] },
};
