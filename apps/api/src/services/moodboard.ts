import { randomBytes } from "node:crypto";
import {
  MOODBOARD_STARTER,
  type Moodboard,
  type MoodboardColor,
  type MoodboardColorData,
  type MoodboardConceptData,
  type MoodboardKind,
  type MoodboardSection,
  type MoodboardSectionData,
  mediaUrl,
} from "@wedding/shared";
import { and, asc, eq, max } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  events,
  media,
  moodboardColors,
  moodboardConfig,
  moodboardPhotos,
  moodboardSections,
} from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { discardMedia } from "./media.js";
import { coupleName, getSettings } from "./settings.js";

const newToken = () => randomBytes(16).toString("base64url");
const sectionNotFound = () => new AppError(404, "NOT_FOUND", "Bagian moodboard tidak ditemukan");
const photoNotFound = () => new AppError(404, "NOT_FOUND", "Foto moodboard tidak ditemukan");
const colorNotFound = () => new AppError(404, "NOT_FOUND", "Warna tidak ditemukan");

type MediaRow = typeof media.$inferSelect;
const toRef = (row: MediaRow) => ({
  id: row.id,
  width: row.width,
  height: row.height,
  large: mediaUrl(row.id, "large"),
  thumb: mediaUrl(row.id, "thumb"),
});

// --- Konfigurasi dan token ------------------------------------------------------------------------

async function getConfig(db: Db) {
  const [row] = await db.select().from(moodboardConfig).where(eq(moodboardConfig.id, 1));
  if (row) return row;
  // Pertama kali dibuka: buat pengaturan dan bagian-bagian awal (sekali saja, jadi bagian yang
  // sengaja dihapus admin tidak muncul lagi).
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(moodboardConfig)
      .values({ id: 1, token: newToken() })
      .onConflictDoNothing()
      .returning({ id: moodboardConfig.id });
    if (!created) return;
    const order: Record<MoodboardKind, number> = { gaya: 0, momen: 0 };
    await tx.insert(moodboardSections).values(
      MOODBOARD_STARTER.map((s) => {
        order[s.kind] += 1;
        return { kind: s.kind, title: s.title, sortOrder: order[s.kind] };
      }),
    );
  });
  const [saved] = await db.select().from(moodboardConfig).where(eq(moodboardConfig.id, 1));
  if (!saved) throw new Error("Gagal membuat pengaturan moodboard");
  return saved;
}

export async function resetMoodboardToken(db: Db): Promise<string> {
  await getConfig(db);
  const token = newToken();
  await db.update(moodboardConfig).set({ token }).where(eq(moodboardConfig.id, 1));
  return token;
}

export async function moodboardTokenMatches(db: Db, token: string) {
  const [row] = await db.select().from(moodboardConfig).where(eq(moodboardConfig.id, 1));
  return !!row && row.token === token;
}

async function assertMedia(db: Db, id: string) {
  const [row] = await db.select({ id: media.id }).from(media).where(eq(media.id, id));
  if (!row) throw new AppError(400, "VALIDATION_ERROR", "Gambar tidak ditemukan. Unggah ulang.");
}

export async function updateMoodboardConcept(db: Db, dir: string, input: MoodboardConceptData) {
  const config = await getConfig(db);
  if (input.coverMediaId) await assertMedia(db, input.coverMediaId);
  await db
    .update(moodboardConfig)
    .set({ concept: input.concept, coverMediaId: input.coverMediaId })
    .where(eq(moodboardConfig.id, 1));
  if (config.coverMediaId && config.coverMediaId !== input.coverMediaId) {
    await discardMedia(db, dir, config.coverMediaId);
  }
}

// --- Isi lengkap ----------------------------------------------------------------------------------

