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

/** Menyimpan aplikasi untuk offline, sekali saja dan tidak dari halaman undangan tamu. */
export function startPwa(path: string) {
  if (updateSW || INVITATION_PATH.test(path)) return;
  updateSW = registerSW({
    onNeedRefresh: () => set({ needRefresh: true }),
    onOfflineReady: () => set({ offlineReady: true }),
  });
}

/** Memasang versi baru dan memuat ulang. Panggil hanya saat penjaga memilihnya. */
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
