import {
  CHECKIN_UNDO_WINDOW_MS,
  type CheckinMethod,
  MAX_PAX,
  type ResolverEvent,
  resolveCheckins,
  type SnapshotGuest,
  type StoredEvent,
  uuid7,
} from "@wedding/shared";
import { correctedIso, correctedNow } from "./clock.js";
import { db, getMeta, type LocalGroup, type OutboxEvent, type PendingWalkin } from "./db.js";
import { syncEngine, walkinToGuest } from "./sync.js";

export type GuestView = { guest: SnapshotGuest; group: LocalGroup | null };

/** VIP bila tamunya ditandai VIP atau kelompoknya VIP. Data lama di perangkat belum punya `isVip`. */
export const isVipView = (view: GuestView) =>
  view.guest.isVip === true || view.group?.isVip === true;

export type Outcome =
  | {
      status: "ok";
      view: GuestView;
      pax: number;
      checkinId: string;
      scannedAt: string;
      method: CheckinMethod;
    }
  | {
      status: "already";
      view: GuestView;
      pax: number;
      scannedAt: string;
      /** Nama perangkat yang menerima lebih dulu, atau "perangkat ini". */
      by: string;
    }
  /** Tamu rombongan yang belum tercatat: penjaga harus mengisi jumlah orang dulu. */
  | { status: "need_pax"; view: GuestView; method: CheckinMethod }
  /** `foreign`: isinya bukan kode undangan sama sekali; `unknown`: tidak ada di data HP ini. */
  | { status: "invalid"; code: string; reason: "unknown" | "foreign" };

function toResolver(e: StoredEvent | OutboxEvent): ResolverEvent {
  return {
    id: e.id,
    kind: e.kind,
    guestId: e.guestId,
    eventId: e.eventId,
    targetId: "targetId" in e ? (e.targetId ?? null) : null,
    pax: "pax" in e ? (e.pax ?? null) : null,
    scannedAt: e.scannedAt,
  };
}

/** Event yang diketahui perangkat: dari server ditambah outbox milik sendiri. */
async function eventsOf(guestId: string) {
  const known = await db.events.where("guestId").equals(guestId).toArray();
  const mine = (await db.outbox.toArray()).filter((e) => e.guestId === guestId);
  return { known, mine };
}

async function currentState(guestId: string, eventId: string) {
  const { known, mine } = await eventsOf(guestId);
  const states = resolveCheckins([...known, ...mine].map(toResolver));
  return states.find((s) => s.guestId === guestId && s.eventId === eventId) ?? null;
}

async function describeWho(checkinId: string): Promise<string> {
  if (await db.outbox.get(checkinId)) return "perangkat ini";
  const stored = await db.events.get(checkinId);
  const auth = await getMeta("auth");
  if (stored?.deviceId) {
    if (stored.deviceId === auth?.deviceId) return "perangkat ini";
    return (await db.devices.get(stored.deviceId))?.name ?? "perangkat lain";
  }
  return stored?.adminId ? "admin" : "perangkat lain";
}

async function viewOf(guest: SnapshotGuest): Promise<GuestView> {
  return { guest, group: guest.groupId ? ((await db.groups.get(guest.groupId)) ?? null) : null };
}

// Urutan outbox = urutan pengiriman. `createdAt` harus naik ketat: dua event di milidetik yang sama
// (mis. check-in lalu undo) tidak boleh tertukar, sebab server menolak undo yang tiba sebelum targetnya.
// Juga berlaku setelah halaman dimuat ulang atau jam HP mundur: lanjutkan dari outbox terakhir.
let lastStamp = 0;
let stampLoaded: Promise<void> | undefined;
const loadStamp = () =>
  (stampLoaded ??= (async () => {
    const [event, walkin] = await Promise.all([
      db.outbox.orderBy("createdAt").last(),
      db.walkins.orderBy("createdAt").last(),
    ]);
    lastStamp = Math.max(lastStamp, event?.createdAt ?? 0, walkin?.createdAt ?? 0);
  })());
const stamp = () => {
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  return lastStamp;
};

const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

