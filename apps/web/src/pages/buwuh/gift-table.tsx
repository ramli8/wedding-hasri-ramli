import type { ColumnDef } from "@tanstack/react-table";
import { type BuwuhCatalogItem, type BuwuhEntry, formatBuwuhItems } from "@wedding/shared";
import { DataTable } from "@/components/data-table/data-table";
import { goodsCell, goodsColumns, otherGoods } from "@/lib/buwuh/goods-table";
import { isSealed } from "./open-envelopes.js";

const Dash = () => (
  <span role="img" aria-label="tidak ada" className="text-muted-foreground">
    –
  </span>
);

/**
 * Semua pemberian: satu baris per pemberi, satu kolom per barang, lalu uangnya. Barang di luar daftar
 * berkumpul di "Lainnya".
 */
export function GiftTable({
  rows,
  entries,
  catalog,
  selectedId,
  onOpen,
  emptyText,
}: {
  rows: BuwuhEntry[];
  /** Semua catatan, supaya kolomnya tidak berubah selama mencari. */
  entries: BuwuhEntry[];
  catalog: BuwuhCatalogItem[];
  selectedId: string | null;
  onOpen: (id: string) => void;
  emptyText: string;
}) {
  const columns: ColumnDef<BuwuhEntry, unknown>[] = [
    {
      id: "nama",
      header: () => <span className="font-semibold text-foreground">Nama</span>,
      cell: ({ row: { original: entry } }) => (
        <div className="grid w-max max-w-28 justify-items-start sm:max-w-72">
          <button
            type="button"
            onClick={() => onOpen(entry.id)}
            className="line-clamp-2 text-start text-base leading-snug font-semibold whitespace-normal"
          >
            {entry.name}
          </button>
          {entry.address && (
            <span className="max-w-full truncate text-sm text-muted-foreground">
              {entry.address}
            </span>
          )}
        </div>
      ),
    },
    ...goodsColumns(entries, catalog).map(
      (column): ColumnDef<BuwuhEntry, unknown> => ({
        id: column.name,
        header: () => (
          <>
            <span className="block font-semibold text-foreground">{column.name}</span>
            {column.unit}
          </>
        ),
        cell: ({ row }) => goodsCell(row.original.items, column) || <Dash />,
        meta: { className: "text-center tabular-nums" },
      }),
    ),
    {
      id: "uang",
      header: () => (
        <>
          <span className="block font-semibold text-foreground">Uang</span>
          Rp
        </>
      ),
      cell: ({ row: { original: entry } }) => {
        if (entry.amount > 0) return entry.amount.toLocaleString("id-ID");
        if (!isSealed(entry)) return <Dash />;
        return (
          <span className="block text-sm leading-tight whitespace-normal text-muted-foreground">
            Belum dibuka
          </span>
        );
      },
      meta: { className: "text-center tabular-nums" },
    },
  ];
  if (entries.some((entry) => otherGoods(entry.items, catalog).length > 0)) {
    columns.push({
      id: "lainnya",
      header: () => <span className="font-semibold text-foreground">Lainnya</span>,
      cell: ({ row }) => {
        const others = otherGoods(row.original.items, catalog);
        return others.length > 0 ? (
          <span className="block min-w-24 text-sm whitespace-normal">
            {formatBuwuhItems(others)}
          </span>
        ) : (
          <Dash />
        );
      },
      meta: { className: "text-center" },
    });
  }

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(entry) => entry.id}
      selectedId={selectedId}
      hideToolbar
      grid
      onRowClick={(entry) => onOpen(entry.id)}
      emptyText={emptyText}
    />
  );
}
