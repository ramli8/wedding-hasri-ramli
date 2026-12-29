import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type RowSelectionState,
  type SortingState,
  type TableOptions,
  type Table as TanstackTable,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import { FRESH_MAX } from "@wedding/shared";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ListBar, SHEET } from "@/components/kit/panel";
import { TabBar } from "@/components/kit/tab-bar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { DataTablePagination, PAGE_SIZES } from "./pagination";
import { DataTableToolbar, type TableFilter } from "./toolbar";

/** Tab di atas tabel. `match` memilih barisnya; `content` menggantikan tabel dengan isi lain. */
export type TableTab<TData> = { value: string; label: string } & (
  | { match: (row: TData) => boolean; content?: undefined; count?: undefined }
  | { content: ReactNode; count?: number; match?: undefined }
);

type DataTableProps<TData> = {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  searchPlaceholder?: string;
  /** Kolom yang disaring oleh kotak cari; tanpa ini kotak cari menyaring semua kolom. */
  searchKey?: string;
  filters?: TableFilter[];
  /**
   * Tab dengan jumlah isinya. Tab "Semua" ditambahkan sendiri kecuali `all` diberi label lain atau
   * null. `value` dan `onChange` diisi bila tabnya ikut alamat halaman; tanpa itu dipegang tabel.
   */
  tabs?: {
    label: string;
    items: (TableTab<TData> | false)[];
    all?: string | null;
    value?: string;
    onChange?: (value: string) => void;
  };
  getRowId?: (row: TData) => string;
  emptyText?: string;
  /** Tampil di bawah bilah alat saat ada baris terpilih (mis. DataTableBulkActions). */
  bulkActions?: (table: TanstackTable<TData>) => ReactNode;
  /** Opsi tambahan useReactTable, mis. mode server: manualPagination, pageCount, state, onXChange. */
  options?: Partial<TableOptions<TData>>;
  /** Ganti bilah alat bawaan (mis. filter yang berjalan di server). */
  renderToolbar?: (table: TanstackTable<TData>) => ReactNode;
  /** Sembunyikan bilah alat (kotak cari dan filter). */
  hideToolbar?: boolean;
  /** Kotak centang di HP tampil; dinyalakan dari menu ⋯ halaman (lihat `SelectDone`). */
  selecting?: boolean;
  onSelectingChange?: (selecting: boolean) => void;
  /**
   * Id baris yang baru ditambahkan, terbaru dulu (lihat `useFresh`): tampil paling atas dengan latar
   * berwarna, supaya hasil Simpan langsung kelihatan di mana pun urutan aslinya.
   */
  fresh?: string[];
  className?: string;
};

/** Mencatat baris yang ditambahkan selama halaman ini terbuka, untuk `DataTable fresh`. */
export function useFresh() {
  const [fresh, setFresh] = useState<string[]>([]);
  const addFresh = useCallback(
    (id: string) => setFresh((ids) => [id, ...ids.filter((x) => x !== id)].slice(0, FRESH_MAX)),
    [],
  );
  const clearFresh = useCallback(() => setFresh((ids) => (ids.length > 0 ? [] : ids)), []);
  return { fresh, addFresh, clearFresh };
}

function freshFirst<TData>(data: TData[], fresh: string[], idOf: (row: TData) => string) {
  if (fresh.length === 0) return data;
  const rank = new Map(fresh.map((id, index) => [id, index]));
  const rankOf = (row: TData) => rank.get(idOf(row)) ?? fresh.length;
  return [...data].sort((a, b) => rankOf(a) - rankOf(b));
}

const NONE: string[] = [];
const ALL = "semua";

/** Baris per halaman bawaan; paginasi baru muncul bila isinya lebih dari ini. */
export const PAGE_SIZE = 25;

/**
 * Tabel data: tab dengan jumlahnya dan bilah alat (cari, saringan) di satu baris, tabel di dalam
 * lembar putih, paginasi, dan aksi massal untuk baris terpilih.
 */
