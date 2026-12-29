import { INVITATION_SECTIONS, SECTION_INFO } from "@/pages/invitation/sections";
import { type AdminPage, adminPages } from "./sidebar-data";

type SearchPage = AdminPage & { keywords?: string };

/** Kata lain untuk halaman yang namanya berubah atau isinya digabung. */
const KEYWORDS: Record<string, string> = {
  "/admin/tamu": "rsvp kehadiran undangan kirim",
  "/admin/panitia": "tugas panitia orang",
  "/admin/ucapan": "buku tamu doa pesan suara foto dari tamu",
  "/admin/checkin": "scan hadir pintu duplikat",
  "/admin/buwuh": "sumbangan uang barang",
  "/admin/hadiah": "kado amplop transfer terima kasih",
  "/admin/perangkat": "hp penjaga kode pasang",
  "/admin/pengaturan": "situs logo pratinjau tautan nama",
  "/admin/pengaturan/akun": "sandi password tema tampilan",
  "/admin/pengaturan/cadangan": "backup unduh data",
};

const pages: SearchPage[] = [
  ...adminPages.map((page) => ({ ...page, keywords: KEYWORDS[page.url] })),
  ...INVITATION_SECTIONS.map((section) => ({
    title: SECTION_INFO[section].title,
    url: `/admin/undangan/${section}`,
    parent: "Isi undangan",
    keywords: SECTION_INFO[section].keywords,
  })),
];

/**
 * Halaman yang cocok dengan kata pencarian. Semua kata harus ada; yang judulnya berawalan kata itu
 * didahulukan, lalu yang judulnya memuatnya, lalu yang cocok lewat kata lain.
 */
export function searchPages(query: string, limit = 6): SearchPage[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  const rank = (page: SearchPage) => {
    const title = page.title.toLowerCase();
    if (title.startsWith(q)) return 0;
    if (title.includes(q)) return 1;
    const all = `${title} ${page.parent ?? ""} ${page.keywords ?? ""}`.toLowerCase();
    // Awal kata saja: "ta" tidak perlu menemukan "data".
    return words.every((word) => all.split(/\s+/).some((w) => w.startsWith(word))) ? 2 : 3;
  };
  return pages
    .map((page) => ({ page, rank: rank(page) }))
    .filter((item) => item.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((item) => item.page);
}
