import type { GuestMessageKind, QueueKind, SentVia } from "@wedding/shared";
import { and, count, eq, gte, type SQL, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { guestMessages } from "../db/schema.js";
import type { Executor } from "./checkin-log.js";
import { invitationSent } from "./invitation-opens.js";

const WIB_MS = 7 * 3600_000;
const DAY_MS = 86_400_000;
/** 00.00 WIB hari ini. */
const startOfTodayWib = (now: number) =>
  new Date(Math.floor((now + WIB_MS) / DAY_MS) * DAY_MS - WIB_MS);

/** Pesan WhatsApp yang ditandai terkirim hari ini oleh satu admin (satu admin = satu nomor). */
export async function countSentToday(db: Db, adminId: string, now = Date.now()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(guestMessages)
    .where(
      and(
        eq(guestMessages.adminId, adminId),
        eq(guestMessages.via, "whatsapp"),
        gte(guestMessages.sentAt, startOfTodayWib(now)),
      ),
    );
  return row?.n ?? 0;
}

/**
 * Mencatat satu kiriman, atau menghapus catatannya bila tandanya dibatalkan (pesannya berarti tidak
 * jadi terkirim, jadi tidak ikut terhitung).
 */
export async function logMessage(
  tx: Executor,
  message: {
    guestId: string;
    eventId: string;
    kind: GuestMessageKind;
    adminId: string;
    sent: boolean;
    via: SentVia;
  },
) {
  const { guestId, eventId, kind, adminId, sent, via } = message;
  if (sent) {
    await tx.insert(guestMessages).values({ guestId, eventId, kind, via, adminId });
    return;
  }
  await tx
    .delete(guestMessages)
    .where(
      and(
        eq(guestMessages.guestId, guestId),
        eq(guestMessages.eventId, eventId),
        eq(guestMessages.kind, kind),
      ),
    );
}

const notMessaged = (eventId: string, kind: GuestMessageKind) => sql`not exists (
  select 1 from guest_messages gm
  where gm.guest_id = guests.id and gm.event_id = ${eventId} and gm.kind = ${kind}
)`;

/**
 * Syarat (untuk query yang memuat tabel `guests`) tamu yang masih perlu dikirimi satu jenis pesan:
 * - undangan: diundang ke acara ini dan belum ditandai terkirim;
 * - tanggal: belum dikabari dan belum menerima undangan apa pun (undangan sudah memuat tanggal);
 * - jelang: belum diingatkan, dan menjawab hadir. Acara tanpa RSVP: semua yang sudah diundang.
 */
export function queued(eventId: string, kind: QueueKind): SQL | undefined {
  const invited = (extra: SQL = sql``) => sql`exists (
    select 1 from guest_events ge
    where ge.guest_id = guests.id and ge.event_id = ${eventId} ${extra}
  )`;
  if (kind === "undangan") return invited(sql`and ge.sent_at is null`);
  if (kind === "tanggal") {
    return and(invited(), notMessaged(eventId, kind), sql`not ${invitationSent}`);
  }
  return and(
    invited(sql`and case
      when (select e.has_rsvp from events e where e.id = ge.event_id) then exists (
        select 1 from rsvps r
        where r.guest_id = ge.guest_id and r.event_id = ge.event_id and r.status = 'hadir'
      )
      else ge.sent_at is not null
    end`),
    notMessaged(eventId, kind),
  );
}
