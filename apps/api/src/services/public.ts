import {
  formatEventDate,
  type GuestbookEntry,
  type GuestbookListResponse,
  type GuestbookPostRequest,
  isRsvpClosed,
  MAX_PAX,
  type RsvpRequest,
  type RsvpStatus,
  rsvpLastDay,
  type TicketResponse,
} from "@wedding/shared";
import { and, asc, count, desc, eq, getTableColumns, inArray, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  events,
  groupSessions,
  guestbook,
  guestEvents,
  guestGroups,
  guests,
  rsvps,
} from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { getSettings } from "./settings.js";

/** Tamu aktif menurut kode. Dipakai tiket, RSVP, dan ucapan. */
export async function findGuestByCode(db: Db, code: string) {
  const [guest] = await db.select().from(guests).where(eq(guests.code, code)).limit(1);
  if (!guest || guest.deletedAt) return null;
  return guest;
}

const notFound = () => new AppError(404, "NOT_FOUND", "Tiket tidak ditemukan");

/** Isi halaman /u/KODE. Sengaja tanpa HP/Instagram. */
export async function getTicket(db: Db, code: string): Promise<TicketResponse> {
  const guest = await findGuestByCode(db, code);
  if (!guest?.code) throw notFound();

  const group = guest.groupId
    ? (await db.select().from(guestGroups).where(eq(guestGroups.id, guest.groupId)).limit(1))[0]
    : undefined;

  const invited = await db
    .select({ event: events })
    .from(guestEvents)
    .innerJoin(events, eq(events.id, guestEvents.eventId))
    .where(eq(guestEvents.guestId, guest.id))
    .orderBy(asc(events.startsAt), asc(events.name));
  const eventIds = invited.map((row) => row.event.id);

  const sessions =
    group && eventIds.length
      ? await db
          .select()
          .from(groupSessions)
          .where(and(eq(groupSessions.groupId, group.id), inArray(groupSessions.eventId, eventIds)))
      : [];
  const answers = eventIds.length
    ? await db
        .select()
        .from(rsvps)
        .where(and(eq(rsvps.guestId, guest.id), inArray(rsvps.eventId, eventIds)))
    : [];

  const couple = await getSettings(db);
  return {
    guest: {
      code: guest.code,
      displayName: guest.displayName,
      isRombongan: guest.isRombongan,
      groupName: group?.name ?? null,
    },
    couple: couple ? { groomName: couple.groomName, brideName: couple.brideName } : null,
    events: invited.map(({ event }) => {
      const session = sessions.find((s) => s.eventId === event.id);
      const answer = answers.find((a) => a.eventId === event.id);
      return {
        id: event.id,
        name: event.name,
        startsAt: event.startsAt?.toISOString() ?? null,
        endsAt: event.endsAt?.toISOString() ?? null,
        venueName: event.venueName,
        address: event.address,
        mapsUrl: event.mapsUrl,
        checkinEnabled: event.checkinEnabled,
        hasRsvp: event.hasRsvp,
        session: session
          ? {
              startsAt: session.startsAt.toISOString(),
              endsAt: session.endsAt?.toISOString() ?? null,
            }
          : null,
        rsvp: answer ? { status: answer.status as RsvpStatus, pax: answer.pax } : null,
      };
    }),
  };
}

/** Jumlah orang yang disimpan: 0 bila tidak hadir; tamu biasa selalu 1; rombongan sesuai isian. */
function rsvpPax(status: RsvpStatus, isRombongan: boolean, pax: number | undefined) {
  if (status === "tidak_hadir") return 0;
  if (!isRombongan) return 1;
  return Math.min(MAX_PAX, Math.max(1, pax ?? 1));
}

export async function submitRsvp(db: Db, input: RsvpRequest & { code: string }) {
  const guest = await findGuestByCode(db, input.code);
  if (!guest) throw notFound();
  return saveRsvp(db, guest, input, "tamu");
}

/**
 * Menyimpan jawaban RSVP seorang tamu aktif. Dipakai halaman tamu dan admin (yang mencatat
 * jawaban atas nama tamu) dengan aturan yang sama, kecuali batas waktu: setelah RSVP
 * ditutup hanya admin yang masih bisa mencatat.
 */