/** QR berisi kode mentah; tautan /u/KODE yang disalin tamu juga diterima. */
export function extractCode(raw: string): string | null {
  const text = raw.trim().toUpperCase();
  if (CODE_PATTERN.test(text)) return text;
  const fromLink = /\/U\/([A-Z0-9]{6})(?:[/?#]|$)/.exec(text)?.[1];
  return fromLink && CODE_PATTERN.test(fromLink) ? fromLink : null;
}

/**
 * Mencatat check-in tamu. Tamu biasa tercatat 1 orang; tamu rombongan butuh `pax` dari penjaga
 * (tanpa itu hasilnya `need_pax` dan tidak ada yang ditulis). Penjaga bisa mengubah jumlahnya
 * dalam 2 menit. Bila tamu sudah tercatat, tidak ada yang ditulis.
 */
export async function checkIn(
  guest: SnapshotGuest,
  method: CheckinMethod,
  pax?: number,
): Promise<Outcome> {
  await loadStamp();
  const event = await getMeta("event");
  if (!event) throw new Error("Data acara belum diunduh. Hubungkan ke internet sekali.");

  const outcome = await db.transaction(
    "rw",
    [db.events, db.outbox, db.devices, db.groups, db.meta],
    async (): Promise<Outcome> => {
      const view = await viewOf(guest);
      const state = await currentState(guest.id, event.id);
      if (state) {
        return {
          status: "already",
          view,
          pax: state.pax,
          scannedAt: state.primary.scannedAt,
          by: await describeWho(state.primary.id),
        };
      }
      if (guest.isRombongan && pax === undefined) return { status: "need_pax", view, method };
      const count = pax ?? 1;
      if (!Number.isInteger(count) || count < 1 || count > MAX_PAX) {
        throw new Error(`Jumlah orang harus 1 sampai ${MAX_PAX}.`);
      }
      const id = uuid7();
      const scannedAt = correctedIso();
      await db.outbox.add({
        id,
        kind: "checkin",
        guestId: guest.id,
        eventId: event.id,
        pax: count,
        method,
        scannedAt,
        createdAt: stamp(),
      });
      return { status: "ok", view, pax: count, checkinId: id, scannedAt, method };
    },
  );
  if (outcome.status === "ok") syncEngine.trigger();
  return outcome;
}

export async function handleScan(raw: string, method: CheckinMethod = "qr"): Promise<Outcome> {
  const code = extractCode(raw);
  if (!code) {
    const reason = method === "qr" ? "foreign" : "unknown";
    return { status: "invalid", code: raw.trim().slice(0, 40), reason };
  }
  const guest = await db.guests.where("code").equals(code).first();
  // Belum pernah mengunduh daftar (sinyal putus saat dipasang): jangan bilang tamunya tidak dikenal.
  if (!guest && (await db.guests.count()) === 0)
    throw new Error("Daftar tamu belum terunduh. Hubungkan ke internet sekali.");
  if (!guest) return { status: "invalid", code, reason: "unknown" };
  return checkIn(guest, method);
}

// --- Koreksi ------------------------------------------------------------------------------------------

async function correctableTarget(checkinId: string) {
  const mine = await db.outbox.get(checkinId);
  const stored = mine ? undefined : await db.events.get(checkinId);
  const target = mine ?? stored;
  if (target?.kind !== "checkin") throw new Error("Check-in tidak ditemukan.");

  const auth = await getMeta("auth");
  if (!mine && stored?.deviceId !== auth?.deviceId) {
    throw new Error("Hanya perangkat yang sama yang boleh mengoreksi.");
  }
  if (correctedNow() - Date.parse(target.scannedAt) > CHECKIN_UNDO_WINDOW_MS) {
    throw new Error("Batas waktu koreksi (2 menit) sudah lewat. Minta admin.");
  }
  return target;
}

/**
 * Waktu koreksi selalu sesudah check-in dan koreksi sebelumnya. Perkiraan jam server bergeser setiap
 * sinkron; saat sinyal lambat ia bisa mundur beberapa detik, lalu koreksi yang baru saja dibuat
 * ditolak atau kalah dari yang lebih lama.
 */
async function correctionIso(target: { id: string; scannedAt: string }): Promise<string> {
  const same = (e: { targetId?: string | null }) => e.targetId === target.id;
  const earlier = [
    target,
    ...(await db.outbox.filter((e) => e.kind !== "checkin" && same(e)).toArray()),
    ...(await db.events.filter(same).toArray()),
  ].map((e) => Date.parse(e.scannedAt));
  return new Date(Math.max(correctedNow(), Math.max(...earlier) + 1)).toISOString();
}

export async function undoCheckin(checkinId: string): Promise<void> {
  await loadStamp();
  const target = await correctableTarget(checkinId);
  await db.outbox.add({
    id: uuid7(),
    kind: "undo",
    guestId: target.guestId,
    eventId: target.eventId,
    targetId: checkinId,
    scannedAt: await correctionIso(target),
    createdAt: stamp(),
  });
  syncEngine.trigger();
}

export async function changePax(checkinId: string, pax: number): Promise<void> {
  await loadStamp();
  if (!Number.isInteger(pax) || pax < 1 || pax > MAX_PAX) {
    throw new Error(`Jumlah orang harus 1 sampai ${MAX_PAX}.`);
  }
  const target = await correctableTarget(checkinId);
  await db.outbox.add({
    id: uuid7(),
    kind: "set_pax",
    guestId: target.guestId,
    eventId: target.eventId,
    targetId: checkinId,
    pax,
    scannedAt: await correctionIso(target),
    createdAt: stamp(),
  });
  syncEngine.trigger();
}

/** Sisa waktu (ms) untuk membatalkan atau mengubah jumlah sebuah check-in. */
export function undoRemainingMs(scannedAt: string): number {
  return Math.max(0, Date.parse(scannedAt) + CHECKIN_UNDO_WINDOW_MS - correctedNow());
}

// --- Walk-in ------------------------------------------------------------------------------------------

export type WalkinInput = {
  displayName: string;
  phone?: string;
  instagram?: string;
  groupId?: string | null;
  /** Jumlah orang yang datang; lebih dari 1 menandai tamunya sebagai rombongan. */
  pax: number;
  usherNote?: string;
};

/** Tamu yang tidak ada di daftar: dibuat di perangkat, langsung check-in, dikirim saat sinkron. */
export async function addWalkin(input: WalkinInput): Promise<Outcome> {
  await loadStamp();
  const event = await getMeta("event");
  if (!event) throw new Error("Data acara belum diunduh. Hubungkan ke internet sekali.");
  // Diperiksa sebelum menyimpan: bila check-in di bawah gagal, tamu walk-in sudah terlanjur
  // tersimpan (dan terkirim ke server) tanpa pernah tercatat masuk.
  if (!Number.isInteger(input.pax) || input.pax < 1 || input.pax > MAX_PAX) {
    throw new Error(`Jumlah orang harus 1 sampai ${MAX_PAX}.`);
  }
  if (!input.displayName.trim()) throw new Error("Nama tamu wajib diisi.");

  const walkin: PendingWalkin = {
    id: uuid7(),
    eventId: event.id,
    // Server menolak seluruh kiriman bila satu nama saja lebih panjang dari ini.
    displayName: input.displayName.trim().slice(0, 200).trim(),
    phone: input.phone?.trim() || null,
    instagram: input.instagram?.trim() || null,
    groupId: input.groupId ?? null,
    isRombongan: input.pax > 1,
    usherNote: input.usherNote?.trim() || null,
    createdAt: stamp(),
  };
  await db.transaction("rw", [db.walkins, db.guests], async () => {
    await db.walkins.add(walkin);
    await db.guests.put(walkinToGuest(walkin));
  });
  return checkIn(walkinToGuest(walkin), "walkin", input.pax);
}

/** Waktu tamu tercatat masuk menurut data yang diketahui perangkat ini; null = belum masuk. */
export async function checkedInAt(guestId: string): Promise<string | null> {
  const event = await getMeta("event");
  if (!event) return null;
  return (await currentState(guestId, event.id))?.primary.scannedAt ?? null;
}

export type RecentCheckin = GuestView & {
  checkinId: string;
  pax: number;
  scannedAt: string;
  /** Dicatat oleh perangkat ini. */
  mine: boolean;
};

export type DoorSummary = {
  /** Tamu (bukan orang) yang sudah tercatat masuk di acara ini. */
  checkedIn: number;
  /** Jumlah orang yang masuk, termasuk anggota rombongan. */
  pax: number;
  /** Check-in terbaru, paling baru di depan. */
  recent: RecentCheckin[];
};

/** Ringkasan pintu masuk menurut data yang diketahui perangkat ini (server + outbox sendiri). */
export async function doorSummary(limit = 8): Promise<DoorSummary> {
  const event = await getMeta("event");
  if (!event) return { checkedIn: 0, pax: 0, recent: [] };
  const auth = await getMeta("auth");
  const [known, mine] = await Promise.all([db.events.toArray(), db.outbox.toArray()]);
  const mineIds = new Set(mine.map((e) => e.id));
  const all = [
    ...known.map((e) => ({
      ...toResolver(e),
      mine: mineIds.has(e.id) || (!!e.deviceId && e.deviceId === auth?.deviceId),
    })),
    ...mine.map((e) => ({ ...toResolver(e), mine: true })),
  ];
  const states = resolveCheckins(all).filter((s) => s.eventId === event.id);
  const latest = [...states]
    .sort((a, b) => Date.parse(b.primary.scannedAt) - Date.parse(a.primary.scannedAt))
    .slice(0, limit);
  const recent: RecentCheckin[] = [];
  for (const state of latest) {
    const guest = await db.guests.get(state.guestId);
    if (!guest) continue;
    recent.push({
      ...(await viewOf(guest)),
      checkinId: state.primary.id,
      pax: state.pax,
      scannedAt: state.primary.scannedAt,
      mine: state.primary.mine,
    });
  }
  return {
    checkedIn: states.length,
    pax: states.reduce((sum, s) => sum + s.pax, 0),
    recent,
  };
}
