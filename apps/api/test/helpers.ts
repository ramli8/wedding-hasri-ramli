import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadConfig } from "../src/config.js";
import { createDb } from "../src/db/client.js";
import { admins } from "../src/db/schema.js";
import { createLogger } from "../src/logger.js";
import { purgeUndo, UNDO_TTL_MS } from "../src/services/undo.js";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://wedding:wedding@localhost:5433/wedding_test";

// Folder gambar tes terpisah dari data pengembangan; dibuat sekali per proses vitest.
export const TEST_MEDIA_DIR = mkdtempSync(join(tmpdir(), "wedding-media-"));

export const ORIGIN = "http://localhost:5173";
export const PASSWORD = "kata-sandi-panjang-1";

export function createTestContext(overrides: Record<string, string> = {}) {
  const config = loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: TEST_DATABASE_URL,
    ALLOWED_ORIGINS: ORIGIN,
    MEDIA_DIR: TEST_MEDIA_DIR,
    ...overrides,
  });
  const { db, close } = createDb(config.databaseUrl);
  const logger = createLogger(config);
  // Pembatas login hidup di dalam app, jadi tiap tes sebaiknya memakai app baru.
  const makeApp = () => createApp({ db, config, logger });
  return { makeApp, db, config, close };
}

export async function resetDb(db: ReturnType<typeof createDb>["db"]) {
  await db.execute(
    sql`truncate table admins, settings, events, guest_groups, guests, devices, rsvps, guestbook, media, couple_profiles, story_items, gallery_items, gift_accounts, faq_items, wishlist_items, wishlist_claims, invitation_cover, invitation_sections, received_gifts, vendor_payments, vendors, vendor_categories, booth_config, booth_photos, booth_photo_deletions, thanks_template, buwuh_entries, buwuh_config, seserahan_items, panitia_tasks, panitia_members, rundown_items, rundown_config, vip_config, layar_config, doorprize_winners, doorprize_prizes, voice_messages, guest_uploads, invitation_opens, guest_messages, event_messages, portion_config, moodboard_photos, moodboard_sections, moodboard_colors, moodboard_config, undo_entries, undo_media restart identity cascade`,
  );
}

/** Seolah waktu "Urungkan" sudah habis: berkas dari data yang dihapus dibuang permanen. */
export const expireUndo = (db: ReturnType<typeof createDb>["db"]) =>
  purgeUndo(db, TEST_MEDIA_DIR, Date.now() + UNDO_TTL_MS + 1_000);

export async function insertAdmin(
  db: ReturnType<typeof createDb>["db"],
  input: { email?: string; name?: string; password?: string } = {},
) {
  const [admin] = await db
    .insert(admins)
    .values({
      email: input.email ?? "ramli@example.com",
      name: input.name ?? "Ramli",
      passwordHash: await hashPassword(input.password ?? PASSWORD),
    })
    .returning();
  if (!admin) throw new Error("gagal membuat admin tes");
  return admin;
}

type App = ReturnType<ReturnType<typeof createTestContext>["makeApp"]>;

export function post(app: App, path: string, body: unknown, headers: Record<string, string> = {}) {
  return app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN, ...headers },
    body: JSON.stringify(body),
  });
}

/** Mengambil pasangan nama=nilai dari header Set-Cookie untuk dikirim kembali. */
export function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie");
  if (!raw) throw new Error("tidak ada Set-Cookie");
  return raw.split(";")[0] as string;
}

export async function login(app: App, email = "ramli@example.com", password = PASSWORD) {
  const res = await post(app, "/api/v1/auth/login", { email, password });
  return { res, cookie: res.ok ? cookieFrom(res) : "" };
}

/** Klien untuk /api/v1/admin dengan sesi yang sudah login. `cookie` kosong = tanpa login. */
export function adminClient(app: App, cookie: string) {
  const call = (method: string, path: string, body?: unknown) =>
    app.request(`/api/v1/admin${path}`, {
      method,
      headers: {
        ...(cookie ? { cookie } : {}),
        origin: ORIGIN,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  /**
   * Tamu wajib berkelompok dan acaranya mengikuti kelompok. Agar tes cukup menulis `eventIds`
   * seperti dulu, tamu tanpa `groupId` dimasukkan ke kelompok uji "Uji: <id acara>" yang acaranya
   * persis `eventIds` itu (dibuat bila belum ada). Tes yang memberi `groupId` sendiri tidak diubah.
   */
  const guestBody = async (method: string, path: string, body: unknown) => {
    const isGuestWrite =
      (method === "POST" && path === "/guests") ||
      (method === "PUT" && /^\/guests\/[0-9a-f-]{36}$/.test(path));
    if (!isGuestWrite || !body || typeof body !== "object" || "groupId" in body) return body;
    const { eventIds = [], ...rest } = body as { eventIds?: string[] };
    const name = `Uji: ${[...eventIds].sort().join(",") || "tanpa acara"}`;
    const list = (await (await call("GET", "/groups")).json()) as {
      items: { id: string; name: string }[];
    };
    let groupId = list.items.find((g) => g.name === name)?.id;
    if (!groupId) {
      const created = (await (await call("POST", "/groups", { name, eventIds })).json()) as {
        group: { id: string };
      };
      groupId = created.group.id;
    }
    return { ...rest, groupId };
  };

  return {
    get: (path: string) => call("GET", path),
    post: async (path: string, body: unknown = {}) =>
      call("POST", path, await guestBody("POST", path, body)),
    put: async (path: string, body: unknown) =>
      call("PUT", path, await guestBody("PUT", path, body)),
    delete: (path: string) => call("DELETE", path),
  };
}

/** Admin + login + klien dalam satu langkah, untuk beforeEach. */
export async function loggedInClient(
  ctx: ReturnType<typeof createTestContext>,
): Promise<ReturnType<typeof adminClient>> {
  await resetDb(ctx.db);
  await insertAdmin(ctx.db);
  const app = ctx.makeApp();
  const { cookie } = await login(app);
  return adminClient(app, cookie);
}
