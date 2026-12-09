import { z } from "zod";

/**
 * Teks tetap halaman undangan yang bisa diganti admin (tab Teks). Kosong = teks bawaan di bawah.
 * Pada judul, kata di antara *bintang* dicetak miring (huruf sambung aksen), mis. "Cerita *kami*".
 * `ayat`: satu frasa per baris; baris terakhir ditulis tangan.
 */
export const INVITATION_TEXT_DEFAULTS = {
  sampulLabel: "Undangan pernikahan",
  sampulKepada: "Kepada Yth.",
  pembukaLabel: "Dengan memohon rahmat Allah SWT",
  ayat: [
    "Dan di antara tanda-tanda kekuasaan-Nya",
    "ialah Dia menciptakan untukmu pasangan hidup",
    "dari jenismu sendiri, supaya kamu merasa tenteram kepadanya,",
    "dan dijadikan-Nya di antaramu rasa",
    "kasih dan sayang.",
  ].join("\n"),
  ayatSumber: "QS. Ar-Rum : 21",
  mempelaiLabel: "Mempelai",
  mempelaiJudul: "Kami yang *berbahagia*",
  mempelaiWanita: "Mempelai wanita",
  mempelaiPria: "Mempelai pria",
  ceritaJudul: "Cerita *kami*",
  ceritaInstagram: "Kisah lengkap kami di Instagram",
  galeriLabel: "Galeri",
  galeriJudul: "Potret *kami*",
  acaraJudul: "Waktu & *tempat*",
  siaranLabel: "Siaran langsung",
  siaranJudul: "Ikut *menyaksikan*",
  siaranTombol: "Tonton siaran",
  rsvpLabel: "Konfirmasi kehadiran",
  rsvpJudul: "Anda *datang?*",
  kadoLabel: "Tanda kasih",
  kadoJudul: "Hadiah & *doa*",
  kadoPengantar:
    "Doa restu Anda sudah lebih dari cukup. Bila ingin memberi tanda kasih, ada dua cara.",
  kadoAmplop: "Amplop digital",
  kadoWishlist: "Wishlist",
  infoLabel: "Informasi",
  infoJudul: "Perlu *diketahui*",
  infoPengantar:
    "Ada pertanyaan lain? Hubungi keluarga kami lewat pesan yang mengantar undangan ini.",
  ucapanLabel: "Ucapan & doa",
  ucapanJudul: "Kata-kata *baik*",
  penutupJudul: "Terima kasih",
  penutupTeks: "Merupakan kehormatan bagi kami bila Anda berkenan hadir dan memberikan doa restu.",
  penutupSalam: "Wassalamu’alaikum warahmatullahi wabarakatuh",
} as const;

export type InvitationTextKey = keyof typeof INVITATION_TEXT_DEFAULTS;
export type InvitationTexts = Record<InvitationTextKey, string>;
export const INVITATION_TEXT_KEYS = Object.keys(INVITATION_TEXT_DEFAULTS) as InvitationTextKey[];

/** Teks panjang (beberapa baris) di form admin. */
export const INVITATION_TEXT_LONG: InvitationTextKey[] = [
  "ayat",
  "kadoPengantar",
  "infoPengantar",
  "penutupTeks",
];

/** Kelompok isian di tab Teks: judul kelompok dan label tiap isian. */
export const INVITATION_TEXT_GROUPS: {
  title: string;
  fields: { key: InvitationTextKey; label: string }[];
}[] = [
  {
    title: "Sampul dan pembuka",
    fields: [
      { key: "sampulLabel", label: "Label sampul" },
      { key: "sampulKepada", label: "Sapaan tamu" },
      { key: "pembukaLabel", label: "Kalimat di atas nama" },
    ],
  },
  {
    title: "Pengantar",
    fields: [
      { key: "ayat", label: "Ayat" },
      { key: "ayatSumber", label: "Sumber ayat" },
    ],
  },
  {
    title: "Mempelai",
    fields: [
      { key: "mempelaiLabel", label: "Label" },
      { key: "mempelaiJudul", label: "Judul" },
      { key: "mempelaiWanita", label: "Sebutan mempelai wanita" },
      { key: "mempelaiPria", label: "Sebutan mempelai pria" },
    ],
  },
  {
    title: "Cerita dan galeri",
    fields: [
      { key: "ceritaJudul", label: "Judul cerita" },
      { key: "ceritaInstagram", label: "Teks tautan Instagram" },
      { key: "galeriLabel", label: "Label galeri" },
      { key: "galeriJudul", label: "Judul galeri" },
    ],
  },
  {
    title: "Acara dan siaran",
    fields: [
      { key: "acaraJudul", label: "Judul acara" },
      { key: "siaranLabel", label: "Label siaran" },
      { key: "siaranJudul", label: "Judul siaran" },
      { key: "siaranTombol", label: "Tombol siaran" },
    ],
  },
  {
    title: "Konfirmasi kehadiran",
    fields: [
      { key: "rsvpLabel", label: "Label" },
      { key: "rsvpJudul", label: "Judul" },
    ],
  },
  {
    title: "Tanda kasih",
    fields: [
      { key: "kadoLabel", label: "Label" },
      { key: "kadoJudul", label: "Judul" },
      { key: "kadoPengantar", label: "Pengantar" },
      { key: "kadoAmplop", label: "Tombol amplop" },
      { key: "kadoWishlist", label: "Tombol wishlist" },
    ],
  },
  {
    title: "Informasi dan ucapan",
    fields: [
      { key: "infoLabel", label: "Label informasi" },
      { key: "infoJudul", label: "Judul informasi" },
      { key: "infoPengantar", label: "Pengantar informasi" },
      { key: "ucapanLabel", label: "Label ucapan" },
      { key: "ucapanJudul", label: "Judul ucapan" },
    ],
  },
  {
    title: "Penutup",
    fields: [
      { key: "penutupJudul", label: "Judul" },
      { key: "penutupTeks", label: "Teks" },
      { key: "penutupSalam", label: "Salam" },
    ],
  },
];

/**
 * Yang dikirim admin: kunci teks ke isian. Kosong = kembali ke bawaan; kunci yang tidak dikenal
 * dibuang. Hasilnya hanya teks yang diganti.
 */
export const invitationTextsInputSchema = z
  .record(z.string(), z.string().max(1000, "Teks maksimal 1000 karakter").nullish())
  .transform((input) => {
    const out: Partial<InvitationTexts> = {};
    for (const key of INVITATION_TEXT_KEYS) {
      const v = input[key]?.trim();
      if (v) out[key] = v;
    }
    return out;
  });
export type InvitationTextsInput = Partial<Record<InvitationTextKey, string | null>>;

export const invitationTextsSavedSchema = z.record(z.string(), z.string());
export const invitationTextsResponseSchema = z.object({ texts: invitationTextsSavedSchema });

/** Teks lengkap: yang tersimpan menimpa bawaan; kunci yang tidak dikenal dibuang. */
export function resolveInvitationTexts(saved: Record<string, unknown> | null): InvitationTexts {
  const out = { ...INVITATION_TEXT_DEFAULTS } as InvitationTexts;
  for (const key of INVITATION_TEXT_KEYS) {
    const v = saved?.[key];
    if (typeof v === "string" && v.trim()) out[key] = v;
  }
  return out;
}
