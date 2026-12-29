import {
  BookHeart,
  BookOpen,
  CalendarDays,
  Camera,
  Clock,
  Gift,
  HandCoins,
  Home,
  ListChecks,
  type LucideIcon,
  MessageSquareHeart,
  Package,
  Palette,
  PartyPopper,
  ScanLine,
  Settings,
  Smartphone,
  Store,
  Tags,
  Users,
} from "lucide-react";

export type NavLink = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** Alamat yang ikut menyalakan menu ini bila berbeda dari `url` (mis. subhalaman Photobooth). */
  base?: string;
};
export type NavGroup = { title: string; items: NavLink[] };

/** Empat halaman yang paling sering dibuka: teratas di menu samping dan di bilah bawah HP. */
export const mainNav: NavLink[] = [
  { title: "Beranda", url: "/admin", icon: Home },
  { title: "Tamu", url: "/admin/tamu", icon: Users },
  { title: "Vendor", url: "/admin/vendor", icon: Store },
  { title: "Tugas", url: "/admin/panitia", icon: ListChecks },
];

/** Halaman lainnya, per kelompok; di HP tampil di halaman Menu. */
export const navGroups: NavGroup[] = [
  {
    // Urutan mengisinya: acara dulu, baru kelompok yang diundang ke acara itu.
    title: "Tamu dan undangan",
    items: [
      { title: "Acara", url: "/admin/acara", icon: CalendarDays },
      { title: "Kelompok", url: "/admin/kelompok", icon: Tags },
      { title: "Isi undangan", url: "/admin/undangan", icon: BookHeart },
      { title: "Ucapan", url: "/admin/ucapan", icon: MessageSquareHeart },
    ],
  },
  {
    title: "Persiapan",
    items: [
      { title: "Rundown", url: "/admin/rundown", icon: Clock },
      { title: "Seserahan", url: "/admin/seserahan", icon: Package },
      { title: "Moodboard", url: "/admin/moodboard", icon: Palette },
    ],
  },
  {
    title: "Hari-H",
    items: [
      { title: "Check-in", url: "/admin/checkin", icon: ScanLine },
      { title: "Buwuh", url: "/admin/buwuh", icon: HandCoins },
      { title: "Hadiah", url: "/admin/hadiah", icon: Gift },
      { title: "Doorprize", url: "/admin/doorprize", icon: PartyPopper },
      {
        title: "Photobooth",
        url: "/admin/photobooth/foto",
        icon: Camera,
        base: "/admin/photobooth",
      },
      { title: "Perangkat", url: "/admin/perangkat", icon: Smartphone },
    ],
  },
];

/** Di dasar menu samping, di atas Keluar. */
export const footerNav: NavLink[] = [
  { title: "Panduan", url: "/admin/panduan", icon: BookOpen },
  { title: "Pengaturan", url: "/admin/pengaturan", icon: Settings },
];

/** Halaman di dalam halaman lain: tidak ada di menu, tetapi bisa dicari dan punya judul tab. */
type SubPage = { title: string; url: string; parent: string };
const subPages: SubPage[] = [
  { title: "Pesan WhatsApp", url: "/admin/pengaturan/pesan", parent: "Pengaturan" },
  { title: "Akun", url: "/admin/pengaturan/akun", parent: "Pengaturan" },
  { title: "Cadangan", url: "/admin/pengaturan/cadangan", parent: "Pengaturan" },
  { title: "Bingkai photobooth", url: "/admin/photobooth", parent: "Photobooth" },
  { title: "Impor tamu", url: "/admin/tamu/impor", parent: "Tamu" },
  { title: "Cetak kartu tamu", url: "/admin/tamu/cetak", parent: "Tamu" },
];

export type AdminPage = { title: string; url: string; parent?: string };

/** Semua halaman admin, untuk judul tab peramban dan pencarian. */
export const adminPages: AdminPage[] = [
  ...mainNav,
  ...navGroups.flatMap((group) => group.items),
  ...footerNav,
  ...subPages,
].map(({ title, url, ...rest }) => ({
  title,
  url,
  parent: "parent" in rest ? rest.parent : undefined,
}));

/** Menu ini yang sedang dibuka? Beranda hanya bila alamatnya persis sama. */
export function isActive(pathname: string, item: NavLink): boolean {
  const base = item.base ?? item.url;
  // "/admin/" dan "/admin" adalah halaman yang sama.
  const path = pathname.replace(/\/+$/, "");
  return path === base || (base !== "/admin" && path.startsWith(`${base}/`));
}
