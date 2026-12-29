import {
  DEVICE_STALE_MINUTES,
  DUE_SOON_DAYS,
  daysUntil,
  GROUP_SIDES,
  type GroupSide,
  type HomeResponse,
  UPCOMING_DAYS,
} from "@wedding/shared";
import { and, asc, count, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  devices,
  events,
  guestbook,
  guestGroups,
  guests,
  panitiaTasks,
  rundownItems,
} from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { listBuwuh } from "./buwuh.js";
import { buildDashboard, reviewQueue } from "./checkin-admin.js";
import { listRsvps } from "./engage.js";
import { queued } from "./guest-messages.js";
import { neverSent, tabFilter } from "./guests.js";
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

type DatedEvent = HomeResponse["events"][number] & { id: string };

/** Acara yang punya tanggal, urut waktu. */
async function datedEvents(db: Db): Promise<DatedEvent[]> {
  const rows = await db
    .select({
      id: events.id,
      name: events.name,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      venueName: events.venueName,
    })
    .from(events)
    .where(isNotNull(events.startsAt))
    .orderBy(asc(events.startsAt), asc(events.name));
  return rows.flatMap((e) =>
    e.startsAt
      ? [{ ...e, startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }]
      : [],
  );
}

/** Tugas panitia yang belum selesai dan terlambat atau segera jatuh tempo. */
async function panitiaSummary(db: Db): Promise<HomeResponse["panitia"]> {
  const [total] = await db.select({ n: count() }).from(panitiaTasks);
  const due = await db
    .select({ title: panitiaTasks.title, dueOn: sql<string>`${panitiaTasks.dueOn}::text` })
    .from(panitiaTasks)
    .where(
      and(
        isNull(panitiaTasks.doneAt),
        sql`${panitiaTasks.dueOn} <= (now() at time zone 'Asia/Jakarta')::date + ${DUE_SOON_DAYS}::int`,
      ),
    )
    .orderBy(asc(panitiaTasks.dueOn), asc(panitiaTasks.createdAt));
  return { total: total?.n ?? 0, due };
}

/** Acara dekat yang tamunya belum semua dikirimi pesan jelang acara. */
async function upcomingMessages(db: Db, dated: DatedEvent[]): Promise<HomeResponse["upcoming"]> {
  const upcoming: HomeResponse["upcoming"] = [];
  for (const event of dated) {
    const { startsAt } = event;
    const days = daysUntil(startsAt);
    if (days < 0 || days > UPCOMING_DAYS) continue;
    const [row] = await db
      .select({ n: count() })
      .from(guests)
      .where(
        and(
          isNull(guests.deletedAt),
          or(isNotNull(guests.phone), isNotNull(guests.instagram)),
          queued(event.id, "jelang"),
        ),
      );
    if (row?.n) upcoming.push({ eventId: event.id, eventName: event.name, startsAt, count: row.n });
  }
  return upcoming;
}

/** Rundown acara hari ini, untuk "Sedang berlangsung". */
async function todayRundown(db: Db, dated: DatedEvent[]): Promise<HomeResponse["rundown"]> {
  const today = dated.filter((e) => daysUntil(e.startsAt) === 0).map((e) => e.id);
  if (today.length === 0) return [];
  return db
    .select({
      time: rundownItems.time,
      durationMin: rundownItems.durationMin,
      title: rundownItems.title,
    })
    .from(rundownItems)
    .where(inArray(rundownItems.eventId, today))
    .orderBy(asc(rundownItems.time), asc(rundownItems.createdAt));
}

/** HP pintu dan meja buwuh yang terpasang tetapi sudah lama tidak mengirim data. */
async function staleDevices(db: Db): Promise<HomeResponse["devices"]["stale"]> {
  const rows = await db
    .select({ name: devices.name, lastSeenAt: devices.lastSeenAt })
    .from(devices)
    .where(
      and(
        eq(devices.status, "active"),
        inArray(devices.kind, ["scanner", "buwuh"]),
        lt(devices.lastSeenAt, sql`now() - make_interval(mins => ${DEVICE_STALE_MINUTES})`),
      ),
    )
    .orderBy(asc(devices.lastSeenAt));
  return rows.flatMap((d) =>
    d.lastSeenAt ? [{ name: d.name, lastSeenAt: d.lastSeenAt.toISOString() }] : [],
  );
}

export async function getHome(db: Db): Promise<HomeResponse> {
  const dated = await datedEvents(db);

  const [total] = await db.select({ n: count() }).from(guests).where(isNull(guests.deletedAt));
  const [unsent] = await db
    .select({ n: count() })
    .from(guests)
    .where(and(isNull(guests.deletedAt), neverSent));

  const rsvp = await optional(() => listRsvps(db));
  const [waiting] = rsvp
    ? await db
        .select({ n: count() })
        .from(guests)
        .where(and(isNull(guests.deletedAt), tabFilter("belum_jawab", rsvp.event.id)))
    : [];
  const dashboard = await optional(() => buildDashboard(db));
  const review = dashboard?.totals.needsReview ? await reviewQueue(db) : [];
  const last = dashboard?.recent[0];
  const sides = await sideTotals(db, rsvp, dashboard);
  const vendors = await getOverview(db);
  const categoryName = new Map(vendors.categories.map((c) => [c.id, c.name]));
  const booked = new Set(vendors.vendors.filter((v) => v.isSelected).map((v) => v.categoryId));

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
    events: dated.map(({ id: _id, ...event }) => event),
    guests: { total: total?.n ?? 0, neverSent: unsent?.n ?? 0 },
    invitations: await openSummary(db),
    upcoming: await upcomingMessages(db, dated),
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
          belum: waiting?.n ?? 0,
        }
      : null,
    checkin: dashboard
      ? {
          eventName: dashboard.event.name,
          invited: dashboard.totals.invited,
          arrived: dashboard.totals.arrived,
          pax: dashboard.totals.arrivedPax,
          last: last ? { name: last.displayName, at: last.scannedAt } : null,
          review: review
            .map((item) => ({
              name: item.displayName,
              at: item.duplicates.at(-1)?.scannedAt ?? item.primary.scannedAt,
            }))
            .sort((a, b) => b.at.localeCompare(a.at)),
        }
      : null,
    rundown: await todayRundown(db, dated),
    vendors: {
      summary: vendors.summary,
      unbooked: vendors.categories.filter((c) => !booked.has(c.id)).map((c) => c.name),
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
        .sort((a, b) => a.dueOn.localeCompare(b.dueOn)),
    },
    panitia: await panitiaSummary(db),
    gifts: await receivedGiftSummary(db),
    buwuh: (await listBuwuh(db)).summary,
    devices: {
      ...(deviceCounts ?? { active: 0, online: 0, pending: 0 }),
      stale: await staleDevices(db),
    },
    guestbookUnreplied: unreplied?.n ?? 0,
    coupleFilled: !!couple.groom && !!couple.bride,
  };
}
