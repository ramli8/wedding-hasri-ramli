import { registerSW } from "virtual:pwa-register";
import { useSyncExternalStore } from "react";
import { INVITATION_PATH } from "./invitation-path.js";

type PwaState = { needRefresh: boolean; offlineReady: boolean };

let state: PwaState = { needRefresh: false, offlineReady: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<PwaState>) => {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
};

let updateSW: ReturnType<typeof registerSW> | undefined;

/** Sejak halaman dibuka, selama ini versi baru masih boleh langsung menggantikan yang tersimpan. */
const FRESH_MS = 15_000;
const CHECK_MS = 5 * 60_000;
const TAB_LOCK = "wedding-tab";

let inUse = false;
/** Halaman sudah dipakai (diketuk, diketik, atau memindai): versi baru menunggu dipilih petugas. */
export const markInUse = () => {
  inUse = true;
};

/**
 * Tab lain bisa berisi formulir yang belum disimpan, dan ikut dimuat ulang saat versinya berganti.
 * Dicek beberapa kali: sesaat setelah dimuat ulang, halaman yang lama masih terhitung.
 */
async function isOnlyTab() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const { held = [] } = (await navigator.locks?.query()) ?? {};
    if (held.filter((lock) => lock.name === TAB_LOCK).length === 1) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

/**
 * Versi baru sudah terunduh lengkap. Bila halaman baru saja dibuka atau dimuat ulang, langsung dipakai;
 * selain itu tombol "Perbarui" yang muncul, supaya aplikasi tidak berganti di tengah pencatatan.
 */
async function onNeedRefresh() {
  const fresh = () => !inUse && performance.now() < FRESH_MS;
  if (fresh() && (await isOnlyTab()) && fresh()) await applyUpdate();
  else set({ needRefresh: true });
}

/**
 * Menyimpan aplikasi di perangkat, sekali saja dan tidak dari halaman undangan tamu. Simpanan itu untuk
 * sinyal yang lambat atau putus; selama ada internet, versi terbaru yang dipakai.
 */
export function startPwa(path: string) {
  if (updateSW || INVITATION_PATH.test(path)) return;
  for (const type of ["pointerdown", "keydown", "input"]) {
    window.addEventListener(type, markInUse, { once: true, capture: true });
  }
  // Dipegang selama tab ini terbuka.
  void navigator.locks?.request(TAB_LOCK, { mode: "shared" }, () => new Promise(() => {}));
  updateSW = registerSW({
    onNeedRefresh: () => void onNeedRefresh(),
    onOfflineReady: () => set({ offlineReady: true }),
    onRegisteredSW: (_url, registration) => {
      // Peramban menunda pengecekannya sendiri selama halaman sibuk, jadi dicek langsung. HP yang
      // dibiarkan terbuka seharian juga tetap tahu ada perbaikan. Tanpa internet: dicoba lagi nanti.
      const check = () => void registration?.update().catch(() => {});
      check();
      setInterval(check, CHECK_MS);
      document.addEventListener("visibilitychange", () => !document.hidden && check());
    },
  });
}

/** Memasang versi baru dan memuat ulang. */
export const applyUpdate = async () => updateSW?.(true);

export function usePwaState(): PwaState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
