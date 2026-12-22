import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { purgeUndo, UNDO_TTL_MS } from "../src/services/undo.js";
import { adminClient, createTestContext, loggedInClient, TEST_MEDIA_DIR } from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());
let api: ReturnType<typeof adminClient>;
const read = async <T>(res: Response) => (await res.json()) as T;
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const [EVENT, EVENT2, GROUP, GROUP2, SARI, BUDI, CATEGORY, VENDOR, PAYMENT, WISH] = Array.from(
  { length: 10 },
  (_, i) => uid(i + 1),
) as [string, string, string, string, string, string, string, string, string, string];
const [GIFT, SECTION, MEMBER, PRIZE, WINNER, VOICE, TALK, DEVICE, BOOTH, ITEM] = Array.from(
  { length: 10 },
  (_, i) => uid(i + 21),
) as [string, string, string, string, string, string, string, string, string, string];
const photo = (n: number) => uid(100 + n);
const MUSIC = `${uid(200)}.mp3`;
const voiceFile = join(TEST_MEDIA_DIR, "voice", `${VOICE}.webm`);
const musicPath = join(TEST_MEDIA_DIR, "music", MUSIC);

/** Satu data (beserta anak dan rujukannya) untuk setiap tabel yang bisa dihapus admin. */
async function seed() {
  for (let n = 1; n <= 9; n++) {
    await ctx.db.execute(
      sql`insert into media (id, width, height, bytes, format) values (${photo(n)}, 10, 10, 9, 'jpeg')`,
    );
    mkdirSync(join(TEST_MEDIA_DIR, photo(n)), { recursive: true });
    writeFileSync(join(TEST_MEDIA_DIR, photo(n), "large.jpg"), "foto");
  }
  for (const [dir, file] of [
    ["voice", voiceFile],
    ["music", musicPath],
  ] as const) {
    mkdirSync(join(TEST_MEDIA_DIR, dir), { recursive: true });
    writeFileSync(file, "suara");
  }
  await ctx.db.execute(
    sql.raw(`
    insert into events (id, slug, name, starts_at) values
      ('${EVENT}', 'resepsi', 'Resepsi', '2027-05-23T03:00:00.123456Z'), ('${EVENT2}', 'akad', 'Akad', null);
    insert into guest_groups (id, name) values ('${GROUP}', 'Keluarga'), ('${GROUP2}', 'Kantor');
    insert into group_events values ('${GROUP}', '${EVENT}'), ('${GROUP2}', '${EVENT2}');
    insert into group_sessions (group_id, event_id, starts_at) values ('${GROUP}', '${EVENT}', now());
    insert into guests (id, code, display_name, group_id) values
      ('${SARI}', 'SARI22', 'Sari', '${GROUP}'), ('${BUDI}', 'BUDI22', 'Budi', '${GROUP}');
    insert into guest_events (guest_id, event_id, sent_at, sent_via, reminded_at) values
      ('${SARI}', '${EVENT}', now(), 'whatsapp', now()), ('${BUDI}', '${EVENT}', null, null, null);
    insert into rsvps (guest_id, event_id, status, pax) values ('${SARI}', '${EVENT}', 'hadir', 1);
    insert into message_templates (event_id, body) values ('${EVENT}', 'Halo {panggilan}');
    insert into vendor_categories (id, name) values ('${CATEGORY}', 'Katering'), ('${uid(50)}', 'Musik');
    insert into vendors (id, category_id, name, price, is_selected) values
      ('${VENDOR}', '${CATEGORY}', 'Katering Nikmat', 50000000, true);
    insert into vendor_payments (id, vendor_id, paid_on, amount, kind, proof_media_id) values
      ('${PAYMENT}', '${VENDOR}', '2026-12-01', 5000000, 'dp', '${photo(1)}');
    insert into rundown_items (id, event_id, time, title, vendor_id) values
      ('${ITEM}', '${EVENT}', '09:00', 'Makan', '${VENDOR}');
    insert into story_items (id, sort_order, title, photo_media_id) values ('${ITEM}', 3, 'Bertemu', '${photo(2)}');
    insert into gallery_items (id, sort_order, photo_media_id) values ('${ITEM}', 1, '${photo(3)}');
    insert into gift_accounts (id, sort_order, kind, provider, account_name, account_number, qr_media_id)
      values ('${ITEM}', 1, 'bank', 'BCA', 'Hasri', '123', '${photo(4)}');
    insert into faq_items (id, sort_order, question, answer) values ('${ITEM}', 1, 'Parkir?', 'Ada');
    insert into wishlist_items (id, sort_order, name, photo_media_id) values ('${WISH}', 1, 'Panci', '${photo(5)}');
    insert into received_gifts (id, guest_id, giver_name, kind, item_description, received_on) values
      ('${GIFT}', '${SARI}', 'Sari', 'barang', 'Panci', '2026-12-01');
    insert into wishlist_claims (wish_id, guest_id, quantity, received_gift_id) values
      ('${WISH}', '${SARI}', 1, '${GIFT}');
    insert into moodboard_colors (id, sort_order, name, hex) values ('${ITEM}', 1, 'Krem', '#F4ECDF');
    insert into moodboard_sections (id, kind, sort_order, title) values ('${SECTION}', 'gaya', 1, 'Dekorasi');
    insert into moodboard_photos (id, section_id, sort_order, media_id) values
      ('${ITEM}', '${SECTION}', 1, '${photo(6)}'), ('${uid(51)}', '${SECTION}', 2, '${photo(7)}');
    insert into panitia_members (id, name, token) values ('${MEMBER}', 'Andi', 'token-andi');
    insert into panitia_tasks (id, title, member_id) values ('${ITEM}', 'Sewa kursi', '${MEMBER}');
    insert into doorprize_prizes (id, name) values ('${PRIZE}', 'Kipas');
    insert into doorprize_winners (id, prize_id, guest_id) values ('${WINNER}', '${PRIZE}', '${SARI}');
    insert into seserahan_items (id, category, name) values ('${ITEM}', 'seserahan', 'Mukena');
    insert into devices (id, name, kind, status, token_hash) values ('${DEVICE}', 'HP Meja', 'buwuh', 'revoked', 'x');
    insert into buwuh_entries (id, name, amount, items, device_id, recorded_at) values
      ('${ITEM}', 'Pak Karto', 50000, '[]', '${DEVICE}', now());
    insert into booth_photos (id, media_id, frame, device_id, taken_at) values
      ('${BOOTH}', '${photo(8)}', 'poster', '${DEVICE}', now());
    insert into voice_messages (id, guest_id, duration_ms, mime_type, size_bytes) values
      ('${VOICE}', '${SARI}', 1000, 'audio/webm', 5);
    insert into guest_uploads (id, guest_id, media_id) values ('${ITEM}', '${SARI}', '${photo(9)}');
    insert into guestbook (id, guest_id, name, message) values ('${TALK}', '${SARI}', 'Sari', 'Selamat');
    insert into guestbook (id, guest_id, name, message, parent_id) values
      ('${uid(52)}', '${BUDI}', 'Budi', 'Amin', '${TALK}');
    insert into invitation_cover (id, greeting, music_file, music_name) values (1, 'Halo', '${MUSIC}', 'lagu.mp3');
  `),
  );
}

