import {
  type Cover,
  type CoverData,
  type Extras,
  type ExtrasData,
  type GiftsResponse,
  type InvitationResponse,
  type InvitationTexts,
  type LayoutResponse,
  type Live,
  type LiveData,
  resolveInvitationTexts,
  SECTION_KEYS,
  type Section,
  type SectionKey,
} from "@wedding/shared";
import { asc, eq, min } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { events, invitationCover, invitationSections, media, settings } from "../db/schema.js";
import { AppError } from "../http/errors.js";
import {
  assertPhotoUsable,
  getCouple,
  listFaqs,
  listGallery,
  listGifts,
  listStory,
  listWishes,
  toRef,
} from "./invitation.js";
import { discardMedia } from "./media.js";
import { getMusic } from "./music.js";

type InvitationTextsSaved = Partial<InvitationTexts>;

// --- Sampul ---------------------------------------------------------------------------------------

export async function getCover(db: Db): Promise<Cover> {
  const [row] = await db
    .select({ cover: invitationCover, photo: media })
    .from(invitationCover)
    .leftJoin(media, eq(media.id, invitationCover.photoMediaId))
    .limit(1);
  return { greeting: row?.cover.greeting ?? null, photo: toRef(row?.photo ?? null) };
}

export async function saveCover(db: Db, dir: string, input: CoverData): Promise<Cover> {
  const [existing] = await db.select().from(invitationCover).limit(1);
  await assertPhotoUsable(db, input.photoMediaId, existing?.photoMediaId ?? null);

  const values = {
    greeting: input.greeting,
    photoMediaId: input.photoMediaId,
    updatedAt: new Date(),
  };
  await db
    .insert(invitationCover)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: invitationCover.id, set: values });

  if (existing?.photoMediaId && existing.photoMediaId !== input.photoMediaId) {
    await discardMedia(db, dir, existing.photoMediaId);
  }
  return getCover(db);
}

// --- Siaran langsung ------------------------------------------------------------------------------

export async function getLive(db: Db): Promise<Live | null> {
  const [row] = await db.select().from(invitationCover).limit(1);
  return row?.liveUrl ? { url: row.liveUrl, note: row.liveNote } : null;
}

export async function saveLive(db: Db, input: LiveData): Promise<Live | null> {
  const values = {
    liveUrl: input.url,
    liveNote: input.url ? input.note : null,
    updatedAt: new Date(),
  };
  await db
    .insert(invitationCover)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: invitationCover.id, set: values });
  return getLive(db);
}

// --- Isian lain (Instagram cerita, alamat kirim kado) ---------------------------------------------

export async function getExtras(db: Db): Promise<Extras> {
  const [row] = await db.select().from(invitationCover).limit(1);
  const photo = async (id: string | null | undefined) => {
    if (!id) return null;
    const [m] = await db.select().from(media).where(eq(media.id, id)).limit(1);
    return toRef(m ?? null);
  };
  return {
    storyInstagram: row?.storyInstagram ?? null,
    giftAddressName: row?.giftAddressName ?? null,
    giftAddress: row?.giftAddress ?? null,
    openingPhoto: await photo(row?.openingPhotoMediaId),
    closingPhoto: await photo(row?.closingPhotoMediaId),
    storyIgPhoto: await photo(row?.storyIgPhotoMediaId),
  };
}

export async function saveExtras(db: Db, dir: string, input: ExtrasData): Promise<Extras> {
  const [existing] = await db.select().from(invitationCover).limit(1);
  const photos = [
    [existing?.openingPhotoMediaId ?? null, input.openingPhotoMediaId],
    [existing?.closingPhotoMediaId ?? null, input.closingPhotoMediaId],
    [existing?.storyIgPhotoMediaId ?? null, input.storyIgPhotoMediaId],
  ] as const;
  for (const [old, now] of photos) await assertPhotoUsable(db, now, old);
  const chosen = photos.flatMap(([, now]) => now ?? []);
  if (new Set(chosen).size < chosen.length) {
    throw new AppError(409, "CONFLICT", "Gambar ini sudah dipakai di bagian lain");
  }
  const values = { ...input, updatedAt: new Date() };
  await db
    .insert(invitationCover)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: invitationCover.id, set: values });
  // Foto lama yang diganti atau dilepas tidak dipakai lagi: hapus berkasnya.
  for (const [old, now] of photos) {
    if (old && old !== now) await discardMedia(db, dir, old);
  }
  return getExtras(db);
}

// --- Teks halaman ---------------------------------------------------------------------------------

export async function getTexts(db: Db): Promise<InvitationTextsSaved> {
  const [row] = await db.select({ texts: invitationCover.texts }).from(invitationCover).limit(1);
  return row?.texts ?? {};
}

export async function saveTexts(
  db: Db,
  texts: InvitationTextsSaved,
): Promise<InvitationTextsSaved> {
  await db
    .insert(invitationCover)
    .values({ id: 1, texts, updatedAt: new Date() })
    .onConflictDoUpdate({ target: invitationCover.id, set: { texts, updatedAt: new Date() } });
  return getTexts(db);
}

