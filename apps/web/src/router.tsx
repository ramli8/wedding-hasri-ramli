import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  redirect,
} from "@tanstack/react-router";
import { type GuestTab, guestTabSchema } from "@wedding/shared";
import { AppLayout } from "./components/app-layout.js";
import { getBoothMeta } from "./lib/booth/db.js";
import { getBuwuhMeta } from "./lib/buwuh/db.js";
import { getLayarAuth } from "./lib/layar.js";
import { meQuery } from "./lib/queries.js";
import { getMeta } from "./lib/scan/db.js";
import { BoothAdminPage } from "./pages/booth/booth-admin-page.js";
import { BoothPage } from "./pages/booth/booth-page.js";
import { BoothPairPage } from "./pages/booth/booth-pair-page.js";
import { BoothPhotosPage } from "./pages/booth/booth-photos-page.js";
import { GuestPhotoPage } from "./pages/booth/guest-photo-page.js";
import { BuwuhAdminPage } from "./pages/buwuh/buwuh-admin-page.js";
import { BuwuhPage } from "./pages/buwuh/buwuh-page.js";
import { BuwuhPairPage } from "./pages/buwuh/buwuh-pair-page.js";
import { CheckinPage } from "./pages/checkin-page.js";
import { DevicesPage } from "./pages/devices-page.js";
import { DoorprizePage } from "./pages/doorprize-page.js";
import {
  CrashPage,
  ForbiddenPage,
  MaintenancePage,
  NotFoundPage,
  UnauthorizedPage,
} from "./pages/error-page.js";
import { EventsPage } from "./pages/events-page.js";
import { GroupsPage } from "./pages/groups-page.js";
import { GuestbookPage } from "./pages/guestbook-page.js";
import { GuestsPage } from "./pages/guests/guests-page.js";
import { ImportPage } from "./pages/guests/import-page.js";
import { PrintPage } from "./pages/guests/print-page.js";
import { GuidePage } from "./pages/guide-page.js";
import { HomePage } from "./pages/home-page.js";
import { InvitationEditorPage } from "./pages/invitation/editor-page.js";
import { type InvitationSection, isInvitationSection } from "./pages/invitation/sections.js";
import { LayarPage } from "./pages/layar/layar-page.js";
import { LayarPairPage } from "./pages/layar/layar-pair-page.js";
import { LoginPage } from "./pages/login.js";
import { MenuPage } from "./pages/menu-page.js";
import { MoodboardPage } from "./pages/moodboard-page.js";
import { MyTasksPage } from "./pages/my-tasks-page.js";
import { PanitiaPage } from "./pages/panitia-page.js";
import { PublicMoodboardPage } from "./pages/public-moodboard-page.js";
import { PublicRundownPage } from "./pages/public-rundown-page.js";
import { ReceivedGiftsPage } from "./pages/received-gifts-page.js";
import { RundownPage } from "./pages/rundown-page.js";
import { PairPage } from "./pages/scan/pair-page.js";
import { ReadinessPage } from "./pages/scan/readiness-page.js";
import { ScannerPage } from "./pages/scan/scanner-page.js";
import { SeserahanPage } from "./pages/seserahan-page.js";
import { MessageSettings } from "./pages/settings/message-settings.js";
import { AccountSettings, BackupSettings } from "./pages/settings/settings-pages.js";
import { SiteSettings } from "./pages/settings/site-settings.js";
import { InvitationPage, MempelaiInvitationPage } from "./pages/ticket/invitation-page.js";
import { PreviewInvitationPage } from "./pages/ticket/preview-page.js";
import { VendorsPage } from "./pages/vendors-page.js";
import { VipPage } from "./pages/vip-page.js";

type RouterContext = { queryClient: QueryClient };

/** Parameter URL berupa teks bebas (id); kosong atau bukan teks = tidak ada. */
const CHECKIN_TABS = ["periksa", "kelompok", "perangkat", "riwayat"] as const;
type CheckinTab = (typeof CHECKIN_TABS)[number];

