import {
  type DeviceEvent,
  LEGACY_GROUP_COLOR,
  MIN_SUPPORTED_SYNC_VERSION,
  normalizeInstagram,
  normalizePhone,
  type PushData,
  type PushResponse,
  type SnapshotGuest,
  type SnapshotResponse,
  SYNC_PROTOCOL_VERSION,
  withinUndoWindow,
} from "@wedding/shared";
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  checkinEvents,
  devices,
  events,
  groupSessions,
  guestEvents,
  guestGroups,
  guests,
} from "../db/schema.js";
import { generateCode } from "../domain/guest-code.js";
import {
  type Executor,
  findCheckin,
  getCheckinEvent,
  lockCheckinLog,
  lockGuestRev,
  toStoredEvent,
} from "./checkin-log.js";
import type { DeviceRow } from "./devices.js";

const WIB_MS = 7 * 60 * 60 * 1000;
/** 23:59:59.999 WIB di hari yang sama dengan `at`. */
function endOfDayWib(at: Date): Date {
  const wib = new Date(at.getTime() + WIB_MS);
  wib.setUTCHours(23, 59, 59, 999);
  return new Date(wib.getTime() - WIB_MS);
}

export async function buildSnapshot(
  db: Db,
  device: DeviceRow,
  cursor: { rev: number; seq: number },
): Promise<SnapshotResponse> {
  const event = await getCheckinEvent(db);

  const groupRows = await db.select().from(guestGroups);
  const sessionRows = await db
    .select()
    .from(groupSessions)
    .where(eq(groupSessions.eventId, event.id));

  // Batas atas dibaca SEBELUM barisnya. Karena penulisan `rev` dan `seq` dikunci (lockGuestRev,
  // lockCheckinLog), semua nilai <= batas ini sudah commit; yang commit sesudahnya pasti lebih besar
  // dan ikut di tarikan berikutnya. Membaca batas sesudah baris (seperti dulu) bisa melompati baris
  // yang commit di antara dua query, dan perangkat tidak akan pernah menerimanya.
  const [revRow] = await db
    .select({ rev: sql<number>`coalesce(max(${guests.rev}), 0)::float8` })
    .from(guests);
  const [seqRow] = await db
    .select({ seq: sql<number>`coalesce(max(${checkinEvents.seq}), 0)::float8` })
    .from(checkinEvents);
  const maxRev = revRow?.rev ?? 0;
  const maxSeq = seqRow?.seq ?? 0;

  // Perangkat lebih maju dari database: database baru dipulihkan dari cadangan. Nomor berikutnya akan
  // memakai ulang nomor yang sudah dilewati perangkat, jadi tanpa unduhan penuh check-in pintu lain
  // tidak pernah sampai lagi.
  const reset = cursor.rev > maxRev || cursor.seq > maxSeq;
  const since = reset ? { rev: 0, seq: 0 } : cursor;

  // Unduhan penuh hanya memuat tamu yang diundang. Pembaruan (delta) juga memuat tamu yang
  // dihapus atau tidak lagi diundang, supaya perangkat bisa membuangnya.
  const guestRows = await db
    .select({
      guest: guests,
      invitedToEvent: sql<boolean>`${guestEvents.guestId} is not null`,
    })
    .from(guests)
    .leftJoin(
      guestEvents,
      and(eq(guestEvents.guestId, guests.id), eq(guestEvents.eventId, event.id)),
    )
    .where(
      and(
        gt(guests.rev, since.rev),
        lte(guests.rev, maxRev),
        since.rev === 0 ? isNull(guests.deletedAt) : undefined,
        since.rev === 0 ? isNotNull(guestEvents.guestId) : undefined,
      ),
    )
    .orderBy(asc(guests.rev));

  const eventRows = await db
    .select()
    .from(checkinEvents)
    .where(
      and(
        eq(checkinEvents.eventId, event.id),
        gt(checkinEvents.seq, since.seq),
        lte(checkinEvents.seq, maxSeq),
      ),
    )
    .orderBy(asc(checkinEvents.seq));

  const deviceIds = [
    ...new Set(eventRows.map((r) => r.deviceId).filter((id): id is string => !!id)),
  ];
  const deviceRows = deviceIds.length
    ? await db
        .select({ id: devices.id, name: devices.name })
        .from(devices)
        .where(inArray(devices.id, deviceIds))
    : [];

  const snapshotGuests: SnapshotGuest[] = guestRows.map(({ guest, invitedToEvent }) => {
    const invited = invitedToEvent && guest.deletedAt === null;
    // Baris tak diundang/terhapus hanya dipakai perangkat untuk membuang id-nya. Jangan kirim kode
    // (kredensial tamu) atau data lain milik tamu di luar acara ini.
    if (!invited) {
      return {
        id: guest.id,
        code: null,
        displayName: "",
        groupId: null,
        isRombongan: false,
        isVip: false,
        usherNote: null,
        source: guest.source as SnapshotGuest["source"],
        invited: false,
        rev: guest.rev,
      };
    }
    return {
      id: guest.id,
      code: guest.code,
      displayName: guest.displayName,
      groupId: guest.groupId,
      isRombongan: guest.isRombongan,
      isVip: guest.isVip,
      usherNote: guest.usherNote,
      source: guest.source as SnapshotGuest["source"],
      invited: true,
      rev: guest.rev,
    };
  });

  return {
    serverTime: new Date().toISOString(),
    protocol: { version: SYNC_PROTOCOL_VERSION, minSupported: MIN_SUPPORTED_SYNC_VERSION },
    deviceName: device.name,
    event: {
      id: event.id,
      slug: event.slug,
      name: event.name,
      startsAt: event.startsAt?.toISOString() ?? null,
      endsAt: event.endsAt?.toISOString() ?? null,
    },
    groups: groupRows.map((g) => ({
      id: g.id,
      name: g.name,
      // Warna kelompok sudah dihapus; nilai tetap ini hanya agar perangkat lama (yang mewajibkan
      // field ini) tidak perlu diperbarui.
      color: LEGACY_GROUP_COLOR,
      isVip: g.isVip,
    })),
    // Format sinkron tetap (endsAt wajib): "sampai selesai" dikirim sebagai akhir hari itu (WIB),
    // jadi perangkat lama tidak perlu diperbarui.
    sessions: sessionRows.map((s) => ({
      groupId: s.groupId,
      startsAt: s.startsAt.toISOString(),
      endsAt: (s.endsAt ?? endOfDayWib(s.startsAt)).toISOString(),
    })),
    guests: snapshotGuests,
    guestRev: maxRev,
    events: eventRows.map(toStoredEvent),
    checkinSeq: maxSeq,
    devices: deviceRows,
    ...(reset ? { reset: true } : {}),
  };
}

