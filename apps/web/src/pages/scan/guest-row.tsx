import type { SnapshotGuest } from "@wedding/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { BigButton } from "@/components/device/controls";
import { cn } from "@/lib/utils";
import {
  checkedInAt,
  isVipView,
  type RecentCheckin,
  undoRemainingMs,
} from "../../lib/scan/actions.js";
import { db, type LocalGroup } from "../../lib/scan/db.js";
import { formatClock } from "../../lib/scan/format.js";

export type Found = { guest: SnapshotGuest; group: LocalGroup | null; at: string | null };

/** Tamu hasil pencarian beserta kelompok dan jam masuknya. */
export function useFound(find: (query: string) => Promise<SnapshotGuest[]>, query: string) {
  const [found, setFound] = useState<Found[]>([]);
  const groups = useLiveQuery(() => db.groups.toArray(), [], []);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const guests = await find(query);
      const rows = await Promise.all(
        guests.map(async (guest) => ({
          guest,
          group: groups.find((group) => group.id === guest.groupId) ?? null,
          at: await checkedInAt(guest.id),
        })),
      );
      if (!cancelled) setFound(rows);
    })();
    return () => {
      cancelled = true;
    };
  }, [find, query, groups]);
  return found;
}

/** Satu tamu dengan tombol Masuk; yang sudah masuk tampil abu dengan jamnya. */
export function GuestRow({ found, onPick }: { found: Found; onPick: () => void }) {
  const { guest, group, at } = found;
  const vip = isVipView(found);
  const detail = [vip && "VIP", group?.name ?? guest.code].filter(Boolean).join(", ");
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        className="press flex min-h-23 w-full items-center gap-3 py-2 text-start compact:min-h-18"
      >
        <span className={cn("grid min-w-0 flex-1 gap-0.5", at && "text-muted-foreground")}>
          <span className="line-clamp-2 text-xl leading-snug font-semibold wrap-anywhere">
            {guest.displayName}
          </span>
          <span
            className={cn("truncate text-base text-muted-foreground", {
              "font-semibold text-foreground": vip && !at,
            })}
          >
            {at ? `Masuk ${formatClock(at)}` : detail}
          </span>
        </span>
        {!at && (
          <span className="grid h-13 shrink-0 place-items-center rounded-full bg-primary px-6 text-[1.0625rem] font-semibold text-primary-foreground">
            Masuk
          </span>
        )}
      </button>
    </li>
  );
}

/** Tamu yang baru masuk; milik HP ini bisa diubah selama koreksi masih boleh (2 menit). */
export function RecentRow({ item, onEdit }: { item: RecentCheckin; onEdit: () => void }) {
  const [editable, setEditable] = useState(false);
  useEffect(() => {
    const remaining = item.mine ? undoRemainingMs(item.scannedAt) : 0;
    setEditable(remaining > 0);
    if (remaining <= 0) return;
    const timer = setTimeout(() => setEditable(false), remaining);
    return () => clearTimeout(timer);
  }, [item.mine, item.scannedAt]);
  return (
    <li className="flex min-h-23 items-center gap-3 py-2 compact:min-h-18">
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="line-clamp-2 text-xl leading-snug font-semibold wrap-anywhere">
          {item.guest.displayName}
        </span>
        <span className="truncate text-base text-muted-foreground">
          {item.pax} orang{isVipView(item) && ", VIP"}
        </span>
      </span>
      {editable && (
        <BigButton
          tone="outline"
          onClick={onEdit}
          aria-label={`Ubah check-in ${item.guest.displayName}`}
          className="min-h-12 px-5 text-base compact:min-h-11"
        >
          Ubah
        </BigButton>
      )}
      <span className="shrink-0 text-lg font-medium text-muted-foreground tabular-nums">
        {formatClock(item.scannedAt)}
      </span>
    </li>
  );
}
