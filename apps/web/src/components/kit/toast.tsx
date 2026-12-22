import { CheckCircle2, CircleAlert } from "lucide-react";
import { useSyncExternalStore } from "react";

type Toast = { id: number; message: string; tone: "success" | "error"; at: number };

const SHOW_MS = 4_000;
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

/** Notifikasi di atas layar yang menyebut aksinya, mis. "Tamu ditambahkan". Hilang setelah 4 detik. */
export function toast(message: string, tone: Toast["tone"] = "success", showMs = SHOW_MS) {
  const item = { id: nextId++, message, tone, at: Date.now() };
  // Satu pesan saja yang tampil: simpan beruntun tidak menumpuk.
  toasts = [item];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== item.id);
    emit();
  }, showMs);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Dipasang sekali di AppLayout. */
export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[100] flex justify-center px-4"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border bg-popover px-4 py-3 text-base font-medium text-popover-foreground shadow-lg duration-200 animate-in fade-in slide-in-from-top-4 motion-reduce:animate-none"
        >
          {t.tone === "success" ? (
            <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden />
          ) : (
            <CircleAlert className="size-5 shrink-0 text-destructive" aria-hidden />
          )}
          {t.message}
        </div>
      ))}
    </div>
  );
}