const textParam = (value: unknown) => (typeof value === "string" && value ? value : undefined);

const rootRoute = createRootRouteWithContext<RouterContext>()({ component: Outlet });

// Halaman depan: undangan umum untuk pengunjung tanpa kode (tanpa RSVP dan tiket, bisa menulis
// ucapan dengan nama sendiri). Admin masuk lewat /admin.
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: InvitationPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin/masuk",
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.fetchQuery(meQuery);
    if (me) throw redirect({ to: "/admin" });
  },
  component: LoginPage,
});

// Layout tanpa path: semua halaman admin di bawahnya memerlukan login.
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app",
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me) throw redirect({ to: "/admin/masuk" });
  },
  component: AppLayout,
});

const adminIndexRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin",
  component: HomePage,
});

/** Semua menu selain empat halaman utama: dibuka dari bilah bawah HP. */
const menuRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/menu",
  component: MenuPage,
});

const guideRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/panduan",
  component: GuidePage,
});

const guestsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/tamu",
  // Arti tiap parameter ada di GuestsPage.
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    tab?: GuestTab;
    tamu?: string;
    acara?: string;
    kelompok?: string;
    kirim?: "antre" | "tanggal" | "jelang";
    saring?: "belum-dibuka" | "belum-dibuka-lama";
  } => ({
    tab: guestTabSchema.safeParse(search.tab).data,
    tamu: textParam(search.tamu),
    acara: textParam(search.acara),
    kelompok: textParam(search.kelompok),
    kirim:
      search.kirim === "antre" || search.kirim === "tanggal" || search.kirim === "jelang"
        ? search.kirim
        : undefined,
    saring:
      search.saring === "belum-dibuka" || search.saring === "belum-dibuka-lama"
        ? search.saring
        : undefined,
  }),
  component: GuestsPage,
});

const importRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/tamu/impor",
  component: ImportPage,
});

const printRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/tamu/cetak",
  component: PrintPage,
});

const groupsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/kelompok",
  component: GroupsPage,
});

const eventsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/acara",
  component: EventsPage,
});

const vendorsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/vendor",
  // ?vendor=<id> membuka rinciannya (dari pencarian).
  validateSearch: (search: Record<string, unknown>): { vendor?: string } => ({
    vendor: textParam(search.vendor),
  }),
  component: VendorsPage,
});

const receivedGiftsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/hadiah",
  component: ReceivedGiftsPage,
});

const panitiaRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/panitia",
  component: PanitiaPage,
});

const doorprizeRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/doorprize",
  component: DoorprizePage,
});

const rundownRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/rundown",
  component: RundownPage,
});

// Rundown baca-saja untuk MC dan panitia: tautan rahasia tanpa login.
const publicRundownRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/rundown/$token",
  component: PublicRundownPage,
});

const moodboardRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/moodboard",
  component: MoodboardPage,
});

// Moodboard baca-saja untuk vendor: tautan rahasia tanpa login.
const publicMoodboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/moodboard/$token",
  component: PublicMoodboardPage,
});

// Kabar VIP untuk HP keluarga: tautan rahasia tanpa login.
const vipRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/vip/$token",
  component: VipPage,
});

// Tugas anggota panitia: tautan pribadi tanpa login.
const myTasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tugas/$token",
  component: MyTasksPage,
});

const seserahanRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/seserahan",
  component: SeserahanPage,
});

const buwuhAdminRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/buwuh",
  component: BuwuhAdminPage,
});

// Alamat lama: RSVP digabung ke daftar tamu (29 Des 2026).
const rsvpRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/rsvp",
  beforeLoad: () => {
    throw redirect({ to: "/admin/tamu", replace: true });
  },
});

// Isi undangan: satu halaman untuk semua bagian. Halamannya tetap terpasang saat pindah bagian,
// sehingga isian yang belum disimpan tidak hilang.
const invitationRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/undangan",
  component: InvitationEditorPage,
});

