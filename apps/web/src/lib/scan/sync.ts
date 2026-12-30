import type { PushRequest, SnapshotGuest, SnapshotResponse } from "@wedding/shared";
import { useSyncExternalStore } from "react";
import { ApiError } from "../api.js";
import { loadClockOffset, updateClockOffset } from "./clock.js";
import { db, getMeta, pendingCount, setMeta } from "./db.js";
import { deviceApi } from "./device-api.js";
import { APP_VERSION } from "./version.js";

export type SyncStatus = {
  /** Sinkronisasi terakhir berhasil, artinya server terjangkau. */
  online: boolean;
  syncing: boolean;
  lastSyncAt: number | null;
  lastError: string | null;
  /** Aplikasi terlalu lama untuk server. Scan tetap jalan; sinkronisasi berhenti sampai diperbarui. */
  outdated: boolean;
  /** Perangkat dicabut admin. */
  revoked: boolean;
};

const BASE_INTERVAL_MS = 5_000;
const MAX_INTERVAL_MS = 30_000;
const PUSH_CHUNK = 200;
/** Batas server 200 tamu baru sekali kirim. */
const WALKIN_CHUNK = 100;

/**
 * Mengirim outbox lalu menarik perubahan dari server, berulang selama aplikasi terbuka.
 * Outbox tidak pernah dihapus sebelum server mengonfirmasi, sehingga gagal di tengah jalan
 * hanya berarti dikirim ulang (server idempoten berdasarkan id event).
 */
export class SyncEngine {
  private status: SyncStatus = {
    online: false,
    syncing: false,
    lastSyncAt: null,
    lastError: null,
    outdated: false,
    revoked: false,
  };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  private rerun = false;
  private started = false;
  private failures = 0;

