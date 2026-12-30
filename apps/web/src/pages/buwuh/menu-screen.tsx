import { Link } from "@tanstack/react-router";
import { BUWUH_GENDERS, type BuwuhGender } from "@wedding/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { COLUMN, DeviceScreen, SOFT } from "@/components/device/screen";
import { SyncNote } from "@/components/device/sync-note";
import { UpdateNotice } from "@/components/update-notice";
import { cn } from "@/lib/utils";
import { type BuwuhRow, countPending } from "../../lib/buwuh/db.js";
import { useBuwuhSyncStatus } from "../../lib/buwuh/sync.js";

export const GENDER_LABEL: Record<BuwuhGender, string> = {
  perempuan: "Perempuan",
  "laki-laki": "Laki-laki",
};

/** Layar awal: dua kartu besar yang mengisi layar. */
export function MenuScreen({
  rows,
  onPick,
  onHistory,
}: {
  rows: BuwuhRow[];
  onPick: (gender: BuwuhGender) => void;
  onHistory: () => void;
}) {
  return (
    <DeviceScreen surface="ground">
      <header className={cn(COLUMN, "flex min-h-12 shrink-0 items-center justify-between gap-3")}>
        <h1 className="ps-2 text-[1.75rem] font-bold tracking-[-0.03em]">Buwuh</h1>
        <button
          type="button"
          onClick={onHistory}
          className={cn("press h-12 shrink-0 rounded-full px-5 text-base font-semibold", SOFT)}
        >
          Riwayat
        </button>
      </header>
      <UpdateNotice className={cn(COLUMN, SOFT, "mt-4")} />
      <Status />
      <div className={cn(COLUMN, "flex min-h-0 flex-1 flex-col gap-3 pt-4 short:flex-row")}>
        {BUWUH_GENDERS.map((gender) => {
          return (
            <button
              key={gender}
              type="button"
              onClick={() => onPick(gender)}
              className={cn(
                "press flex min-h-0 flex-1 flex-col justify-between rounded-[2.25rem] p-7 text-start compact:p-5",
                gender === "perempuan" ? "bg-primary text-primary-foreground" : "on-card",
              )}
            >
              <span className="text-[2.125rem] leading-tight font-bold tracking-[-0.03em] compact:text-3xl">
                {GENDER_LABEL[gender]}
              </span>
              <span className="text-lg font-medium opacity-70">
                {rows.filter((row) => row.gender === gender).length} orang
              </span>
            </button>
          );
        })}
      </div>
    </DeviceScreen>
  );
}

/** Hanya tampil bila ada yang perlu diketahui: offline, belum terkirim, atau HP ditolak. */
function Status() {
  const status = useBuwuhSyncStatus();
  const pending = useLiveQuery(countPending, [], 0);
  if (status.authError) {
    return (
      <p
        role="alert"
        className={cn(COLUMN, SOFT, "mt-4 grid rounded-3xl px-5 pt-3 text-base font-medium")}
      >
        {status.authError}
        <Link to="/buwuh/pasang" className="flex h-11 items-center font-semibold underline">
          Masukkan kode baru
        </Link>
      </p>
    );
  }
  return (
    <SyncNote
      online={status.online}
      pending={pending}
      className={cn(COLUMN, "shrink-0 px-2 pt-2 text-muted-foreground")}
    />
  );
}