/** Alamat lama subhalaman Isi undangan dan bagian yang menggantikannya. */
const OLD_SECTIONS: Record<string, InvitationSection> = { amplop: "kasih", wishlist: "kasih" };

const invitationSectionRoute = createRoute({
  getParentRoute: () => invitationRoute,
  path: "$bagian",
  beforeLoad: ({ params: { bagian } }) => {
    if (isInvitationSection(bagian)) return;
    const moved = OLD_SECTIONS[bagian];
    throw moved
      ? redirect({ to: "/admin/undangan/$bagian", params: { bagian: moved }, replace: true })
      : redirect({ to: "/admin/undangan", replace: true });
  },
});

const guestbookRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/ucapan",
  component: GuestbookPage,
});

const checkinRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/checkin",
  // ?tab=periksa membuka tamu yang tercatat dua kali (dari Beranda).
  validateSearch: (search: Record<string, unknown>): { tab?: CheckinTab } => ({
    tab: CHECKIN_TABS.find((tab) => tab === search.tab),
  }),
  component: CheckinPage,
});

const devicesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/perangkat",
  component: DevicesPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/pengaturan",
});
const settingsChildren = [
  createRoute({ getParentRoute: () => settingsRoute, path: "/", component: SiteSettings }),
  createRoute({
    getParentRoute: () => settingsRoute,
    path: "pesan",
    validateSearch: (
      search: Record<string, unknown>,
    ): { acara?: string; jenis?: "tanggal" | "pengingat" | "jelang" | "terima-kasih" } => ({
      acara: textParam(search.acara),
      jenis:
        search.jenis === "tanggal" ||
        search.jenis === "pengingat" ||
        search.jenis === "jelang" ||
        search.jenis === "terima-kasih"
          ? search.jenis
          : undefined,
    }),
    component: MessageSettings,
  }),
  createRoute({ getParentRoute: () => settingsRoute, path: "akun", component: AccountSettings }),
  createRoute({ getParentRoute: () => settingsRoute, path: "cadangan", component: BackupSettings }),
  // Alamat lama (sebelum menu digabung) tetap berfungsi.
  createRoute({
    getParentRoute: () => settingsRoute,
    path: "pratinjau",
    beforeLoad: () => {
      throw redirect({ to: "/admin/pengaturan" });
    },
  }),
  ...["sandi", "tampilan"].map((path) =>
    createRoute({
      getParentRoute: () => settingsRoute,
      path,
      beforeLoad: () => {
        throw redirect({ to: "/admin/pengaturan/akun" });
      },
    }),
  ),
];

const errorRoutes = [
  ["/401", UnauthorizedPage],
  ["/403", ForbiddenPage],
  ["/404", NotFoundPage],
  ["/500", CrashPage],
  ["/503", MaintenancePage],
].map(([path, component]) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path: path as string,
    component: component as () => React.JSX.Element,
  }),
);

// Undangan pribadi tamu: terbuka tanpa login, dikenali dari kode di URL.
const guestInvitationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/u/$code",
  component: InvitationPage,
});

// Alamat lama undangan pribadi (sampai 23 Des 2026).
const oldGuestInvitationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/u/$code/undangan",
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/u/$code", params, replace: true });
  },
});

// Undangan dalam mode mempelai: halaman umum `/` ditambah alat balas dan sembunyikan ucapan. Di
// luar layout admin (tanpa sidebar), tetapi tetap wajib masuk.
const mempelaiInvitationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin/lihat-undangan",
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me) throw redirect({ to: "/admin/masuk" });
  },
  component: MempelaiInvitationPage,
});

// Pratinjau undangan di halaman Isi undangan (di dalam iframe): isinya dikirim halaman itu.
const previewInvitationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin/pratinjau-undangan",
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me) throw redirect({ to: "/admin/masuk" });
  },
  component: PreviewInvitationPage,
});

