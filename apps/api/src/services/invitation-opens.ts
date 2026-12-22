import { UNOPENED_LATE_DAYS } from "@wedding/shared";
import { and, count, isNull, type SQL, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { guests, invitationOpens } from "../db/schema.js";

/** Mencatat tamu membuka undangannya. Ditulis paling sering semenit sekali per tamu. */
export async function recordOpen(db: Db, guestId: string) {
  await db
    .insert(invitationOpens)
    .values({ guestId })
    .onConflictDoUpdate({
      target: invitationOpens.guestId,
      set: { lastAt: sql`now()` },
      setWhere: sql`${invitationOpens.lastAt} < now() - interval '1 minute'`,
    });
}

// Syarat untuk query yang memuat tabel `guests`. Tautan undangan satu per tamu, jadi "terkirim"
// berarti ditandai terkirim ke acara mana pun.
export const invitationSent = sql<boolean>`exists (
  select 1 from guest_events ge where ge.guest_id = guests.id and ge.sent_at is not null
)`;
const neverOpened = sql`not exists (
  select 1 from invitation_opens io where io.guest_id = guests.id
)`;
const sentRecently = sql`exists (
  select 1 from guest_events ge
  where ge.guest_id = guests.id and ge.sent_at >= now() - make_interval(days => ${UNOPENED_LATE_DAYS})
)`;

/** Terkirim tetapi belum dibuka; `late` = kiriman terakhirnya sudah lebih dari batas hari. */
export const unopened = (which: "all" | "late"): SQL | undefined =>
  and(invitationSent, neverOpened, which === "late" ? sql`not ${sentRecently}` : undefined);

/** Ringkasan Beranda, hanya tamu aktif yang undangannya sudah terkirim. */
export async function openSummary(db: Db) {
  const [row] = await db
    .select({
      sent: count(),
      opened: sql<number>`count(*) filter (where not ${neverOpened})::int`,
      late: sql<number>`count(*) filter (where ${neverOpened} and not ${sentRecently})::int`,
    })
    .from(guests)
    .where(and(isNull(guests.deletedAt), invitationSent));
  return { sent: row?.sent ?? 0, opened: row?.opened ?? 0, late: row?.late ?? 0 };
}