  getSnapshot = () => this.status;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private update(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch };
    for (const listener of this.listeners) listener();
  }

  async start() {
    if (this.started) return;
    this.started = true;
    await loadClockOffset();
    // `outdated` sengaja tidak dibaca dari penyimpanan: tanda itu dari versi aplikasi sebelumnya,
    // dan setelah aplikasi diperbarui sinkron harus dicoba lagi. Bila versi ini masih terlalu lama,
    // server menjawab 426 di percobaan pertama dan tandanya muncul lagi. Dulu tanda ini menempel
    // selamanya sehingga sinkron tidak pernah jalan lagi walau aplikasi sudah diperbarui.
    await setMeta("outdated", false);
    this.update({
      lastSyncAt: (await getMeta("lastSyncAt")) ?? null,
      outdated: false,
      revoked: (await getMeta("revoked")) ?? false,
    });
    window.addEventListener("online", this.trigger);
    this.schedule(0);
  }

  stop() {
    this.started = false;
    clearTimeout(this.timer);
    window.removeEventListener("online", this.trigger);
  }

  /**
   * Setelah dipasangkan ulang atau dilepas: lupakan tanda "dicabut"/"usang" milik token lama. Tanpa
   * ini status di memori tetap `revoked` dan sinkron berhenti sampai halaman dimuat ulang.
   */
  clearAuthFlags() {
    this.failures = 0;
    this.update({ revoked: false, outdated: false, lastError: null });
  }

  /** Sinkronkan segera (mis. setelah check-in baru). */
  trigger = () => {
    if (!this.started) return;
    // Putaran yang sedang berjalan menjadwalkan ulang saat selesai dan akan menimpa jadwal ini;
    // check-in yang dicatat di tengahnya lalu menunggu putaran berikutnya (±5 detik, lebih lama saat
    // sinyal buruk).
    if (this.running) this.rerun = true;
    else this.schedule(300);
  };

  /** Sinkronkan sekarang dan tunggu selesai (untuk tombol "Sinkron sekarang"). */
  async syncNow() {
    await this.runOnce();
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    if (!this.started || this.status.revoked) return;
    this.timer = setTimeout(() => void this.runOnce(), delay);
  }

  private async runOnce() {
    if (this.running) {
      this.rerun = true;
      return;
    }
    const auth = await getMeta("auth");
    if (!auth || this.status.revoked) return;

    this.running = true;
    this.update({ syncing: true });
    try {
      if (!this.status.outdated) {
        await this.push(auth.token);
        await this.pull(auth.token);
      }
      this.failures = 0;
      const now = Date.now();
      await setMeta("lastSyncAt", now);
      this.update({ online: true, lastError: null, lastSyncAt: now });
    } catch (err) {
      await this.handleError(err);
    } finally {
      this.running = false;
      this.update({ syncing: false });
      const delay = this.rerun
        ? 300
        : Math.min(BASE_INTERVAL_MS * 2 ** this.failures, MAX_INTERVAL_MS);
      this.rerun = false;
      this.schedule(delay);
    }
  }

  private async handleError(err: unknown) {
    this.failures += 1;
    if (err instanceof ApiError) {
      // 401 lain: perangkatnya sudah dihapus admin. Tanpa ini HP tidak pernah ditawari kode baru.
      if (err.code === "DEVICE_REVOKED" || err.status === 401) {
        await setMeta("revoked", true);
        this.update({ revoked: true, online: true, lastError: err.message });
        return;
      }
      if (err.code === "APP_OUTDATED") {
        await setMeta("outdated", true);
        this.update({ outdated: true, online: true, lastError: err.message });
        return;
      }
      this.update({ online: err.code !== "NETWORK" && err.status < 500, lastError: err.message });
      return;
    }
    this.update({ online: false, lastError: err instanceof Error ? err.message : "Gagal sinkron" });
  }

  private async push(token: string) {
    // Kirim berkala meski kosong: itu yang memberi tahu dashboard bahwa perangkat hidup.
    for (let round = 0; round < 20; round++) {
      const queued = await db.outbox
        .orderBy("createdAt")
        .filter((e) => !e.sentAt)
        .limit(PUSH_CHUNK)
        .toArray();
      const walkins = await db.walkins.orderBy("createdAt").limit(WALKIN_CHUNK).toArray();
      // Tamu baru harus lebih dulu dikenal server daripada check-in-nya. Selama masih mungkin ada
      // sisa tamu baru, check-in menunggu kiriman berikutnya.
      const moreWalkins = walkins.length === WALKIN_CHUNK;
      const events = moreWalkins ? [] : queued;

      const body: PushRequest = {
        deviceTime: new Date().toISOString(),
        appVersion: APP_VERSION,
        pendingOutbox: await pendingCount(),
        walkins: walkins.map(({ createdAt: _created, ...walkin }) => walkin),
        events: events.map(({ createdAt: _created, sentAt: _sent, ...event }) => event),
      };

      const sentAt = Date.now();
      const response = await deviceApi.push(token, body);
      await updateClockOffset(response.serverTime, sentAt, Date.now());

      await db.transaction("rw", [db.outbox, db.walkins, db.rejected, db.guests], async () => {
        for (const result of response.results) {
          if (result.status === "invalid") {
            const rejected = events.find((e) => e.id === result.id);
            if (rejected) {
              await db.rejected.put({
                id: rejected.id,
                kind: rejected.kind,
                guestId: rejected.guestId,
                reason: result.reason ?? "Ditolak server",
                at: Date.now(),
              });
            }
            await db.outbox.delete(result.id);
          } else {
            // Diterima. Tetap disimpan sampai terlihat di data server (lihat pull).
            await db.outbox.update(result.id, { sentAt: Date.now() });
          }
        }
        for (const { id, code } of response.walkinCodes) {
          await db.guests.update(id, { code });
        }
        await db.walkins.bulkDelete(walkins.map((w) => w.id));
      });

      if (!moreWalkins && events.length < PUSH_CHUNK) break;
    }
  }

  private async pull(token: string) {
    const storedEvent = await getMeta("event");
    let since = {
      rev: (await getMeta("guestRev")) ?? 0,
      seq: (await getMeta("checkinSeq")) ?? 0,
    };

    let replace = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      const sentAt = Date.now();
      const snap = await deviceApi.snapshot(token, since);
      await updateClockOffset(snap.serverTime, sentAt, Date.now());

      // Acara check-in berganti: data lama tidak berlaku, unduh ulang dari nol.
      if (storedEvent && storedEvent.id !== snap.event.id && (since.rev > 0 || since.seq > 0)) {
        // Data lama baru dibuang setelah yang baru diterima, supaya sinyal yang putus di tengahnya tidak
        // meninggalkan HP tanpa daftar tamu.
        replace = true;
        since = { rev: 0, seq: 0 };
        continue;
      }

      const isFull = since.rev === 0 || !!snap.reset;
      await db.transaction(
        "rw",
        [db.guests, db.groups, db.sessions, db.events, db.devices, db.outbox, db.walkins, db.meta],
        async () => {
          if (snap.reset) {
            await requeueLost(snap);
            this.rerun = true;
          }
          if (replace || snap.reset) await db.events.clear();
          if (isFull) {
            await db.guests.clear();
            // Tamu baru dari HP ini yang belum terkirim belum ada di data server.
            await db.guests.bulkPut((await db.walkins.toArray()).map(walkinToGuest));
          }
          const toDelete: string[] = [];
          const toPut: SnapshotGuest[] = [];
          for (const guest of snap.guests) {
            if (guest.invited) toPut.push(guest);
            else toDelete.push(guest.id);
          }
          if (toDelete.length) await db.guests.bulkDelete(toDelete);
          if (toPut.length) await db.guests.bulkPut(toPut);

          await db.groups.clear();
          await db.groups.bulkPut(snap.groups);
          await db.sessions.clear();
          await db.sessions.bulkPut(snap.sessions);
          if (snap.devices.length) await db.devices.bulkPut(snap.devices);
          if (snap.events.length) await db.events.bulkPut(snap.events);

          // Event milik sendiri yang sudah terkirim dan kini ada di data server tidak perlu disimpan
          // dua kali. Sisa event lama dari acara lain dibuang.
          const sent = await db.outbox.filter((e) => !!e.sentAt).toArray();
          const confirmed = await db.events.bulkGet(sent.map((e) => e.id));
          const drop = sent
            .filter((e, i) => confirmed[i] || e.eventId !== snap.event.id)
            .map((e) => e.id);
          if (drop.length) await db.outbox.bulkDelete(drop);

          await setMeta("event", snap.event);
          await setMeta("protocol", snap.protocol);
          await setMeta(
            "guestRev",
            snap.reset ? snap.guestRev : Math.max(since.rev, snap.guestRev),
          );
          await setMeta(
            "checkinSeq",
            snap.reset ? snap.checkinSeq : Math.max(since.seq, snap.checkinSeq),
          );
        },
      );
      return;
    }
  }
}

