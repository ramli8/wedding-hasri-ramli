import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Selama online, kiriman biasanya selesai sebelum sempat terbaca; yang tertahan saja yang tampil. */
const STUCK_MS = 8_000;

/** "Offline, 3 belum terkirim". Kosong bila semuanya beres. */
export function SyncNote({
  online,
  pending,
  className,
}: {
  online: boolean;
  pending: number;
  className?: string;
}) {
  const [stuck, setStuck] = useState(false);
  const waiting = pending > 0;
  useEffect(() => {
    if (!waiting) {
      setStuck(false);
      return;
    }
    const timer = setTimeout(() => setStuck(true), STUCK_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const queue = waiting && (stuck || !online) ? `${pending} belum terkirim` : "";
  return (
    <p role="status" className={cn("min-w-0 text-base font-medium empty:hidden", className)}>
      {[!online && "Offline", queue].filter(Boolean).join(", ")}
    </p>
  );
}