export async function saveRsvp(
  db: Db,
  guest: { id: string; isRombongan: boolean },
  input: Pick<RsvpRequest, "eventId" | "status" | "pax">,
  by: "tamu" | "admin",
) {
  const [row] = await db
    .select({ event: events })
    .from(guestEvents)
    .innerJoin(events, eq(events.id, guestEvents.eventId))
    .where(and(eq(guestEvents.guestId, guest.id), eq(guestEvents.eventId, input.eventId)))
    .limit(1);
  if (!row) {
    const who = by === "admin" ? "Tamu" : "Anda";
    throw new AppError(400, "VALIDATION_ERROR", `${who} tidak diundang ke acara ini`);
  }
  if (!row.event.hasRsvp) {
    throw new AppError(400, "VALIDATION_ERROR", "Acara ini tidak memakai konfirmasi kehadiran");
  }
  const startsAt = row.event.startsAt?.toISOString() ?? null;
  if (by === "tamu" && isRsvpClosed(startsAt)) {
    throw new AppError(
      409,
      "CONFLICT",
      `Konfirmasi kehadiran sudah ditutup ${formatEventDate(rsvpLastDay(startsAt))}`,
    );
  }

  const pax = rsvpPax(input.status, guest.isRombongan, input.pax);
  await db
    .insert(rsvps)
    .values({ guestId: guest.id, eventId: input.eventId, status: input.status, pax })
    .onConflictDoUpdate({
      target: [rsvps.guestId, rsvps.eventId],
      set: { status: input.status, pax, submittedAt: new Date() },
    });
  return { status: input.status, pax };
}

const toEntry = (row: typeof guestbook.$inferSelect): GuestbookEntry => ({
  id: row.id,
  parentId: row.parentId,
  name: row.name,
  message: row.message,
  reply: row.reply,
  repliedAt: row.repliedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

/** Batas balasan per ucapan: tanpa ini satu utas bisa membengkak dan memperberat setiap halaman. */
export const MAX_REPLIES = 50;

/** Ucapan utama terbaru dulu, masing-masing dengan balasan tamu (terlama dulu). */
export async function listGuestbook(
  db: Db,
  page: number,
  pageSize: number,
): Promise<GuestbookListResponse> {
  const where = and(eq(guestbook.isHidden, false), isNull(guestbook.parentId));
  const [totalRow] = await db.select({ total: count() }).from(guestbook).where(where);
  const rows = await db
    .select()
    .from(guestbook)
    .where(where)
    .orderBy(desc(guestbook.createdAt), desc(guestbook.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const ids = rows.map((r) => r.id);
  // Paling banyak MAX_REPLIES balasan terbaru per ucapan, supaya ukuran respons tetap terbatas.
  const ranked = db
    .select({
      ...getTableColumns(guestbook),
      rn: sql<number>`row_number() over (partition by ${guestbook.parentId} order by ${guestbook.createdAt} desc, ${guestbook.id} desc)`.as(
        "rn",
      ),
    })
    .from(guestbook)
    .where(and(inArray(guestbook.parentId, ids), eq(guestbook.isHidden, false)))
    .as("ranked");
  const replies = ids.length
    ? await db
        .select()
        .from(ranked)
        .where(lte(ranked.rn, MAX_REPLIES))
        .orderBy(asc(ranked.createdAt), asc(ranked.id))
    : [];
  const items = rows.map((r) => ({
    ...toEntry(r),
    replies: replies.filter((x) => x.parentId === r.id).map(toEntry),
  }));
  return { items, total: totalRow?.total ?? 0, page, pageSize };
}

/** Ucapan induk yang tampil untuk dibalas. Balasan atas balasan menempel ke ucapan utamanya. */
async function replyRoot(db: Db, parentId: string) {
  const [parent] = await db.select().from(guestbook).where(eq(guestbook.id, parentId)).limit(1);
  const rootId = parent?.parentId ?? parent?.id;
  const [root] = rootId
    ? await db.select().from(guestbook).where(eq(guestbook.id, rootId)).limit(1)
    : [];
  if (!parent || parent.isHidden || !root || root.isHidden) {
    throw new AppError(404, "NOT_FOUND", "Ucapan yang dibalas tidak ditemukan");
  }
  return root.id;
}

/** `guest` null = pengunjung umum di halaman `/` (nama wajib, sudah divalidasi skema). */
export async function postGuestbook(
  db: Db,
  input: Pick<GuestbookPostRequest, "message" | "parentId"> & { name: string | null },
  guest: { id: string; displayName: string } | null,
) {
  const name = input.name ?? guest?.displayName;
  if (!name) throw new AppError(400, "VALIDATION_ERROR", "Nama wajib diisi");
  const parentId = input.parentId ? await replyRoot(db, input.parentId) : null;
  if (parentId) {
    const [row] = await db
      .select({ n: count() })
      .from(guestbook)
      .where(and(eq(guestbook.parentId, parentId), eq(guestbook.isHidden, false)));
    if ((row?.n ?? 0) >= MAX_REPLIES) {
      throw new AppError(409, "CONFLICT", "Balasan untuk ucapan ini sudah penuh");
    }
  }
  const [row] = await db
    .insert(guestbook)
    .values({
      guestId: guest?.id ?? null,
      parentId,
      name,
      message: input.message,
    })
    .returning();
  if (!row) throw new Error("Gagal menyimpan ucapan");
  return toEntry(row);
}
