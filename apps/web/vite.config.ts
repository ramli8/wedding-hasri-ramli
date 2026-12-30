import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { INVITATION_PATH } from "./src/lib/invitation-path";

// Server API untuk proxy; uji e2e memakai port lain agar tidak bentrok dengan server pengembangan.
const apiTarget = process.env.API_TARGET ?? "http://localhost:3000";

// Lewat Cloudflare Quick Tunnel browser mengirim Origin https://xxx.trycloudflare.com (kadang
// bertingkat: xxx.z1.trycloudflare.com), yang ditolak pemeriksaan Origin di API (403 "Origin tidak
// diizinkan"). Khusus server pengembangan dan pratinjau di laptop, Origin itu ditulis ulang menjadi
// origin lokal; API dan produksi tetap memeriksa Origin apa adanya.
const devProxy: ProxyOptions = {
  target: apiTarget,
  configure: (proxy) => {
    proxy.on("proxyReq", (proxyReq) => {
      const origin = proxyReq.getHeader("origin");
      if (
        typeof origin === "string" &&
        /^https:\/\/([a-z0-9-]+\.)+trycloudflare\.com$/.test(origin)
      ) {
        proxyReq.setHeader("origin", "http://localhost:5173");
      }
    });
  },
};

const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // "prompt": aplikasi yang sedang dipakai tidak pernah berganti versi sendiri. Versi baru dipasang
      // saat halaman dibuka atau dimuat ulang, atau lewat tombol "Perbarui" (lihat src/lib/pwa.ts).
      registerType: "prompt",
      injectRegister: false,
      // Manifest disajikan API (/manifest.webmanifest): nama situs dan ikon mengikuti
      // Pengaturan → Situs. Tautannya ditulis langsung di index.html.
      manifest: false,
      workbox: {
        // Seluruh aplikasi, font, dan WASM pembaca QR harus ada di cache agar scanner terbuka offline.
        // melati-*: bunga bingkai photobooth, supaya bingkainya tetap utuh saat laptop booth offline.
        globPatterns: ["**/*.{js,css,html,woff2,wasm,png,svg}", "**/melati-*.webp"],
        // Subset font yang tidak dipakai (bahasa Indonesia hanya butuh latin) tidak perlu di-cache.
        globIgnores: ["**/*vietnamese*", "**/*latin-ext*", "sw-pindah.js"],
        importScripts: ["sw-pindah.js"],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: "/index.html",
        // Undangan tamu selalu diambil dari server (alasannya di invitation-path.ts). directoryIndex
        // dimatikan karena tanpa itu "/" tetap dijawab dengan index.html dari cache.
        navigateFallbackDenylist: [/^\/api\//, /^\/media\//, /^\/site-icon\//, INVITATION_PATH],
        directoryIndex: null,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: {
    port: 5173,
    // Untuk uji di HP lewat Cloudflare Quick Tunnel (cloudflared tunnel --url http://localhost:5173).
    allowedHosts: [".trycloudflare.com"],
    proxy: {
      "/api": devProxy,
      "/media": apiTarget,
      "/site-icon": apiTarget,
      "/manifest.webmanifest": apiTarget,
      // Pratinjau tautan per tamu/foto dibuat API (seperti Caddy di produksi). API butuh
      // WEB_INDEX_URL=http://localhost:5173/ di .env; tanpanya API menjawab 503.
      "^/u/": apiTarget,
      "^/foto/": apiTarget,
    },
  },
  preview: {
    port: 4173,
    // CSP yang sama dengan deploy/web.Caddyfile, supaya `pnpm e2e` (build produksi) ikut menguji
    // bahwa aplikasi tetap jalan di bawah kebijakan itu. Ubah keduanya bersamaan.
    headers: { "Content-Security-Policy": CSP },
    proxy: {
      "/api": devProxy,
      "/media": apiTarget,
      "/site-icon": apiTarget,
      "/manifest.webmanifest": apiTarget,
    },
  },
});