export function DataTable<TData>({
  columns,
  data,
  searchPlaceholder,
  searchKey,
  filters,
  tabs,
  getRowId,
  emptyText = "Tidak ada hasil.",
  bulkActions,
  options,
  renderToolbar,
  hideToolbar,
  selecting,
  onSelectingChange,
  fresh = NONE,
  className,
}: DataTableProps<TData>) {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, onColumnFiltersChange] = useState<ColumnFiltersState>([]);
  const [globalFilter, onGlobalFilterChange] = useState<string>("");
  const [pagination, onPaginationChange] = useState({ pageIndex: 0, pageSize: PAGE_SIZE });

  const { state: extraState, ...restOptions } = options ?? {};
  const tableRef = useRef<HTMLTableElement>(null);

  // Mode kartu di HP: setiap sel diberi label dari judul kolomnya (data-label) dan perannya
  // (data-card), sehingga CSS `table-cards` bisa menampilkan baris sebagai kartu tanpa pemanggil
  // harus menulis apa pun. Dijalankan setiap render karena baris dan kolom bisa berubah.
  useLayoutEffect(() => {
    const el = tableRef.current;
    if (!el) return;
    const titles = [...el.querySelectorAll("thead th")].map((th) => th.textContent?.trim() ?? "");
    for (const tr of el.querySelectorAll<HTMLTableRowElement>("tbody tr")) {
      const cells = [...tr.cells];
      let titled = cells.some((td) => "cardFixed" in td.dataset && td.dataset.card === "title");
      cells.forEach((td, i) => {
        const label = cells.length === 1 ? "" : (titles[i] ?? "");
        td.dataset.label = label;
        // Sel kosong ("—") hanya menambah baris di kartu.
        td.toggleAttribute("data-blank", /^[—–-]$/.test(td.textContent?.trim() ?? ""));
        if ("cardFixed" in td.dataset) return;
        let role: string;
        if (cells.length === 1) role = "empty";
        else if (!label && td.querySelector('[role="checkbox"], input[type="checkbox"]'))
          role = "select";
        else if (!label && i === cells.length - 1) role = "actions";
        else if (label && !titled) {
          role = "title";
          titled = true;
        } else role = "field";
        td.dataset.card = role;
      });
    }
  });

  const [ownTab, setOwnTab] = useState(ALL);
  const tabItems = tabs?.items.filter((item) => item !== false) ?? [];
  const chosenTab = tabs?.value ?? ownTab;
  const tab = tabItems.find((item) => item.value === chosenTab);
  const chooseTab = tabs?.onChange ?? setOwnTab;
  // Fungsi `match` dibuat ulang tiap render halaman, jadi barisnya disaring tiap render juga.
  const shownRows = tab?.match ? data.filter(tab.match) : data;
  const rowsKey = tab?.match ? shownRows.map((row, i) => getRowId?.(row) ?? i).join() : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `rowsKey` mewakili isi `shownRows`
  const rows = useMemo(
    () => (getRowId ? freshFirst(shownRows, fresh, getRowId) : shownRows),
    [data, rowsKey, fresh, getRowId],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable<TData>({
    data: rows,
    columns,
    getRowId,
    state: {
      sorting,
      pagination,
      rowSelection,
      columnFilters,
      globalFilter,
      columnVisibility,
      ...extraState,
    },
    enableRowSelection: true,
    onPaginationChange,
    onColumnFiltersChange,
    onGlobalFilterChange,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getPaginationRowModel: getPaginationRowModel(),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    ...restOptions,
    meta: { selecting, setSelecting: onSelectingChange },
  });

  const { pageSize } = table.getState().pagination;

  // Pindah tab mulai lagi dari halaman pertama, tanpa membawa pilihan dari tab sebelumnya.
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saat tabnya berganti
  useEffect(() => {
    onPaginationChange((p) => ({ ...p, pageIndex: 0 }));
    setRowSelection({});
  }, [chosenTab]);

  // Baris baru: kembali ke halaman pertama. Setelah datanya tiba, lepas saringan yang menyembunyikannya.
  const newest = fresh[0];
  const top = rows[0];
  const arrived = !!newest && !!top && getRowId?.(top) === newest;
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saat ada baris baru
  useEffect(() => {
    if (!newest) return;
    setSorting([]);
    table.setPageIndex(0);
    if (tab) chooseTab(ALL);
  }, [newest]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya saat baris barunya tiba
  useEffect(() => {
    if (!arrived || table.getFilteredRowModel().rows.some((row) => row.id === newest)) return;
    onColumnFiltersChange([]);
    onGlobalFilterChange("");
  }, [arrived, newest]);

  return (
    <div
      className={cn('flex flex-1 flex-col gap-4 max-sm:has-[div[role="toolbar"]]:mb-16', className)}
    >
      {!hideToolbar && renderToolbar?.(table)}
      <ListBar
        tools={
          !hideToolbar &&
          !renderToolbar &&
          !tab?.content && (
            <DataTableToolbar
              table={table}
              searchPlaceholder={searchPlaceholder}
              searchKey={searchKey}
              filters={filters}
            />
          )
        }
        tabs={
          tabs && (
            <TabBar
              label={tabs.label}
              value={tab?.value ?? ALL}
              onChange={chooseTab}
              items={[
                tabs.all !== null && {
                  value: ALL,
                  label: tabs.all ?? "Semua",
                  count: tabs.all === undefined ? data.length : undefined,
                },
                ...tabItems.map(({ value, label, match, count }) => ({
                  value,
                  label,
                  count: match ? data.filter(match).length : count,
                })),
              ]}
            />
          )
        }
      />
      {tab?.content}
      <div className={cn(SHEET, tab?.content && "hidden")}>
        <Table ref={tableRef} className="table-cards" data-selecting={selecting ? "" : undefined}>
          <TableHeader className="[&_tr]:border-0">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="group/row border-0 hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn(
                      "bg-card font-normal text-muted-foreground",
                      header.column.columnDef.meta?.className,
                      header.column.columnDef.meta?.thClassName,
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  data-fresh={fresh.includes(row.id) ? "" : undefined}
                  className="group/row border-0 hover:bg-transparent data-fresh:bg-accent"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      data-card={cell.column.columnDef.meta?.card}
                      data-card-fixed={cell.column.columnDef.meta?.card ? "" : undefined}
                      className={cn(
                        "bg-card py-2.5 group-hover/row:bg-muted/60 group-data-[state=selected]/row:bg-accent",
                        "group-data-fresh/row:bg-accent",
                        cell.column.columnDef.meta?.className,
                        cell.column.columnDef.meta?.tdClassName,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {!tab?.content &&
        (table.getPageCount() > 1 || (PAGE_SIZES.includes(pageSize) && pageSize !== PAGE_SIZE)) && (
          <DataTablePagination table={table} />
        )}
      {bulkActions?.(table)}
    </div>
  );
}
