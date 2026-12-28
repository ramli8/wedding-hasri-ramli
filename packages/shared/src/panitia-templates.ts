/**
 * Daftar tugas siap pakai untuk pernikahan ini. Tenggatnya dihitung dari tanggal akad atau acara
 * utama. Syarat berkas mengikuti Pasal 3 PMA 30/2024; rincian tiap KUA bisa berbeda.
 */

export const TASK_SECTIONS = ["Berkas nikah", "Persiapan", "Pekan acara", "Setelah acara"] as const;
export type TaskSection = (typeof TASK_SECTIONS)[number];

export type SuggestedTask = {
  section: TaskSection;
  title: string;
  note: string | null;
  /** YYYY-MM-DD; null bila acaranya belum bertanggal atau tenggatnya sudah lewat. */
  dueOn: string | null;
};

/** Pendaftaran nikah paling lambat sekian hari kerja sebelum akad. */
export const KUA_WORKDAYS = 10;

/** Libur nasional dan cuti bersama 2027 (SKB 3 Menteri, 15 September 2026). */
const HOLIDAYS = new Set([
  "2027-01-01",
  "2027-01-05",
  "2027-02-05",
  "2027-02-06",
  "2027-03-08",
  "2027-03-09",
  "2027-03-10",
  "2027-03-11",
  "2027-03-12",
  "2027-03-15",
  "2027-03-25",
  "2027-03-26",
  "2027-03-28",
  "2027-05-01",
  "2027-05-06",
  "2027-05-17",
  "2027-05-18",
  "2027-05-19",
  "2027-05-20",
  "2027-06-01",
  "2027-06-06",
  "2027-08-15",
  "2027-08-17",
  "2027-12-24",
  "2027-12-25",
  "2027-12-26",
]);

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 3600_000;
const toDate = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
/** Tanggal WIB (YYYY-MM-DD) dari sebuah waktu. */
const wibDate = (ms: number) => new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);

/** Tanggal `count` hari kerja sebelum `date` (Sabtu, Minggu, dan hari libur dilewati). */
export function workdaysBefore(date: string, count: number): string {
  let day = toDay(date);
  for (let left = count; left > 0; ) {
    day -= 1;
    const weekday = new Date(day * DAY_MS).getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !HOLIDAYS.has(toDate(day))) left -= 1;
  }
  return toDate(day);
}

const longDate = (date: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));

type Row = [title: string, offsetDays: number, note?: string];

/** Hari terhadap tanggal akad. */
const DOCUMENTS: Row[] = [
  ["Surat pengantar nikah dari desa", -60, "Kedua calon pengantin, di desa masing-masing"],
  ["Fotokopi KTP, KK, dan akta kelahiran", -60, "Kedua calon pengantin, wali, dan saksi"],
  ["Surat keterangan sehat dari puskesmas", -60, "Kedua calon pengantin"],
  ["Rekomendasi nikah dari KUA asal", -60, "Hanya bila akad di luar kecamatan sendiri"],
  ["Pas foto untuk buku nikah", -60, "Ukuran dan warna latar menurut KUA"],
  ["Pastikan wali nikah dan dua saksi", -45],
  ["Daftar nikah di KUA atau Simkah", -30],
  ["Ikut bimbingan perkawinan", -21, "Jadwal dari KUA"],
];

/** Hari terhadap tanggal acara utama. */
const MAIN: Record<Exclude<TaskSection, "Berkas nikah">, Row[]> = {
  Persiapan: [
    ["Pesan gedung atau tenda", -120],
    ["Pesan katering", -120],
    ["Pesan dekorasi dan pelaminan", -120],
    ["Pesan rias dan busana", -120],
    ["Pesan fotografer dan video", -120],
    ["Pesan sound system dan hiburan", -90],
    ["Lengkapi daftar tamu dan nomor HP", -90],
    ["Kabari tanggal ke tamu", -75],
    ["Beli cincin dan mahar", -60],
    ["Pesan suvenir", -60],
    ["Kirim undangan ke tamu", -30],
    ["Urus izin keramaian", -21, "RT, desa, dan polsek"],
  ],
  "Pekan acara": [
    ["Pastikan jumlah porsi ke katering", -7],
    ["Atur parkir dan petugas jalan", -7],
    ["Siapkan genset cadangan", -7],
    ["Ingatkan tamu yang akan hadir", -7],
    ["Coba HP penjaga dan cetak daftar tamu", -7],
    ["Gladi bersih", -2],
    ["Isi daya HP, power bank, dan kuota", -1],
    ["Siapkan pelunasan vendor dan uang kecil", -1],
  ],
  "Setelah acara": [
    ["Kembalikan busana dan barang sewaan", 2],
    ["Kirim ucapan terima kasih", 7],
    ["Ambil berkas foto dan video", 30],
  ],
};

/**
 * Daftar tugas dengan tenggat dari acara yang ada: akad = acara bernama "akad" (atau acara utama
 * bila tidak ada), acara utama = resepsi.
 */
export function suggestedTasks(input: {
  akadAt: string | null;
  mainAt: string | null;
  now?: number;
}): SuggestedTask[] {
  const today = wibDate(input.now ?? Date.now());
  const main = input.mainAt ? wibDate(Date.parse(input.mainAt)) : null;
  const akad = input.akadAt ? wibDate(Date.parse(input.akadAt)) : main;

  const build = (section: TaskSection, base: string | null, rows: Row[]) =>
    rows.map(([title, offset, note]): SuggestedTask => {
      const due = base ? toDate(toDay(base) + offset) : null;
      return { section, title, note: note ?? null, dueOn: due && due >= today ? due : null };
    });

  const documents = build("Berkas nikah", akad, DOCUMENTS).map((task) =>
    akad && task.title.startsWith("Daftar nikah")
      ? {
          ...task,
          note: `Paling lambat ${longDate(workdaysBefore(akad, KUA_WORKDAYS))} (${KUA_WORKDAYS} hari kerja sebelum akad)`,
        }
      : task,
  );
  return [
    ...documents,
    ...build("Persiapan", main, MAIN.Persiapan),
    ...build("Pekan acara", main, MAIN["Pekan acara"]),
    ...build("Setelah acara", main, MAIN["Setelah acara"]),
  ];
}