/** Kolom yang memang berubah saat dihapus lalu dikembalikan (penanda sinkron dan waktu ubah). */
const VOLATILE = ["rev", "updated_at"];

/** Seluruh isi database per tabel, untuk dibandingkan sebelum dan sesudah. */
async function dump() {
  const tables = await ctx.db.execute<{ name: string }>(sql`
    select tablename as name from pg_tables where schemaname = 'public'
      and tablename not like 'undo\_%' and tablename not in ('admin_sessions') order by 1
  `);
  const all: Record<string, string[]> = {};
  for (const { name } of tables) {
    const rows = await ctx.db.execute<{ row: Record<string, unknown> }>(
      sql`select to_jsonb(t) as row from ${sql.identifier(name)} t`,
    );
    all[name] = Array.from(rows, ({ row }) =>
      JSON.stringify(Object.entries(row).filter(([key]) => !VOLATILE.includes(key))),
    ).sort();
  }
  return all;
}

/** Alamat hapus tiap jenis data. */
const DELETES: [string, string][] = [
  ["acara", `/events/${EVENT}`],
  ["tamu", `/guests/${SARI}`],
  ["kelompok beserta tamunya", `/groups/${GROUP}?moveTo=${GROUP2}`],
  ["kategori vendor", `/vendors/categories/${uid(50)}`],
  ["vendor terpilih", `/vendors/${VENDOR}`],
  ["pembayaran vendor", `/vendors/${VENDOR}/payments/${PAYMENT}`],
  ["rundown", `/rundown/items/${ITEM}`],
  ["cerita", `/invitation/story/${ITEM}`],
  ["galeri", `/invitation/gallery/${ITEM}`],
  ["rekening", `/invitation/gifts/${ITEM}`],
  ["pertanyaan", `/invitation/faqs/${ITEM}`],
  ["wishlist", `/invitation/wishes/${WISH}`],
  ["musik", "/invitation/music"],
  ["hadiah masuk", `/received-gifts/${GIFT}`],
  ["warna moodboard", `/moodboard/colors/${ITEM}`],
  ["bagian moodboard", `/moodboard/sections/${SECTION}`],
  ["foto moodboard", `/moodboard/photos/${ITEM}`],
  ["anggota panitia", `/panitia/members/${MEMBER}`],
  ["tugas", `/panitia/tasks/${ITEM}`],
  ["hadiah doorprize", `/doorprize/prizes/${PRIZE}`],
  ["pemenang doorprize", `/doorprize/winners/${WINNER}`],
  ["seserahan", `/seserahan/${ITEM}`],
  ["buwuh", `/buwuh/${ITEM}`],
  ["foto booth", `/booth/photos/${BOOTH}`],
  ["pesan suara", `/voice/${VOICE}`],
  ["foto tamu", `/guest-uploads/${ITEM}`],
  ["ucapan dan balasannya", `/guestbook/${TALK}`],
  ["perangkat", `/devices/${DEVICE}`],
];