// --- Susunan bagian -------------------------------------------------------------------------------

/**
 * Semua bagian berurutan: yang tersimpan menurut urutannya. Bagian yang belum tersimpan (baru ada
 * setelah susunan terakhir disimpan) disisipkan setelah pendahulunya di urutan bawaan.
 */
export async function getSections(db: Db): Promise<Section[]> {
  const rows = await db
    .select()
    .from(invitationSections)
    .orderBy(asc(invitationSections.sortOrder), asc(invitationSections.key));
  const known = new Set<string>(SECTION_KEYS);
  const saved = rows
    .filter((row) => known.has(row.key))
    .map((row) => ({ key: row.key as SectionKey, visible: row.isVisible }));
  SECTION_KEYS.forEach((key, index) => {
    if (saved.some((s) => s.key === key)) return;
    const before = saved.findIndex((s) => s.key === SECTION_KEYS[index - 1]);
    saved.splice(before + 1, 0, { key, visible: true });
  });
  return saved;
}

export async function saveSections(db: Db, items: Section[]): Promise<Section[]> {
  await db.transaction(async (tx) => {
    await tx.delete(invitationSections);
    await tx.insert(invitationSections).values(
      items.map((item, index) => ({
        key: item.key,
        sortOrder: index + 1,
        isVisible: item.visible,
      })),
    );
  });
  return getSections(db);
}

export async function getLayout(db: Db): Promise<LayoutResponse> {
  return {
    cover: await getCover(db),
    sections: await getSections(db),
    live: await getLive(db),
    music: await getMusic(db),
    extras: await getExtras(db),
    texts: await getTexts(db),
  };
}

// --- Untuk tamu -----------------------------------------------------------------------------------

export async function getInvitation(db: Db): Promise<InvitationResponse> {
  // Tanggal cadangan bila acara Resepsi belum bertanggal: acara pertama.
  const [first] = await db.select({ at: min(events.startsAt) }).from(events);
  const [config] = await db
    .select({ groom: settings.groomName, bride: settings.brideName })
    .from(settings)
    .limit(1);
  const extras = await getExtras(db);
  const eventRows = await db.select().from(events).orderBy(asc(events.startsAt), asc(events.name));
  return {
    couple: await getCouple(db),
    names: config ? { groom: config.groom, bride: config.bride } : null,
    story: await listStory(db),
    storyInstagram: extras.storyInstagram,
    storyIgPhoto: extras.storyIgPhoto,
    openingPhoto: extras.openingPhoto,
    closingPhoto: extras.closingPhoto,
    texts: resolveInvitationTexts(await getTexts(db)),
    gallery: await listGallery(db),
    faqs: await listFaqs(db),
    events: eventRows.map((e) => ({
      id: e.id,
      name: e.name,
      startsAt: e.startsAt?.toISOString() ?? null,
      endsAt: e.endsAt?.toISOString() ?? null,
      venueName: e.venueName,
      address: e.address,
      mapsUrl: e.mapsUrl,
    })),
    cover: await getCover(db),
    sections: await getSections(db),
    live: await getLive(db),
    musicUrl: (await getMusic(db))?.url ?? null,
    eventDate: first?.at?.toISOString() ?? null,
  };
}

/** Tanda kasih untuk tamu berkode (rute publik memeriksa kodenya dulu). */
export async function getGifts(db: Db): Promise<GiftsResponse> {
  const extras = await getExtras(db);
  return {
    gifts: await listGifts(db),
    wishes: await listWishes(db),
    address: extras.giftAddress
      ? { name: extras.giftAddressName, address: extras.giftAddress }
      : null,
  };
}

/**
 * Isi undangan sama untuk semua pengunjung tetapi butuh ±10 kueri. Saat undangan baru disebar,
 * ribuan orang membukanya bersamaan; tanpa cache API melambat sampai puluhan detik (diukur dengan
 * `pnpm e2e:load`). Hasil disimpan sebentar dan permintaan yang datang bersamaan menunggu satu kueri
 * yang sama. Setiap perubahan oleh admin dan setiap pilihan hadiah tamu membuang cache, jadi
 * perubahan langsung terlihat; TTL hanya jaring pengaman.
 */
export type InvitationCache = {
  /** JSON siap kirim: disusun sekali per isi cache, bukan sekali per pengunjung. */
  get: () => Promise<string>;
  invalidate: () => void;
};

export function createInvitationCache(db: Db, ttlMs = 5_000): InvitationCache {
  let entry: { at: number; value: Promise<string> } | null = null;
  return {
    get() {
      if (!entry || Date.now() - entry.at > ttlMs) {
        const value = getInvitation(db).then((body) => JSON.stringify(body));
        entry = { at: Date.now(), value };
        // Gagal (mis. database sesaat tidak terjangkau) tidak boleh tersimpan.
        value.catch(() => {
          if (entry?.value === value) entry = null;
        });
      }
      return entry.value;
    },
    invalidate() {
      entry = null;
    },
  };
}
