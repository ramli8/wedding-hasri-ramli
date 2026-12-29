import { formatBuwuhItems } from "@wedding/shared";
import { CircleAlert, CloudUpload, Pencil, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { BIG_INPUT } from "@/components/device/controls";
import { type BuwuhRow, canEdit } from "../../lib/buwuh/db.js";
import { formatRupiah } from "../../lib/format.js";

const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });

/**
 * Riwayat catatan di HP ini, bergaya buku buwuh: nomor urut, nama, alamat, dan pemberiannya.
 * Di atasnya total uang yang dicatat di HP ini. Tombol ubah (pensil) hanya ada selama 10 menit
 * setelah mencatat (lihat BUWUH_EDIT_WINDOW_MS); sesudahnya perbaikan lewat admin.
 */
export function HistoryView({
  rows,
  onPick,
}: {
  rows: BuwuhRow[];
  onPick: (row: BuwuhRow) => void;
}) {
  const [query, setQuery] = useState("");
  // Diperbarui tiap 15 detik supaya tombol ubah hilang tepat waktu.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const money = rows.reduce((sum, row) => sum + row.amount, 0);
  const envelopes = rows.filter((row) => row.amount > 0).length;
  const counts = [
    envelopes > 0 && `${envelopes} amplop`,
    rows.length > envelopes && `${rows.length - envelopes} pemberi barang`,
  ].filter(Boolean);

  // Nomor urut seperti di buku: catatan pertama = 1.
  const numbered = rows.map((row, i) => ({ row, number: rows.length - i }));
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? numbered.filter(({ row }) =>
        [row.name, row.address, formatBuwuhItems(row.items)].some((text) =>
          text?.toLowerCase().includes(needle),
        ),
      )
    : numbered;

  return (
    <div className="flex flex-col gap-3 p-4 pb-10">
      {rows.length > 0 && (
        <section className="rounded-2xl bg-card px-4 py-4">
          <p className="text-[15px] text-muted-foreground">{counts.join(" · ")}</p>
          {money > 0 && (
            <p className="text-[2rem] leading-tight font-bold tracking-tight tabular-nums">
              {formatRupiah(money)}
            </p>
          )}
        </section>
      )}

      <label className="relative block">
        <span className="sr-only">Cari nama, alamat, atau barang</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nama, alamat, atau barang"
          className={`${BIG_INPUT} ps-12`}
        />
      </label>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-base text-muted-foreground">
          {rows.length === 0 ? "Belum ada catatan." : "Tidak ada yang cocok."}
        </p>
      ) : (
        <ol className="divide-y overflow-hidden rounded-2xl bg-card">
          {shown.map(({ row, number }) => (
            <li key={row.id} className="flex min-h-17 items-center gap-3 py-2 ps-3.5 pe-3">
              <span className="w-6 shrink-0 text-[15px] font-semibold text-muted-foreground tabular-nums">
                {number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg leading-snug font-semibold">
                  {row.name}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {[row.address, timeFmt.format(new Date(row.recordedAt))]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {row.items.length > 0 && (
                  <span className="block text-base">{formatBuwuhItems(row.items)}</span>
                )}
                {row.version > row.syncedVersion && !row.syncError && (
                  <span className="flex items-center gap-1 text-sm font-semibold text-warning-ink">
                    <CloudUpload className="size-4" aria-hidden />
                    antre
                  </span>
                )}
                {row.syncError && (
                  <span className="flex items-center gap-1 text-sm font-semibold text-destructive-ink">
                    <CircleAlert className="size-4 shrink-0" aria-hidden />
                    {row.syncError}
                  </span>
                )}
              </span>
              {row.amount > 0 && (
                <span className="shrink-0 text-lg font-bold tabular-nums">
                  {row.amount.toLocaleString("id-ID")}
                </span>
              )}
              {canEdit(row, now) && (
                <button
                  type="button"
                  onClick={() => onPick(row)}
                  aria-label={`Ubah catatan ${row.name}`}
                  className="press grid size-12 shrink-0 place-items-center rounded-xl border-[1.5px] border-input"
                >
                  <Pencil className="size-5" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
