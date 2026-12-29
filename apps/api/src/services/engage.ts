import {
  type AdminGuestbookEntry,
  type AdminRsvpRequest,
  DEFAULT_PORTION_CONFIG,
  type PortionConfig,
  type RsvpListResponse,
  type RsvpStatus,
} from "@wedding/shared";
import { and, asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/client.js";
import {
  guestbook,
  guestEvents,
  guestGroups,
  guests,
  invitationOpens,
  portionConfig,
  rsvps,
} from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { logMessage } from "./guest-messages.js";
import { findRsvpEvent } from "./guests.js";
import { invitationSent } from "./invitation-opens.js";
import { saveRsvp } from "./public.js";

// --- RSVP ---------------------------------------------------------------------------------------

/** Acara RSVP yang diminta, atau yang pertama (menurut waktu mulai) bila tidak disebut. */
async function rsvpEvent(db: Db, eventId?: string) {
  const event = await findRsvpEvent(db, eventId);
  if (!event) {
    throw new AppError(
      409,
      "CONFLICT",
      "Belum ada acara dengan RSVP aktif. Aktifkan 'Ada RSVP' di menu Acara.",
    );
  }
  return event;
}

/** Admin mencatat jawaban RSVP atas nama tamu; tidak terikat batas waktu seperti halaman tamu. */
export async function recordRsvp(db: Db, input: AdminRsvpRequest) {
  const [guest] = await db
    .select({ id: guests.id, isRombongan: guests.isRombongan })
    .from(guests)
    .where(and(eq(guests.id, input.guestId), isNull(guests.deletedAt)))
    .limit(1);
  if (!guest) throw new AppError(404, "NOT_FOUND", "Tamu tidak ditemukan");
  return saveRsvp(db, guest, input, "admin");
}

/** Menghapus jawaban: tamu kembali "belum jawab". */
export async function clearRsvp(db: Db, guestId: string, eventId: string) {
  const deleted = await db
    .delete(rsvps)
    .where(and(eq(rsvps.guestId, guestId), eq(rsvps.eventId, eventId)))
    .returning({ guestId: rsvps.guestId });
  if (deleted.length === 0) throw new AppError(404, "NOT_FOUND", "Tamu ini belum menjawab");
}

export async function listRsvps(db: Db, eventId?: string): Promise<RsvpListResponse> {
  const event = await rsvpEvent(db, eventId);

  const rows = await db
    .select({
      guestId: guests.id,
      displayName: guests.displayName,
      isRombongan: guests.isRombongan,
      groupName: guestGroups.name,
      groupId: guests.groupId,
      code: guests.code,
      phone: guests.phone,
      remindedAt: guestEvents.remindedAt,
      sent: invitationSent,
      openedAt: invitationOpens.lastAt,
      status: rsvps.status,
      pax: rsvps.pax,
      submittedAt: rsvps.submittedAt,
    })
    .from(guestEvents)
    .innerJoin(guests, and(eq(guests.id, guestEvents.guestId), isNull(guests.deletedAt)))
    .leftJoin(guestGroups, eq(guestGroups.id, guests.groupId))
    .leftJoin(rsvps, and(eq(rsvps.guestId, guests.id), eq(rsvps.eventId, event.id)))
    .leftJoin(invitationOpens, eq(invitationOpens.guestId, guests.id))
    .where(eq(guestEvents.eventId, event.id))
    .orderBy(asc(guests.displayName), asc(guests.id));

  const totals = { invited: rows.length, hadir: 0, hadirPax: 0, tidakHadir: 0, ragu: 0, belum: 0 };
  for (const row of rows) {
    if (row.status === "hadir") {
      totals.hadir += 1;
      totals.hadirPax += row.pax ?? 0;
    } else if (row.status === "tidak_hadir") totals.tidakHadir += 1;
    else if (row.status === "ragu") totals.ragu += 1;
    else totals.belum += 1;
  }

  return {
    event,
    totals,
    portions: await getPortionConfig(db),
    items: rows.map((row) => ({
      guestId: row.guestId,
      displayName: row.displayName,
      groupName: row.groupName,
      isRombongan: row.isRombongan,
      status: (row.status as RsvpStatus | null) ?? null,
      pax: row.pax,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      code: row.code,
      phone: row.phone,
      groupId: row.groupId,
      remindedAt: row.remindedAt?.toISOString() ?? null,
      sent: row.sent,
      openedAt: row.openedAt?.toISOString() ?? null,
    })),
  };
}

/** Anggapan perkiraan porsi yang dipakai kedua admin; bawaan sampai pernah diubah. */
export async function getPortionConfig(db: Db): Promise<PortionConfig> {
  const [row] = await db.select().from(portionConfig).where(eq(portionConfig.id, 1));
  if (!row) return DEFAULT_PORTION_CONFIG;
  const { id: _id, ...config } = row;
  return config;
}

export async function savePortionConfig(db: Db, input: PortionConfig): Promise<PortionConfig> {
  await db
    .insert(portionConfig)
    .values({ id: 1, ...input })
    .onConflictDoUpdate({ target: portionConfig.id, set: input });
  return input;
}

/** Jumlah orang yang menjawab hadir di acara ini (tamu aktif saja). */
export async function rsvpHadirPax(db: Db, eventId: string): Promise<number> {
  const [row] = await db
    .select({ pax: sql<number>`coalesce(sum(${rsvps.pax}), 0)::int` })
    .from(rsvps)
    .innerJoin(guests, and(eq(guests.id, rsvps.guestId), isNull(guests.deletedAt)))
    .where(and(eq(rsvps.eventId, eventId), eq(rsvps.status, "hadir")));
  return row?.pax ?? 0;
}

// --- Ucapan -------------------------------------------------------------------------------------

const parent = alias(guestbook, "parent");
const adminCols = { row: guestbook, parentName: parent.name };

const toAdminEntry = ({
  row,
  parentName,
}: {
  row: typeof guestbook.$inferSelect;
  parentName: string | null;
}): AdminGuestbookEntry => ({
  id: row.id,
  parentId: row.parentId,
  parentName,
  name: row.name,
  message: row.message,
  reply: row.reply,
  repliedAt: row.repliedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  isHidden: row.isHidden,
  guestId: row.guestId,
});

export async function listGuestbookAdmin(
  db: Db,
  params: { page: number; pageSize: number; hidden?: boolean; q?: string },
) {
  const like = params.q ? `%${params.q.replace(/[\\%_]/g, "\\$&")}%` : null;
  const where = and(
    params.hidden === undefined ? undefined : eq(guestbook.isHidden, params.hidden),
    like ? or(ilike(guestbook.name, like), ilike(guestbook.message, like)) : undefined,
  );
  const [totalRow] = await db.select({ total: count() }).from(guestbook).where(where);
  const rows = await db
    .select(adminCols)
    .from(guestbook)
    .leftJoin(parent, eq(parent.id, guestbook.parentId))
    .where(where)
    .orderBy(desc(guestbook.createdAt), desc(guestbook.id))
    .limit(params.pageSize)
    .offset((params.page - 1) * params.pageSize);
  return {
    items: rows.map(toAdminEntry),
    total: totalRow?.total ?? 0,
    page: params.page,
    pageSize: params.pageSize,
  };
}

const missing = () => new AppError(404, "NOT_FOUND", "Ucapan tidak ditemukan");

async function adminEntry(db: Db, id: string) {
  const [row] = await db
    .select(adminCols)
    .from(guestbook)
    .leftJoin(parent, eq(parent.id, guestbook.parentId))
    .where(eq(guestbook.id, id))
    .limit(1);
  if (!row) throw missing();
  return toAdminEntry(row);
}

export async function replyGuestbook(db: Db, id: string, reply: string | null) {
  const [row] = await db
    .update(guestbook)
    .set({ reply, repliedAt: reply ? new Date() : null })
    .where(eq(guestbook.id, id))
    .returning({ id: guestbook.id });
  if (!row) throw missing();
  return adminEntry(db, id);
}

export async function hideGuestbook(db: Db, id: string, hidden: boolean) {
  const [row] = await db
    .update(guestbook)
    .set({ isHidden: hidden })
    .where(eq(guestbook.id, id))
    .returning({ id: guestbook.id });
  if (!row) throw missing();
  return adminEntry(db, id);
}

/** Menghapus ucapan beserta balasan tamu atasnya (cascade). */
export async function deleteGuestbook(db: Db, id: string) {
  const deleted = await db
    .delete(guestbook)
    .where(eq(guestbook.id, id))
    .returning({ id: guestbook.id });
  if (deleted.length === 0) throw missing();
}

/** Menandai (atau membatalkan) pengingat RSVP terkirim untuk satu tamu di satu acara. */
export async function markReminded(
  db: Db,
  adminId: string,
  guestId: string,
  eventId: string,
  reminded: boolean,
) {
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(guestEvents)
      .set({ remindedAt: reminded ? new Date() : null })
      .where(and(eq(guestEvents.guestId, guestId), eq(guestEvents.eventId, eventId)))
      .returning({ guestId: guestEvents.guestId });
    if (updated.length === 0) {
      throw new AppError(400, "VALIDATION_ERROR", "Tamu tidak diundang ke acara ini");
    }
    await logMessage(tx, {
      guestId,
      eventId,
      kind: "pengingat",
      adminId,
      sent: reminded,
      via: "whatsapp",
    });
  });
}
