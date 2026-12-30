import type { SnapshotGuest } from "@wedding/shared";
import MiniSearch from "minisearch";
import { nameWords, words } from "../name-words.js";
import { extractCode } from "./actions.js";
import { db, getMeta } from "./db.js";

let index: MiniSearch<SnapshotGuest> | null = null;
let signature = "";

/** Indeks dibangun ulang hanya bila daftar tamu berubah (1000 tamu: puluhan milidetik). */
async function ensureIndex() {
  const next = `${await db.guests.count()}:${(await getMeta("guestRev")) ?? 0}:${await db.walkins.count()}`;
  if (index && next === signature) return index;
  index = new MiniSearch<SnapshotGuest>({
    fields: ["displayName", "code"],
    idField: "id",
    searchOptions: { prefix: true, fuzzy: 0.2, combineWith: "AND" },
  });
  index.addAll(await db.guests.toArray());
  signature = next;
  return index;
}

/** Mencari tamu berdasarkan nama atau kode, tahan salah ketik, tanpa jaringan. */
export async function searchGuests(query: string, limit = 8): Promise<SnapshotGuest[]> {
  const text = query.trim();
  if (text.length < 2) return [];

  // Kode lengkap: cocokkan persis, lalu tampilkan sebagai satu-satunya hasil.
  const code = extractCode(text);
  if (code) {
    const exact = await db.guests.where("code").equals(code).first();
    if (exact) return [exact];
  }

  const found = (await ensureIndex()).search(text).slice(0, limit);
  const guests = await db.guests.bulkGet(found.map((r) => r.id as string));
  return guests.filter((g): g is SnapshotGuest => !!g);
}

/** Ketikannya benar-benar kode atau awal kata di nama tamu ini, bukan sekadar mirip. */
export function isTyped(guest: SnapshotGuest, query: string): boolean {
  if (guest.code && extractCode(query) === guest.code) return true;
  const name = words(guest.displayName);
  const typed = words(query);
  return typed.length > 0 && typed.every((word) => name.some((part) => part.startsWith(word)));
}

/** Tamu yang namanya mirip dengan nama yang sedang diketik sebagai tamu baru (sapaan diabaikan). */
export async function similarGuests(name: string, limit = 3): Promise<SnapshotGuest[]> {
  const text = nameWords(name).join(" ");
  if (text.replace(/ /g, "").length < 3) return [];
  const found = (await ensureIndex())
    .search(text, { fields: ["displayName"], fuzzy: (term) => (term.length >= 5 ? 0.2 : false) })
    .slice(0, limit);
  const guests = await db.guests.bulkGet(found.map((r) => r.id as string));
  return guests.filter((g): g is SnapshotGuest => !!g);
}
