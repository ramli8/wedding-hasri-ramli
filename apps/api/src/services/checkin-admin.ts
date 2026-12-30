import {
  type Dashboard,
  needsReview,
  type ResolveRequest,
  type ReviewItem,
  RSVP_LABEL,
  type RsvpStatus,
  resolveCheckins,
  type StoredEvent,
  uuid7,
} from "@wedding/shared";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  checkinEvents,
  checkinReviews,
  devices,
  guestEvents,
  guestGroups,
  guests,
  rsvps,
} from "../db/schema.js";
import { AppError } from "../http/errors.js";
import { findCheckin, getCheckinEvent, loadEvents, lockCheckinLog } from "./checkin-log.js";
import { toDevice } from "./devices.js";
import { rsvpHadirPax } from "./engage.js";
import { safeCell } from "./guest-import.js";
import { buildXlsx, wibTime } from "./xlsx-template.js";

const NO_GROUP = { name: "Tanpa kelompok" };

async function loadContext(db: Db, eventId: string) {
  const storedEvents = await loadEvents(db, eventId);
  const reviews = await db.select().from(checkinReviews).where(eq(checkinReviews.eventId, eventId));
  const states = resolveCheckins(
    storedEvents,
    reviews.map((r) => ({
      guestId: r.guestId,
      eventId: r.eventId,
      resolution: r.resolution as "keep_first" | "merge_pax",
    })),
  );
  const deviceRows = await db.select().from(devices);
  return { states, deviceRows, deviceName: new Map(deviceRows.map((d) => [d.id, d.name])) };
}

/** Tamu yang diundang ke acara itu (termasuk tamu baru yang dicatat di pintu). */
const loadInvited = (db: Db, eventId: string) =>
  db
    .select({
      id: guests.id,
      displayName: guests.displayName,
      groupId: guests.groupId,
      source: guests.source,
      isVip: guests.isVip,
    })
    .from(guests)
    .innerJoin(
      guestEvents,
      and(eq(guestEvents.guestId, guests.id), eq(guestEvents.eventId, eventId)),
    )
    .where(isNull(guests.deletedAt));

/** Baris "Terbaru" di dashboard; pencarian boleh lebih banyak supaya nama umum tetap terlihat. */
const RECENT_LIMIT = 20;
const FOUND_LIMIT = 50;