/** Isi moodboard untuk vendor (tanpa token). */
export async function getMoodboard(db: Db): Promise<Moodboard> {
  // Pengaturan dulu: saat pertama dibuka, bagian awal dibuat di sini sebelum dibaca.
  const config = await getConfig(db);
  const [settings, eventRows, colorRows, sectionRows, photoRows] = await Promise.all([
    getSettings(db),
    db.select().from(events).orderBy(asc(events.startsAt)),
    db.select().from(moodboardColors).orderBy(asc(moodboardColors.sortOrder)),
    db
      .select()
      .from(moodboardSections)
      .orderBy(asc(moodboardSections.kind), asc(moodboardSections.sortOrder)),
    db
      .select({ photo: moodboardPhotos, media })
      .from(moodboardPhotos)
      .innerJoin(media, eq(media.id, moodboardPhotos.mediaId))
      .orderBy(asc(moodboardPhotos.sortOrder)),
  ]);
  const cover = config.coverMediaId
    ? ((await db.select().from(media).where(eq(media.id, config.coverMediaId)))[0] ?? null)
    : null;

  return {
    couple: coupleName(settings),
    concept: config.concept,
    cover: cover ? toRef(cover) : null,
    events: eventRows.map((event) => ({
      id: event.id,
      name: event.name,
      startsAt: event.startsAt?.toISOString() ?? null,
      venueName: event.venueName,
    })),
    colors: colorRows.map(toColor),
    sections: sectionRows.map(
      (row): MoodboardSection => ({
        id: row.id,
        kind: row.kind as MoodboardKind,
        title: row.title,
        time: row.time,
        match: row.match as MoodboardSection["match"],
        notes: row.notes,
        songTitle: row.songTitle,
        songArtist: row.songArtist,
        songPart: row.songPart,
        sources: row.sources,
        photos: photoRows
          .filter((p) => p.photo.sectionId === row.id)
          .map((p) => ({ id: p.photo.id, caption: p.photo.caption, photo: toRef(p.media) })),
      }),
    ),
  };
}

export async function getMoodboardAdmin(db: Db) {
  const board = await getMoodboard(db);
  return { ...board, token: (await getConfig(db)).token };
}

// --- Palet ----------------------------------------------------------------------------------------

const toColor = (row: typeof moodboardColors.$inferSelect): MoodboardColor => ({
  id: row.id,
  name: row.name,
  hex: row.hex,
});

export async function createMoodboardColor(db: Db, input: MoodboardColorData) {
  const [last] = await db.select({ value: max(moodboardColors.sortOrder) }).from(moodboardColors);
  const [row] = await db
    .insert(moodboardColors)
    .values({ ...input, sortOrder: (last?.value ?? 0) + 1 })
    .returning();
  if (!row) throw new Error("Gagal menyimpan warna");
  return toColor(row);
}

export async function updateMoodboardColor(db: Db, id: string, input: MoodboardColorData) {
  const [row] = await db
    .update(moodboardColors)
    .set(input)
    .where(eq(moodboardColors.id, id))
    .returning();
  if (!row) throw colorNotFound();
  return toColor(row);
}

export async function deleteMoodboardColor(db: Db, id: string) {
  const [row] = await db
    .delete(moodboardColors)
    .where(eq(moodboardColors.id, id))
    .returning({ id: moodboardColors.id });
  if (!row) throw colorNotFound();
}

// --- Bagian ---------------------------------------------------------------------------------------

/** Jam hanya untuk momen; lagu juga hanya untuk momen. */
function normalizeSection(input: MoodboardSectionData): MoodboardSectionData {
  if (input.kind === "momen") return input;
  return { ...input, time: null, songTitle: null, songArtist: null, songPart: null };
}

export async function createMoodboardSection(db: Db, input: MoodboardSectionData) {
  const data = normalizeSection(input);
  const [last] = await db
    .select({ value: max(moodboardSections.sortOrder) })
    .from(moodboardSections)
    .where(eq(moodboardSections.kind, data.kind));
  const [row] = await db
    .insert(moodboardSections)
    .values({ ...data, sortOrder: (last?.value ?? 0) + 1 })
    .returning({ id: moodboardSections.id });
  if (!row) throw new Error("Gagal menyimpan bagian");
  return row.id;
}

export async function updateMoodboardSection(db: Db, id: string, input: MoodboardSectionData) {
  const data = normalizeSection(input);
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(moodboardSections)
      .where(eq(moodboardSections.id, id))
      .for("update");
    if (!current) throw sectionNotFound();
    let sortOrder = current.sortOrder;
    // Pindah jenis (gaya ↔ momen): taruh di urutan terakhir jenis barunya.
    if (current.kind !== data.kind) {
      const [last] = await tx
        .select({ value: max(moodboardSections.sortOrder) })
        .from(moodboardSections)
        .where(eq(moodboardSections.kind, data.kind));
      sortOrder = (last?.value ?? 0) + 1;
    }
    await tx
      .update(moodboardSections)
      .set({ ...data, sortOrder, updatedAt: new Date() })
      .where(eq(moodboardSections.id, id));
  });
}