async function remove(path: string) {
  const res = await api.delete(path);
  expect(res.status, path).toBe(200);
  const { undoId } = await read<{ undoId: string }>(res);
  expect(undoId, path).toBeTruthy();
  return undoId;
}
const later = () => Date.now() + UNDO_TTL_MS + 1_000;

beforeEach(async () => {
  api = await loggedInClient(ctx);
  await seed();
});

describe("urungkan hapus", () => {
  it("mengembalikan setiap jenis data persis seperti sebelum dihapus", async () => {
    const before = await dump();
    for (const [name, path] of DELETES) {
      const undoId = await remove(path);
      expect(await dump(), `${name} terhapus`).not.toEqual(before);
      expect((await api.post(`/undo/${undoId}`)).status, name).toBe(200);
      expect(await dump(), name).toEqual(before);
    }
    // Tidak ada salinan tersisa, dan membersihkan tidak menyentuh berkas data yang sudah kembali.
    expect(await purgeUndo(ctx.db, TEST_MEDIA_DIR, later())).toBe(0);
    for (let n = 1; n <= 9; n++) expect(existsSync(join(TEST_MEDIA_DIR, photo(n)))).toBe(true);
    expect(existsSync(voiceFile) && existsSync(musicPath)).toBe(true);
  });

  it("berkas ditahan selama bisa diurungkan, lalu dibuang permanen", async () => {
    const undoId = await remove(`/moodboard/sections/${SECTION}`);
    await remove(`/voice/${VOICE}`);
    await remove("/invitation/music");
    expect(await purgeUndo(ctx.db, TEST_MEDIA_DIR)).toBe(0);
    for (const n of [6, 7]) expect(existsSync(join(TEST_MEDIA_DIR, photo(n)))).toBe(true);
    expect(existsSync(voiceFile) && existsSync(musicPath)).toBe(true);
    // Gambarnya juga tidak bisa dihapus lewat pustaka media selama masih ditahan.
    expect((await api.delete(`/media/${photo(6)}`)).status).toBe(409);

    expect(await purgeUndo(ctx.db, TEST_MEDIA_DIR, later())).toBe(3);
    for (const n of [6, 7]) expect(existsSync(join(TEST_MEDIA_DIR, photo(n)))).toBe(false);
    expect(existsSync(voiceFile) || existsSync(musicPath)).toBe(false);
    expect(existsSync(join(TEST_MEDIA_DIR, photo(5)))).toBe(true);
    expect((await api.post(`/undo/${undoId}`)).status).toBe(404);
  });

  it("hanya berlaku sekali, dan ditolak utuh bila data lain sudah berubah", async () => {
    const faq = await remove(`/invitation/faqs/${ITEM}`);
    const twice = await Promise.all([api.post(`/undo/${faq}`), api.post(`/undo/${faq}`)]);
    expect(twice.map((res) => res.status).sort()).toEqual([200, 404]);

    // Nama kategori yang sama sudah dibuat lagi.
    const category = await remove(`/vendors/categories/${uid(50)}`);
    expect((await api.post("/vendors/categories", { name: "Musik" })).status).toBe(201);
    const before = await dump();
    expect((await api.post(`/undo/${category}`)).status).toBe(409);
    expect(await dump()).toEqual(before);

    // Induknya ikut dihapus.
    const photoUndo = await remove(`/moodboard/photos/${ITEM}`);
    await remove(`/moodboard/sections/${SECTION}`);
    expect((await api.post(`/undo/${photoUndo}`)).status).toBe(409);
  });

  it("hapus yang gagal tidak meninggalkan salinan", async () => {
    expect((await api.delete(`/groups/${GROUP}`)).status).toBe(409);
    expect((await api.delete(`/invitation/story/${uid(99)}`)).status).toBe(404);
    expect((await api.delete(`/vendors/categories/${CATEGORY}`)).status).toBe(409);
    const left = await ctx.db.execute(sql`select 1 from undo_entries`);
    expect(left).toHaveLength(0);
  });

  it("perlu login dan salinannya tidak ikut diekspor", async () => {
    const undoId = await remove(`/panitia/members/${MEMBER}`);
    expect((await adminClient(ctx.makeApp(), "").post(`/undo/${undoId}`)).status).toBe(401);
    const data = await (await api.get("/export/data.json")).text();
    expect(data).not.toContain("token-andi");
    expect(data).not.toContain("undo_entries");
  });
});