/** `q` mencari nama di semua yang sudah masuk: koreksi admin tidak terbatas pada yang terbaru. */
export async function buildDashboard(db: Db, eventId?: string, q?: string): Promise<Dashboard> {
  const event = await getCheckinEvent(db, eventId);
  const { states, deviceRows, deviceName } = await loadContext(db, event.id);

  const invited = await loadInvited(db, event.id);
  const groupRows = await db.select().from(guestGroups);
  const groupById = new Map(groupRows.map((g) => [g.id, g]));
  const guestById = new Map(invited.map((g) => [g.id, g]));
  const stateByGuest = new Map(states.map((s) => [s.guestId, s]));

  // Rekap per kelompok; tamu tanpa kelompok masuk satu baris tersendiri.
  const buckets = new Map<
    string | null,
    {
      id: string | null;
      name: string;
      isVip: boolean;
      invited: number;
      arrived: number;
      pax: number;
    }
  >();
  const bucketFor = (groupId: string | null) => {
    const existing = buckets.get(groupId);
    if (existing) return existing;
    const group = groupId ? groupById.get(groupId) : undefined;
    const bucket = {
      id: group?.id ?? null,
      name: group?.name ?? NO_GROUP.name,
      isVip: group?.isVip ?? false,
      invited: 0,
      arrived: 0,
      pax: 0,
    };
    buckets.set(groupId, bucket);
    return bucket;
  };
  for (const group of groupRows) bucketFor(group.id);

  let arrivedPax = 0;
  let walkins = 0;
  for (const guest of invited) {
    const bucket = bucketFor(guest.groupId);
    bucket.invited += 1;
    if (guest.source === "walkin") walkins += 1;
    const state = stateByGuest.get(guest.id);
    if (state) {
      bucket.arrived += 1;
      bucket.pax += state.pax;
      arrivedPax += state.pax;
    }
  }

  const needle = q?.toLowerCase();
  const recent = [...states]
    // Disaring sebelum dipotong: tamu yang sudah dihapus tidak memakan jatah baris.
    .filter((s) =>
      guestById
        .get(s.guestId)
        ?.displayName.toLowerCase()
        .includes(needle ?? ""),
    )
    .sort((a, b) => Date.parse(b.primary.scannedAt) - Date.parse(a.primary.scannedAt))
    .slice(0, needle ? FOUND_LIMIT : RECENT_LIMIT)
    .flatMap((state) => {
      const guest = guestById.get(state.guestId);
      if (!guest) return [];
      const group = guest.groupId ? groupById.get(guest.groupId) : undefined;
      return [
        {
          checkinId: state.primary.id,
          guestId: guest.id,
          displayName: guest.displayName,
          groupName: group?.name ?? null,
          isVip: guest.isVip || (group?.isVip ?? false),
          pax: state.pax,
          method: state.primary.method,
          deviceName: state.primary.deviceId
            ? (deviceName.get(state.primary.deviceId) ?? null)
            : state.primary.adminId
              ? "Admin"
              : null,
          scannedAt: state.primary.scannedAt,
          outsideSession: state.primary.outsideSession,
          hasDuplicates: state.duplicates.length > 0,
        },
      ];
    });

  return {
    serverTime: new Date().toISOString(),
    event: { id: event.id, name: event.name },
    totals: {
      invited: invited.length,
      arrived: states.filter((s) => guestById.has(s.guestId)).length,
      arrivedPax,
      rsvpPax: event.hasRsvp ? await rsvpHadirPax(db, event.id) : null,
      needsReview: states.filter(needsReview).length,
      outsideSession: states.filter((s) => s.primary.outsideSession).length,
      walkins,
    },
    groups: [...buckets.values()].filter((b) => b.invited > 0 || b.arrived > 0),
    recent,
    devices: deviceRows
      .map((row) => toDevice(row))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

const METHOD_LABEL: Record<string, string> = {
  qr: "QR",
  code: "Kode",
  search: "Cari nama",
  walkin: "Tamu baru",
  admin: "Admin",
};

/**
 * Excel rekap kehadiran. Lembar "Kehadiran" berisi satu baris per undangan: yang datang lebih dulu
 * di atas, lalu yang tidak datang urut nama. Lembar "Per kelompok" berisi jumlahnya. Scan ganda
 * sudah digabung `resolveCheckins`, jadi angkanya sama dengan halaman Check-in.
 */
export async function exportAttendanceXlsx(db: Db, eventId?: string): Promise<Uint8Array> {
  const event = await getCheckinEvent(db, eventId);
  const { states, deviceName } = await loadContext(db, event.id);
  const invited = await loadInvited(db, event.id);
  const groupRows = await db.select().from(guestGroups);
  const rsvpRows = await db.select().from(rsvps).where(eq(rsvps.eventId, event.id));

  const groupById = new Map(groupRows.map((g) => [g.id, g]));
  const stateByGuest = new Map(states.map((s) => [s.guestId, s]));
  const rsvpByGuest = new Map(rsvpRows.map((r) => [r.guestId, r]));

  const rows = invited
    .map((guest) => ({
      guest,
      group: guest.groupId ? groupById.get(guest.groupId) : undefined,
      state: stateByGuest.get(guest.id),
      rsvp: rsvpByGuest.get(guest.id),
    }))
    .sort((a, b) => {
      if (a.state && b.state) {
        return Date.parse(a.state.primary.scannedAt) - Date.parse(b.state.primary.scannedAt);
      }
      if (a.state || b.state) return a.state ? -1 : 1;
      return a.guest.displayName.localeCompare(b.guest.displayName, "id");
    });

  const totals = new Map<string, { invited: number; arrived: number; pax: number }>();
  for (const { group, state } of rows) {
    const name = group?.name ?? NO_GROUP.name;
    const total = totals.get(name) ?? { invited: 0, arrived: 0, pax: 0 };
    total.invited += 1;
    if (state) {
      total.arrived += 1;
      total.pax += state.pax;
    }
    totals.set(name, total);
  }
  const perGroup = [...totals].sort(([a], [b]) => a.localeCompare(b, "id"));
  const sum = (pick: (total: { invited: number; arrived: number; pax: number }) => number) =>
    perGroup.reduce((acc, [, total]) => acc + pick(total), 0);

  return buildXlsx([
    {
      name: "Kehadiran",
      columns: [
        { header: "nama", width: 32 },
        { header: "kelompok", width: 20 },
        { header: "vip", width: 6 },
        { header: "datang", width: 9 },
        { header: "jam_datang", width: 17 },
        { header: "orang", width: 8, type: "number" },
        { header: "rsvp", width: 13 },
        { header: "rsvp_orang", width: 12, type: "number" },
        { header: "cara", width: 12 },
        { header: "perangkat", width: 18 },
      ],
      rows: rows.map(({ guest, group, state, rsvp }) => [
        safeCell(guest.displayName),
        safeCell(group?.name ?? ""),
        guest.isVip || group?.isVip ? "ya" : "",
        state ? "ya" : "tidak",
        state ? wibTime(state.primary.scannedAt) : "",
        state?.pax ?? null,
        rsvp ? RSVP_LABEL[rsvp.status as RsvpStatus] : "",
        rsvp?.status === "hadir" ? rsvp.pax : null,
        state?.primary.method ? (METHOD_LABEL[state.primary.method] ?? "") : "",
        safeCell(state?.primary.deviceId ? (deviceName.get(state.primary.deviceId) ?? "") : ""),
      ]),
    },
    {
      name: "Per kelompok",
      columns: [
        { header: "kelompok", width: 24 },
        { header: "diundang", width: 11, type: "number" },
        { header: "datang", width: 10, type: "number" },
        { header: "tidak_datang", width: 14, type: "number" },
        { header: "orang", width: 10, type: "number" },
      ],
      rows: [
        ...perGroup.map(([name, t]) => [
          safeCell(name),
          t.invited,
          t.arrived,
          t.invited - t.arrived,
          t.pax,
        ]),
        [
          "TOTAL",
          sum((t) => t.invited),
          sum((t) => t.arrived),
          sum((t) => t.invited - t.arrived),
          sum((t) => t.pax),
        ],
      ],
    },
  ]);
}

export async function reviewQueue(db: Db, eventId?: string): Promise<ReviewItem[]> {
  const event = await getCheckinEvent(db, eventId);
  const { states, deviceName } = await loadContext(db, event.id);
  const pending = states.filter(needsReview);
  if (pending.length === 0) return [];

  const guestRows = await db
    .select({
      id: guests.id,
      displayName: guests.displayName,
      groupId: guests.groupId,
    })
    .from(guests)
    .where(
      inArray(
        guests.id,
        pending.map((s) => s.guestId),
      ),
    );
  const groupRows = await db
    .select({ id: guestGroups.id, name: guestGroups.name })
    .from(guestGroups);
  const groupName = new Map(groupRows.map((g) => [g.id, g.name]));
  const guestById = new Map(guestRows.map((g) => [g.id, g]));

  const describe = (e: StoredEvent) => ({
    id: e.id,
    pax: e.pax ?? 1,
    method: e.method,
    deviceName: e.deviceId ? (deviceName.get(e.deviceId) ?? null) : e.adminId ? "Admin" : null,
    scannedAt: e.scannedAt,
  });

  return pending.flatMap((state) => {
    const guest = guestById.get(state.guestId);
    if (!guest) return [];
    return [
      {
        guestId: state.guestId,
        eventId: state.eventId,
        displayName: guest.displayName,
        groupName: guest.groupId ? (groupName.get(guest.groupId) ?? null) : null,
        primary: describe(state.primary),
        duplicates: state.duplicates.map(describe),
      },
    ];
  });
}

export async function resolveReview(db: Db, adminId: string, req: ResolveRequest) {
  const note = req.note || null;
  await db
    .insert(checkinReviews)
    .values({
      guestId: req.guestId,
      eventId: req.eventId,
      resolution: req.resolution,
      note,
      resolvedBy: adminId,
    })
    .onConflictDoUpdate({
      target: [checkinReviews.guestId, checkinReviews.eventId],
      set: { resolution: req.resolution, note, resolvedBy: adminId, resolvedAt: new Date() },
    });
}

/** Koreksi oleh admin: `undo` atau `set_pax` terhadap check-in mana pun, tanpa batas waktu. */
async function adminCorrection(
  db: Db,
  adminId: string,
  checkinId: string,
  correction: { kind: "undo"; pax: null } | { kind: "set_pax"; pax: number },
) {
  return db.transaction(async (tx) => {
    await lockCheckinLog(tx);
    const target = await findCheckin(tx, checkinId, "checkin");
    if (!target) throw new AppError(404, "NOT_FOUND", "Check-in tidak ditemukan");

    const events = await tx
      .select({
        id: checkinEvents.id,
        kind: checkinEvents.kind,
        targetId: checkinEvents.targetId,
      })
      .from(checkinEvents)
      .where(
        and(eq(checkinEvents.guestId, target.guestId), eq(checkinEvents.eventId, target.eventId)),
      );
    const undone = new Set(events.filter((e) => e.kind === "undo").map((e) => e.targetId));
    if (undone.has(target.id)) throw new AppError(409, "CONFLICT", "Check-in ini sudah dibatalkan");

    // Tamu dobel punya beberapa catatan masuk. Membatalkan hanya satu membuat duplikatnya
    // menggantikan (lihat resolveCheckins), padahal admin ingin tamunya belum masuk.
    const targets =
      correction.kind === "undo"
        ? events.filter((e) => e.kind === "checkin" && !undone.has(e.id)).map((e) => e.id)
        : [target.id];
    // Jumlah yang diketik admin adalah totalnya. Selama catatan dobelnya masih digabung, resolver
    // akan menambahkannya lagi, jadi yang dihitung cukup catatan ini.
    if (correction.kind === "set_pax") {
      await tx
        .update(checkinReviews)
        .set({ resolution: "keep_first", resolvedBy: adminId, resolvedAt: new Date() })
        .where(
          and(
            eq(checkinReviews.guestId, target.guestId),
            eq(checkinReviews.eventId, target.eventId),
            eq(checkinReviews.resolution, "merge_pax"),
          ),
        );
    }
    await tx.insert(checkinEvents).values(
      targets.map((targetId) => ({
        id: uuid7(),
        ...correction,
        guestId: target.guestId,
        eventId: target.eventId,
        targetId,
        adminId,
        scannedAt: new Date(),
      })),
    );
  });
}

export const adminUndo = (db: Db, adminId: string, checkinId: string) =>
  adminCorrection(db, adminId, checkinId, { kind: "undo", pax: null });

export const adminSetPax = (db: Db, adminId: string, checkinId: string, pax: number) =>
  adminCorrection(db, adminId, checkinId, { kind: "set_pax", pax });

export async function listLog(db: Db, query: { eventId?: string; page: number; pageSize: number }) {
  const event = await getCheckinEvent(db, query.eventId);
  const where = eq(checkinEvents.eventId, event.id);

  const [totalRow] = await db.select({ total: count() }).from(checkinEvents).where(where);
  const rows = await db
    .select({
      row: checkinEvents,
      displayName: guests.displayName,
      deviceName: devices.name,
    })
    .from(checkinEvents)
    .innerJoin(guests, eq(guests.id, checkinEvents.guestId))
    .leftJoin(devices, eq(devices.id, checkinEvents.deviceId))
    .where(where)
    .orderBy(desc(checkinEvents.seq))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);

  return {
    items: rows.map(({ row, displayName, deviceName }) => ({
      seq: row.seq,
      id: row.id,
      kind: row.kind as StoredEvent["kind"],
      displayName,
      pax: row.pax,
      method: row.method as StoredEvent["method"],
      deviceName,
      byAdmin: row.adminId !== null,
      scannedAt: row.scannedAt.toISOString(),
      receivedAt: row.receivedAt.toISOString(),
      outsideSession: row.outsideSession,
    })),
    total: totalRow?.total ?? 0,
    page: query.page,
    pageSize: query.pageSize,
  };
}
