import { ApiError } from "./api.js";

/**
 * Menjalankan aksi yang sama untuk beberapa baris sampai semuanya selesai. Baris yang sudah tidak ada
 * (404, mis. baru dihapus admin lain) dianggap beres; galat lain dilempar setelah sisanya dikerjakan.
 */
export async function settleAll<T, R>(items: readonly T[], run: (item: T) => Promise<R>) {
  const results = await Promise.allSettled(items.map(run));
  const failed = results.find(
    (r) => r.status === "rejected" && !(r.reason instanceof ApiError && r.reason.status === 404),
  );
  if (failed?.status === "rejected") throw failed.reason;
  return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}
