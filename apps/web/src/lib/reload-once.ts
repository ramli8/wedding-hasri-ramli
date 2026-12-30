const KEY = "muat-ulang-galat";
const EVERY_MS = 60_000;

/**
 * Memuat ulang halaman alat hari-H yang rusak, paling sering sekali semenit supaya kerusakan yang
 * menetap tidak menjadi putaran muat ulang. False bila baru saja dimuat ulang.
 */
export function reloadOnce(): boolean {
  const last = Number(sessionStorage.getItem(KEY) ?? 0);
  if (Date.now() - last < EVERY_MS) return false;
  sessionStorage.setItem(KEY, String(Date.now()));
  window.location.reload();
  return true;
}
