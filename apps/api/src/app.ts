import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { RequestCounter } from "./auth/rate-limit.js";
import type { AppDeps, AppEnv } from "./http/env.js";
import { errorHandler, notFoundHandler } from "./http/errors.js";
import { clientIp, requestLogger } from "./http/middleware.js";
import { adminRoutes } from "./routes/admin.js";
import { authRoutes } from "./routes/auth.js";
import { boothRoutes } from "./routes/booth.js";
import { buwuhRoutes } from "./routes/buwuh.js";
import { deviceRoutes, syncRoutes } from "./routes/device.js";
import { healthRoutes } from "./routes/health.js";
import { layarRoutes } from "./routes/layar.js";
import { manifestRoutes } from "./routes/manifest.js";
import { mediaPublicRoutes } from "./routes/media.js";
import { moodboardPublicRoutes } from "./routes/moodboard.js";
import { panitiaPublicRoutes } from "./routes/panitia.js";
import { publicRoutes } from "./routes/public.js";
import { rundownPublicRoutes } from "./routes/rundown.js";
import { photoShareRoutes, shareRoutes } from "./routes/share.js";
import { siteIconRoutes } from "./routes/site-icon.js";
import { vipPublicRoutes } from "./routes/vip.js";
import { createInvitationCache } from "./services/layout.js";

/** Rute unggahan berkas (multipart) yang memasang bodyLimit-nya sendiri. */
const UPLOAD_PATHS = new Set([
  "/api/v1/admin/media",
  "/api/v1/admin/invitation/music",
  "/api/v1/booth/photos",
  "/api/v1/public/voice",
]);

/** Kiriman foto tamu (`/uploads/KODE`): badan permintaannya sampai 25 MB. */
const isGuestUpload = (method: string, path: string) =>
  method === "POST" && path.startsWith("/api/v1/public/uploads/");

const VOICE_PATH = "/api/v1/public/voice";

/** CSV impor tamu maksimal 2 MB (dikirim sebagai string JSON), push sinkron jauh di bawahnya. */
const jsonLimit = bodyLimit({
  maxSize: 4 * 1024 * 1024,
  onError: (c) =>
    c.json({ error: { code: "VALIDATION_ERROR", message: "Permintaan terlalu besar" } }, 413),
});

/**
 * Rute tanpa login (tamu, login, pairing, pratinjau tautan) dibatasi jumlah permintaannya per IP.
 * Ini lapisan terakhir setelah Cloudflare: menahan satu sumber yang membanjiri API sampai database
 * kewalahan. Batasnya longgar karena tamu di gedung bisa berbagi satu IP (Wi-Fi, CGNAT).
 */
// Diuji dengan `pnpm e2e:load`: 1200/menit habis oleh ±150 tamu di satu Wi-Fi gedung (±8 permintaan
// per tamu), dan tamu berikutnya tidak bisa membuka tiketnya. 6000/menit cukup untuk 500 tamu yang
// datang dalam setengah menit dan masih di bawah kemampuan server (±240/detik di 2 core).
export const PUBLIC_REQUESTS_PER_MINUTE = 6000;
/** Login dan pemasangan HP dihitung terpisah: tamu yang ramai di Wi-Fi yang sama tidak menguncinya. */
export const STAFF_REQUESTS_PER_MINUTE = 1200;
const STAFF_PREFIXES = ["/api/v1/auth/", "/api/v1/device/"];

/**
 * Rute tamu (`/api/v1/public/`, `/u/`) boleh memakai paling banyak sekian koneksi database
 * sekaligus (pool = 10). Sisanya selalu tersedia untuk HP pintu, laptop booth, dan admin, jadi
 * check-in tetap sinkron walau ribuan orang membuka undangan bersamaan. Kelebihan permintaan tamu
 * mengantre; bila antrean terlalu panjang dijawab 503 agar memori tidak habis.
 */
const GUEST_CONCURRENCY = 6;
const GUEST_QUEUE_MAX = 5_000;
/**
 * Kiriman foto dan pesan suara tamu punya antrean sendiri: satu foto lewat sinyal seluler bisa butuh belasan detik,
 * dan bila memakai jatah di atas, enam pengunggah lambat sudah menahan tiket dan RSVP semua tamu.
 * Databasenya hanya dipakai sebentar (sebelum dan sesudah foto diterima). Paling banyak
 * 6 × 25 MB isi foto di memori sekaligus.
 */