/**
 * Database dipulihkan dari cadangan: check-in dan tamu baru dari HP ini yang hilang di server masuk
 * antrean lagi. Server mengenali id-nya, jadi yang ternyata masih ada tidak tercatat dua kali.
 */
async function requeueLost(snap: SnapshotResponse) {
  const auth = await getMeta("auth");
  const kept = new Set(snap.events.map((e) => e.id));
  const lost = await db.events
    .filter((e) => e.deviceId === auth?.deviceId && e.eventId === snap.event.id && !kept.has(e.id))
    .toArray();
  const known = new Set(snap.guests.map((g) => g.id));
  for (const [i, event] of lost.sort((a, b) => a.seq - b.seq).entries()) {
    const createdAt = i + 1;
    const { id, guestId, eventId, targetId, scannedAt } = event;
    const base = { id, guestId, eventId, scannedAt, createdAt };
    if (event.kind === "checkin") {
      const { pax, method } = event;
      await db.outbox.put({ ...base, kind: "checkin", pax: pax ?? 1, method: method ?? "qr" });
      const guest = known.has(guestId) ? undefined : await db.guests.get(guestId);
      if (guest?.source === "walkin") {
        const { displayName, groupId, isRombongan, usherNote } = guest;
        await db.walkins.put({
          id: guestId,
          eventId,
          displayName,
          groupId,
          isRombongan,
          usherNote,
          createdAt,
        });
      }
    } else if (targetId && event.kind === "undo") {
      await db.outbox.put({ ...base, kind: "undo", targetId });
    } else if (targetId && event.kind === "set_pax") {
      await db.outbox.put({ ...base, kind: "set_pax", targetId, pax: event.pax ?? 1 });
    }
  }
  // Yang sudah terkirim tetapi belum terlihat kembali juga ikut hilang: kirim ulang.
  await db.outbox
    .filter((e) => !!e.sentAt && !kept.has(e.id))
    .modify((e) => {
      delete e.sentAt;
    });
}

/** Bentuk tamu walk-in yang belum terkirim sebagai tamu lokal (belum punya kode). */
export function walkinToGuest(walkin: {
  id: string;
  displayName: string;
  groupId?: string | null;
  isRombongan?: boolean;
  usherNote?: string | null;
}): SnapshotGuest {
  return {
    id: walkin.id,
    code: null,
    displayName: walkin.displayName,
    groupId: walkin.groupId ?? null,
    isRombongan: walkin.isRombongan ?? false,
    usherNote: walkin.usherNote ?? null,
    source: "walkin",
    invited: true,
    rev: 0,
  };
}

export const syncEngine = new SyncEngine();

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(syncEngine.subscribe, syncEngine.getSnapshot);
}