// --- Push ----------------------------------------------------------------------------------------

async function newGuestCode(tx: Executor): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateCode();
    const [taken] = await tx
      .select({ id: guests.id })
      .from(guests)
      .where(eq(guests.code, code))
      .limit(1);
    if (!taken) return code;
  }
  throw new Error("Gagal membuat kode tamu yang unik");
}

async function storeWalkins(tx: Executor, eventId: string, walkins: PushData["walkins"]) {
  const codes: { id: string; code: string }[] = [];
  if (walkins.length === 0) return codes;

  const knownGroups = new Set(
    (await tx.select({ id: guestGroups.id }).from(guestGroups)).map((g) => g.id),
  );

  for (const walkin of walkins) {
    const [existing] = await tx
      .select({ code: guests.code })
      .from(guests)
      .where(eq(guests.id, walkin.id))
      .limit(1);
    if (existing) {
      if (existing.code) codes.push({ id: walkin.id, code: existing.code });
      continue;
    }

    const code = await newGuestCode(tx);
    await tx.insert(guests).values({
      id: walkin.id,
      code,
      displayName: walkin.displayName,
      phone: walkin.phone ? normalizePhone(walkin.phone) : null,
      instagram: walkin.instagram ? normalizeInstagram(walkin.instagram) : null,
      groupId: walkin.groupId && knownGroups.has(walkin.groupId) ? walkin.groupId : null,
      isRombongan: walkin.isRombongan,
      usherNote: walkin.usherNote ?? null,
      source: "walkin",
    });
    await tx.insert(guestEvents).values({ guestId: walkin.id, eventId });
    codes.push({ id: walkin.id, code });
  }
  return codes;
}

type Rejection = { reason: string };