/** Menghapus bagian beserta foto-fotonya (baris dan berkasnya). */
export async function deleteMoodboardSection(db: Db, dir: string, id: string) {
  const mediaIds = await db.transaction(async (tx) => {
    const photos = await tx
      .select({ mediaId: moodboardPhotos.mediaId })
      .from(moodboardPhotos)
      .where(eq(moodboardPhotos.sectionId, id));
    const [row] = await tx
      .delete(moodboardSections)
      .where(eq(moodboardSections.id, id))
      .returning({ id: moodboardSections.id });
    if (!row) throw sectionNotFound();
    return photos.map((p) => p.mediaId);
  });
  for (const mediaId of mediaIds) await discardMedia(db, dir, mediaId);
}

/** Urutan bagian dalam satu jenis; daftar harus berisi tepat semua bagian jenis itu. */
export async function reorderMoodboardSections(db: Db, kind: MoodboardKind, ids: string[]) {
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ id: moodboardSections.id })
      .from(moodboardSections)
      .where(eq(moodboardSections.kind, kind));
    assertSameSet(
      current.map((r) => r.id),
      ids,
    );
    for (const [index, id] of ids.entries()) {
      await tx
        .update(moodboardSections)
        .set({ sortOrder: index + 1 })
        .where(eq(moodboardSections.id, id));
    }
  });
}

function assertSameSet(current: string[], ids: string[]) {
  const same =
    ids.length === current.length &&
    new Set(ids).size === ids.length &&
    current.every((id) => ids.includes(id));
  if (!same) {
    throw new AppError(400, "VALIDATION_ERROR", "Daftar urutan sudah berubah. Muat ulang halaman.");
  }
}

// --- Foto -----------------------------------------------------------------------------------------

export async function addMoodboardPhoto(db: Db, sectionId: string, mediaId: string) {
  await assertMedia(db, mediaId);
  return db.transaction(async (tx) => {
    const [section] = await tx
      .select({ id: moodboardSections.id })
      .from(moodboardSections)
      .where(eq(moodboardSections.id, sectionId))
      .for("update");
    if (!section) throw sectionNotFound();
    const [last] = await tx
      .select({ value: max(moodboardPhotos.sortOrder) })
      .from(moodboardPhotos)
      .where(eq(moodboardPhotos.sectionId, sectionId));
    const [row] = await tx
      .insert(moodboardPhotos)
      .values({ sectionId, mediaId, sortOrder: (last?.value ?? 0) + 1 })
      .onConflictDoNothing()
      .returning({ id: moodboardPhotos.id });
    if (!row) throw new AppError(409, "CONFLICT", "Foto ini sudah dipakai");
    return row.id;
  });
}

export async function captionMoodboardPhoto(db: Db, id: string, caption: string | null) {
  const [row] = await db
    .update(moodboardPhotos)
    .set({ caption })
    .where(eq(moodboardPhotos.id, id))
    .returning({ id: moodboardPhotos.id });
  if (!row) throw photoNotFound();
}

export async function deleteMoodboardPhoto(db: Db, dir: string, id: string) {
  const [row] = await db
    .delete(moodboardPhotos)
    .where(eq(moodboardPhotos.id, id))
    .returning({ mediaId: moodboardPhotos.mediaId });
  if (!row) throw photoNotFound();
  await discardMedia(db, dir, row.mediaId);
}

/** Urutan foto dalam satu bagian; daftar harus berisi tepat semua foto bagian itu. */
export async function reorderMoodboardPhotos(db: Db, sectionId: string, ids: string[]) {
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ id: moodboardPhotos.id })
      .from(moodboardPhotos)
      .where(eq(moodboardPhotos.sectionId, sectionId));
    assertSameSet(
      current.map((r) => r.id),
      ids,
    );
    if (ids.length === 0) return;
    for (const [index, id] of ids.entries()) {
      await tx
        .update(moodboardPhotos)
        .set({ sortOrder: index + 1 })
        .where(and(eq(moodboardPhotos.id, id), eq(moodboardPhotos.sectionId, sectionId)));
    }
  });
}
