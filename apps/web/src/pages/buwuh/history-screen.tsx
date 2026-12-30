import { envelopeAt, formatBuwuhItems } from "@wedding/shared";
import { Search, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { BigButton, SearchField } from "@/components/device/controls";
import {
  COLUMN,
  DEVICE_CARD,
  DeviceScreen,
  RoundButton,
  ScreenHead,
} from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { type BuwuhRow, canEdit } from "../../lib/buwuh/db.js";
import { formatClock } from "../../lib/scan/format.js";
import { formatItem } from "./goods.js";

/** Banyaknya baris yang digambar; sisanya lewat pencarian. */
const SHOWN = 200;

/** Semua pemberi dari semua HP meja, terbaru lebih dulu. */
export function HistoryScreen({
  rows,
  query,
  onQuery,
  onBack,
  onOpen,
  menu,
}: {
  rows: BuwuhRow[];
  /** Null = pencarian tertutup. */
  query: string | null;
  onQuery: (query: string | null) => void;
  onBack: () => void;
  onOpen: (row: BuwuhRow) => void;
  menu: ReactNode;
}) {
  const needle = query?.trim().toLowerCase() ?? "";
  const found = needle
    ? rows.filter((row) =>
        [row.name, row.address, formatBuwuhItems(row.items)].some((text) =>
          text?.toLowerCase().includes(needle),
        ),
      )
    : rows;

  return (
    <DeviceScreen surface="ground">
      {query === null ? (
        <ScreenHead title={`${rows.length} pemberi`} onBack={onBack}>
          <RoundButton icon={Search} label="Cari" onClick={() => onQuery("")} />
          {menu}
        </ScreenHead>
      ) : (
        <div className={cn(COLUMN, "flex shrink-0 items-center gap-3")}>
          <SearchField
            autoFocus
            aria-label="Cari nama, alamat, atau barang"
            placeholder="Nama"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          />
          <RoundButton icon={X} label="Tutup pencarian" onClick={() => onQuery(null)} />
        </div>
      )}

      <ul
        className={cn(
          COLUMN,
          DEVICE_CARD,
          "mt-4 min-h-0 overflow-y-auto overscroll-contain px-6 py-2 empty:hidden",
        )}
      >
        {found.slice(0, SHOWN).map((row) => (
          <li key={row.id}>
            <button
              type="button"
              onClick={() => onOpen(row)}
              className="press flex min-h-22 w-full items-center gap-3 py-2 text-start"
            >
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate text-[1.1875rem] font-semibold">{row.name}</span>
                <span
                  className={cn(
                    "truncate text-base text-muted-foreground",
                    row.syncError && "font-semibold text-destructive-ink",
                  )}
                >
                  {row.syncError ?? (formatBuwuhItems(row.items) || row.address)}
                </span>
              </span>
              {envelopeAt(row.envelopes) && (
                <span className="shrink-0 text-base font-medium text-muted-foreground">Amplop</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </DeviceScreen>
  );
}

/** Satu pemberi: semua isinya, dan yang masih bisa dilakukan di HP ini. */
export function GiverScreen({
  row,
  onBack,
  onEdit,
  onDelete,
}: {
  row: BuwuhRow;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // Tombol Ubah hilang tepat waktu (lihat BUWUH_EDIT_WINDOW_MS).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(timer);
  }, []);
  const editable = canEdit(row, now);
  const envelope = envelopeAt(row.envelopes);

  return (
    <DeviceScreen surface="ground">
      <ScreenHead onBack={onBack} />
      <div
        className={cn(
          COLUMN,
          DEVICE_CARD,
          "mt-4 min-h-0 overflow-y-auto overscroll-contain p-7 compact:mt-3 compact:p-5",
        )}
      >
        <h2 className="text-[2.375rem] leading-[1.15] font-bold tracking-[-0.03em] text-balance wrap-anywhere compact:text-3xl">
          {row.name}
        </h2>
        {row.address && (
          <p className="pt-1.5 text-xl font-medium text-muted-foreground">{row.address}</p>
        )}
        <ul className="pt-6 text-[1.375rem] leading-[1.42] font-semibold compact:pt-4 compact:text-xl">
          {row.items.map((item) => (
            <li key={item.name}>{formatItem(item)}</li>
          ))}
          {envelope && <li>Amplop {formatClock(envelope)}</li>}
        </ul>
        {row.syncError && (
          <p role="alert" className="pt-4 text-lg font-semibold text-destructive-ink">
            {row.syncError}
          </p>
        )}
      </div>
      {editable && (
        <footer
          className={cn(COLUMN, "grid shrink-0 grid-cols-2 gap-3 pt-4 compact:gap-2 compact:pt-3")}
        >
          <BigButton tone="danger" onClick={onDelete}>
            Hapus
          </BigButton>
          <BigButton tone="outline" onClick={onEdit}>
            Ubah
          </BigButton>
        </footer>
      )}
    </DeviceScreen>
  );
}
