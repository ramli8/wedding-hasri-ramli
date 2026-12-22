import { GROUP_SIDES, type GroupSide, type HomeResponse } from "@wedding/shared";
import { and, count, eq, isNull, min, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { devices, events, guestbook, guestGroups, guests } from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { listBuwuh } from "./buwuh.js";
import { buildDashboard } from "./checkin-admin.js";
import { listRsvps } from "./engage.js";
import { getCouple } from "./invitation.js";
import { openSummary } from "./invitation-opens.js";
import { receivedGiftSummary } from "./received-gifts.js";
import { getOverview } from "./vendors.js";

/** Menjalankan pengambil data yang boleh gagal karena "belum ada acara yang cocok" (409/404). */
async function optional<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (err) {
    if (err instanceof AppError && (err.status === 409 || err.status === 404)) return null;
    throw err;
  }
}

/** Rekap per pihak dari pihak kelompok; RSVP dan check-in memakai data yang sudah dihitung. */
async function sideTotals(
  db: Db,
  rsvp: Awaited<ReturnType<typeof listRsvps>> | null,
  dashboard: Awaited<ReturnType<typeof buildDashboard>> | null,
): Promise<HomeResponse["sides"]> {
  const groups = await db
    .select({
      id: guestGroups.id,
      side: guestGroups.side,
      guests: sql<number>`(
        select count(*)::int from guests g where g.group_id = guest_groups.id and g.deleted_at is null
      )`,
    })
    .from(guestGroups);
  const sideOf = new Map(groups.map((g) => [g.id, g.side as GroupSide]));
  return GROUP_SIDES.filter((side) => groups.some((g) => g.side === side)).map((side) => ({
    side,
    guests: groups.filter((g) => g.side === side).reduce((sum, g) => sum + g.guests, 0),
    rsvpHadir: rsvp
      ? rsvp.items.filter(
          (r) => r.status === "hadir" && r.groupId && sideOf.get(r.groupId) === side,
        ).length
      : null,
    arrived: dashboard
      ? dashboard.groups
          .filter((g) => g.id && sideOf.get(g.id) === side)
          .reduce((sum, g) => sum + g.arrived, 0)
      : null,
  }));
}

export async function getHome(db: Db): Promise<HomeResponse> {
  const [first] = await db.select({ at: min(events.startsAt) }).from(events);

  const [total] = await db.select({ n: count() }).from(guests).where(isNull(guests.deletedAt));
  // Diundang ke setidaknya satu acara, tetapi tidak ada satu pun undangan yang ditandai terkirim.
  const [neverSent] = await db
    .select({ n: count() })
    .from(guests)
    .where(
      and(
        isNull(guests.deletedAt),
        sql`exists (select 1 from guest_events ge where ge.guest_id = ${guests.id})`,
        sql`not exists (select 1 from guest_events ge where ge.guest_id = ${guests.id} and ge.sent_at is not null)`,
      ),
    );

  const rsvp = await optional(() => listRsvps(db));
  const dashboard = await optional(() => buildDashboard(db));
  const sides = await sideTotals(db, rsvp, dashboard);
  const vendors = await getOverview(db);
  const categoryName = new Map(vendors.categories.map((c) => [c.id, c.name]));

  const [unreplied] = await db
    .select({ n: count() })
    .from(guestbook)
    .where(and(isNull(guestbook.reply), isNull(guestbook.parentId), eq(guestbook.isHidden, false)));
  const couple = await getCouple(db);
  const [deviceCounts] = await db
    .select({
      active: sql<number>`count(*) filter (where ${devices.status} = 'active')::int`,
      online: sql<number>`count(*) filter (where ${devices.status} = 'active' and ${devices.lastSeenAt} > now() - interval '2 minutes')::int`,
      pending: sql<number>`count(*) filter (where ${devices.status} = 'pending')::int`,
    })
    .from(devices);

  return {
    eventDate: first?.at?.toISOString() ?? null,
    guests: { total: total?.n ?? 0, neverSent: neverSent?.n ?? 0 },
    invitations: await openSummary(db),
    sides,
    rsvp: rsvp
      ? {
          eventName: rsvp.event.name,
          startsAt: rsvp.event.startsAt,
          invited: rsvp.totals.invited,
          hadir: rsvp.totals.hadir,
          hadirPax: rsvp.totals.hadirPax,
          tidakHadir: rsvp.totals.tidakHadir,
          ragu: rsvp.totals.ragu,
          belum: rsvp.totals.belum,
        }
      : null,
    checkin: dashboard
      ? {
          eventName: dashboard.event.name,
          invited: dashboard.totals.invited,
          arrived: dashboard.totals.arrived,
          needsReview: dashboard.totals.needsReview,
        }
      : null,
    vendors: {
      summary: vendors.summary,
      due: vendors.vendors
        .flatMap((v) =>
          v.dueState && v.dueOn
            ? [
                {
                  id: v.id,
                  name: v.name,
                  categoryName: categoryName.get(v.categoryId) ?? "",
                  dueOn: v.dueOn,
                  remaining: v.remaining,
                  state: v.dueState,
                },
              ]
            : [],
        )
        .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
        .slice(0, 5),
    },
    gifts: await receivedGiftSummary(db),
    buwuh: (await listBuwuh(db)).summary,
    devices: deviceCounts ?? { active: 0, online: 0, pending: 0 },
    guestbookUnreplied: unreplied?.n ?? 0,
    coupleFilled: !!couple.groom && !!couple.bride,
  };
}