async function validateEvent(
  tx: Executor,
  device: DeviceRow,
  eventId: string,
  e: DeviceEvent,
): Promise<Rejection | null> {
  // Acara check-in bisa diganti admin saat HP masih menyimpan check-in acara sebelumnya; catatan itu
  // tetap sah dan tidak boleh hilang.
  if (e.eventId !== eventId) {
    const [event] = await tx
      .select({ id: events.id })
      .from(events)
      .where(eq(events.id, e.eventId))
      .limit(1);
    if (!event) return { reason: "Acara tidak dikenal" };
  }

  const [guest] = await tx
    .select({ id: guests.id })
    .from(guests)
    .where(eq(guests.id, e.guestId))
    .limit(1);
  if (!guest) return { reason: "Tamu tidak dikenal" };

  if (e.kind === "checkin") return null;

  const target = await findCheckin(tx, e.targetId, "checkin");
  if (!target || target.guestId !== e.guestId || target.eventId !== e.eventId) {
    return { reason: "Check-in yang dikoreksi tidak ditemukan" };
  }
  if (target.deviceId !== device.id) {
    return { reason: "Hanya perangkat yang sama yang boleh mengoreksi check-in ini" };
  }
  if (!withinUndoWindow({ scannedAt: target.scannedAt.toISOString() }, e.scannedAt)) {
    return { reason: "Batas waktu koreksi (2 menit) sudah lewat. Minta admin." };
  }
  return null;
}

export async function pushEvents(
  db: Db,
  device: DeviceRow,
  syncVersion: number,
  req: PushData,
): Promise<PushResponse> {
  const event = await getCheckinEvent(db);

  return db.transaction(async (tx) => {
    await lockCheckinLog(tx);
    // Walk-in membuat tamu baru (menaikkan `rev`).
    if (req.walkins.length) await lockGuestRev(tx);
    const now = new Date();

    await tx
      .update(devices)
      .set({
        lastSeenAt: now,
        lastSyncAt: now,
        pendingOutbox: req.pendingOutbox,
        appVersion: req.appVersion,
        protocolVersion: syncVersion,
      })
      .where(eq(devices.id, device.id));

    const walkinCodes = await storeWalkins(tx, event.id, req.walkins);

    // Jam sesi tiap kelompok, untuk menandai check-in di luar sesi (hanya untuk log).
    const sessions = new Map(
      (await tx.select().from(groupSessions).where(eq(groupSessions.eventId, event.id))).map(
        (s) => [s.groupId, s],
      ),
    );
    const guestIds = [...new Set(req.events.map((e) => e.guestId))];
    const groupOfGuest = new Map<string, string | null>();
    if (guestIds.length) {
      const rows = await tx
        .select({ id: guests.id, groupId: guests.groupId })
        .from(guests)
        .where(inArray(guests.id, guestIds));
      for (const row of rows) groupOfGuest.set(row.id, row.groupId);
    }

    const results: PushResponse["results"] = [];
    for (const e of req.events) {
      const [known] = await tx
        .select({ id: checkinEvents.id })
        .from(checkinEvents)
        .where(eq(checkinEvents.id, e.id))
        .limit(1);
      if (known) {
        results.push({ id: e.id, status: "noop" });
        continue;
      }

      const rejection = await validateEvent(tx, device, event.id, e);
      if (rejection) {
        results.push({ id: e.id, status: "invalid", reason: rejection.reason });
        continue;
      }

      const scannedAt = new Date(e.scannedAt);
      let outsideSession = false;
      if (e.kind === "checkin" && e.eventId === event.id) {
        const groupId = groupOfGuest.get(e.guestId);
        const session = groupId ? sessions.get(groupId) : undefined;
        outsideSession =
          !!session &&
          (scannedAt < session.startsAt || (!!session.endsAt && scannedAt > session.endsAt));
      }

      await tx.insert(checkinEvents).values({
        id: e.id,
        kind: e.kind,
        guestId: e.guestId,
        eventId: e.eventId,
        targetId: e.kind === "checkin" ? null : e.targetId,
        pax: e.kind === "undo" ? null : e.pax,
        method: e.kind === "checkin" ? e.method : null,
        deviceId: device.id,
        scannedAt,
        deviceTime: new Date(req.deviceTime),
        outsideSession,
      });
      results.push({ id: e.id, status: "stored" });
    }

    return { serverTime: new Date().toISOString(), results, walkinCodes };
  });
}