const UPLOAD_CONCURRENCY = 6;
const UPLOAD_QUEUE_MAX = 200;
const GUEST_PREFIXES = ["/api/v1/public/", "/u/", "/foto/"];

function concurrencyGate(max: number, queueMax: number) {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (task: () => Promise<void>): Promise<boolean> => {
    if (running >= max) {
      if (waiting.length >= queueMax) return false;
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
    running += 1;
    try {
      await task();
    } finally {
      running -= 1;
      waiting.shift()?.();
    }
    return true;
  };
}

export function createApp(deps: AppDeps) {
  const guestGate = concurrencyGate(GUEST_CONCURRENCY, GUEST_QUEUE_MAX);
  const uploadGate = concurrencyGate(UPLOAD_CONCURRENCY, UPLOAD_QUEUE_MAX);
  const guestCounter = new RequestCounter({ max: PUBLIC_REQUESTS_PER_MINUTE, windowMs: 60_000 });
  const staffCounter = new RequestCounter({ max: STAFF_REQUESTS_PER_MINUTE, windowMs: 60_000 });
  const invitation = createInvitationCache(deps.db);
  const v1 = new Hono<AppEnv>()
    .route("/auth", authRoutes(deps))
    .route("/admin", adminRoutes(deps, invitation.invalidate))
    // Didaftarkan sebelum "/public" supaya tidak tertangkap rute tamu.
    .route("/public/tugas", panitiaPublicRoutes(deps))
    .route("/public/rundown", rundownPublicRoutes(deps))
    .route("/public/moodboard", moodboardPublicRoutes(deps))
    .route("/public/vip", vipPublicRoutes(deps))
    .route("/public", publicRoutes(deps, invitation))
    .route("/device", deviceRoutes(deps))
    .route("/sync", syncRoutes(deps))
    .route("/booth", boothRoutes(deps))
    .route("/buwuh", buwuhRoutes(deps))
    .route("/layar", layarRoutes(deps));

  const api = new Hono<AppEnv>().route("/", healthRoutes(deps)).route("/v1", v1);

  return (
    new Hono<AppEnv>()
      .use("*", requestLogger(deps.logger))
      .use("*", async (c, next) => {
        const under = (prefixes: string[]) =>
          prefixes.some((prefix) => c.req.path.startsWith(prefix));
        const counter = under(GUEST_PREFIXES)
          ? guestCounter
          : under(STAFF_PREFIXES)
            ? staffCounter
            : null;
        if (!counter || counter.hit(clientIp(c, deps.config.trustProxy))) return next();
        c.header("retry-after", "60");
        return c.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Terlalu banyak permintaan. Coba lagi sebentar.",
            },
          },
          429,
        );
      })
      .use("*", async (c, next) => {
        if (!GUEST_PREFIXES.some((prefix) => c.req.path.startsWith(prefix))) return next();
        // Isi undangan dilayani dari cache (lihat createInvitationCache), tidak perlu mengantre.
        if (c.req.path === "/api/v1/public/invitation") return next();
        const upload = isGuestUpload(c.req.method, c.req.path) || c.req.path === VOICE_PATH;
        const gate = upload ? uploadGate : guestGate;
        if (await gate(next)) return;
        c.header("retry-after", "10");
        return c.json(
          { error: { code: "RATE_LIMITED", message: "Server sedang ramai. Coba lagi sebentar." } },
          503,
        );
      })
      // Tanpa batas ini, satu permintaan JSON raksasa ke endpoint publik (tanpa login) dibaca utuh ke
      // memori dan bisa menjatuhkan API. Unggahan gambar punya batas sendiri yang lebih besar.
      .use("/api/*", async (c, next) => {
        if (UPLOAD_PATHS.has(c.req.path) || isGuestUpload(c.req.method, c.req.path)) return next();
        return jsonLimit(c, next);
      })
      .route("/api", api)
      .route("/media", mediaPublicRoutes(deps))
      .route("/site-icon", siteIconRoutes(deps))
      .route("/manifest.webmanifest", manifestRoutes(deps))
      .route("/u", shareRoutes(deps))
      .route("/foto", photoShareRoutes(deps))
      .onError(errorHandler(deps.logger))
      .notFound(notFoundHandler)
  );
}

export type App = ReturnType<typeof createApp>;
