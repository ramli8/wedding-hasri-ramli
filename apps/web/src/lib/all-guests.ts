import type { Guest } from "@wedding/shared";
import { adminApi, type GuestQuery } from "./admin-api.js";

/** Semua tamu yang cocok dengan saringan, dari semua halamannya. */
export async function loadAllGuests(
  query: Omit<GuestQuery, "page" | "pageSize">,
): Promise<Guest[]> {
  const all: Guest[] = [];
  for (let page = 1; page <= 20; page++) {
    const result = await adminApi.guests.list({ ...query, page, pageSize: 200 });
    all.push(...result.items);
    if (all.length >= result.total || result.items.length === 0) break;
  }
  return all;
}