// Foto photobooth tamu: dibuka dari QR unik di cetakan 4R, tanpa login.
const guestPhotoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/foto/$id",
  component: GuestPhotoPage,
});

// Aplikasi penjaga pintu: tidak memakai login admin, melainkan token perangkat (lihat /scan/pasang).
// Aplikasi yang dipasang di layar utama selalu dibuka di /scan (start_url manifest), jadi HP meja
// buwuh dan laptop booth yang sudah terpasang diarahkan ke halamannya sendiri.
const requirePairedDevice = async () => {
  if (await getMeta("auth")) return;
  if (await getBuwuhMeta("auth")) throw redirect({ to: "/buwuh" });
  if (await getBoothMeta("auth")) throw redirect({ to: "/booth" });
  if (getLayarAuth()) throw redirect({ to: "/layar" });
  throw redirect({ to: "/scan/pasang" });
};

const scanRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/scan",
  beforeLoad: requirePairedDevice,
  component: ScannerPage,
});

const pairRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/scan/pasang",
  component: PairPage,
});

const readinessRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/scan/siap",
  beforeLoad: requirePairedDevice,
  component: ReadinessPage,
});

// Photobooth (laptop di hari-H): token perangkat sendiri, terpisah dari scanner.
const boothRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/booth",
  beforeLoad: async () => {
    if (!(await getBoothMeta("auth"))) throw redirect({ to: "/booth/pasang" });
  },
  component: BoothPage,
});

const boothPairRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/booth/pasang",
  component: BoothPairPage,
});

// HP meja buwuh (penerima sumbangan di hari-H): token perangkat sendiri, tanpa data tamu.
const buwuhRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/buwuh",
  beforeLoad: async () => {
    if (!(await getBuwuhMeta("auth"))) throw redirect({ to: "/buwuh/pasang" });
  },
  component: BuwuhPage,
});

const buwuhPairRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/buwuh/pasang",
  component: BuwuhPairPage,
});

// Layar sapa/dapur (TV/proyektor): token perangkat sendiri, hanya nama tamu yang baru datang.
const layarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/layar",
  beforeLoad: () => {
    if (!getLayarAuth()) throw redirect({ to: "/layar/pasang" });
  },
  component: LayarPage,
});

const layarPairRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/layar/pasang",
  component: LayarPairPage,
});

const boothPhotosRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/photobooth/foto",
  component: BoothPhotosPage,
});

const boothAdminRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/admin/photobooth",
  component: BoothAdminPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  oldGuestInvitationRoute,
  guestInvitationRoute,
  mempelaiInvitationRoute,
  previewInvitationRoute,
  guestPhotoRoute,
  myTasksRoute,
  publicRundownRoute,
  publicMoodboardRoute,
  vipRoute,
  layarRoute,
  layarPairRoute,
  scanRoute,
  pairRoute,
  readinessRoute,
  boothRoute,
  boothPairRoute,
  buwuhRoute,
  buwuhPairRoute,
  appRoute.addChildren([
    adminIndexRoute,
    menuRoute,
    guideRoute,
    guestsRoute,
    importRoute,
    printRoute,
    groupsRoute,
    eventsRoute,
    rsvpRoute,
    receivedGiftsRoute,
    buwuhAdminRoute,
    seserahanRoute,
    panitiaRoute,
    rundownRoute,
    moodboardRoute,
    doorprizeRoute,
    vendorsRoute,
    invitationRoute.addChildren([invitationSectionRoute]),
    guestbookRoute,
    checkinRoute,
    devicesRoute,
    boothAdminRoute,
    boothPhotosRoute,
    settingsRoute.addChildren(settingsChildren),
    ...errorRoutes,
  ]),
]);

export const router = createRouter({
  routeTree,
  context: { queryClient: undefined as unknown as QueryClient },
  defaultNotFoundComponent: NotFoundPage,
  defaultErrorComponent: CrashPage,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
