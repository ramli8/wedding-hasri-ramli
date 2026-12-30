// Dimuat oleh service worker (vite.config.ts). Halaman dari versi sebelum 30 Des 2026 tidak bisa
// memasang versi baru lewat refresh: service worker barunya menunggu sampai semua tab ditutup, dan di
// Safari iPhone itu pun sering tidak cukup. Halaman versi itu dikenali karena tidak memegang kunci
// "wedding-tab" (src/lib/pwa.ts), lalu dipindahkan dari sini. Halaman versi baru mengurusnya sendiri.
async function oldPages() {
  if (!self.navigator.locks) return [];
  const { held = [] } = await self.navigator.locks.query();
  if (held.some((lock) => lock.name === "wedding-tab")) return [];
  return self.clients.matchAll({ type: "window", includeUncontrolled: true });
}

self.addEventListener("install", (event) => {
  event.waitUntil(oldPages().then((pages) => pages.length > 0 && self.skipWaiting()));
});

self.addEventListener("activate", () => {
  // Tanpa `waitUntil`: muat ulangnya sendiri menunggu service worker ini selesai aktif.
  void oldPages().then((pages) => {
    for (const page of pages) void page.navigate?.(page.url).catch(() => {});
  });
});
