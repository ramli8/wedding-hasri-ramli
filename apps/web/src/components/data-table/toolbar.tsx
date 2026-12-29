import type { Table } from "@tanstack/react-table";
import { SearchInput } from "@/components/kit/search-input";
import { Select } from "@/components/kit/select";
import { SelectDone } from "./select-done";

export type TableFilter = {
  columnId: string;
  /** Yang disaring, mis. "Kategori"; pilihan pertamanya menjadi "Semua kategori". */
  title: string;
  options: { label: string; value: string }[];
};

/**
 * Bilah alat tabel: kotak cari dan pilihan saringan. Tiap saringan selalu menulis nilai yang sedang
 * berlaku ("Semua kategori", "Mahar"), jadi tidak perlu tanda lain bahwa daftarnya sedang disaring.
 */
export function DataTableToolbar<TData>({
  table,
  searchPlaceholder = "Cari",
  searchKey,
  filters = [],
}: {
  table: Table<TData>;
  searchPlaceholder?: string;
  searchKey?: string;
  filters?: TableFilter[];
}) {
  const search = searchKey
    ? (table.getColumn(searchKey)?.getFilterValue() as string | undefined)
    : (table.getState().globalFilter as string | undefined);
  return (
    <div className="flex items-center gap-2">
      <SearchInput
        placeholder={searchPlaceholder}
        value={search ?? ""}
        onChange={(value) =>
          searchKey
            ? table.getColumn(searchKey)?.setFilterValue(value)
            : table.setGlobalFilter(value)
        }
        className="@4xl/content:w-75 @4xl/content:flex-none"
      />
      {filters.map((filter) => {
        const column = table.getColumn(filter.columnId);
        const selected = column?.getFilterValue() as string[] | undefined;
        return (
          <Select
            key={filter.columnId}
            aria-label={filter.title}
            value={selected?.[0] ?? ""}
            onChange={(event) =>
              column?.setFilterValue(event.target.value ? [event.target.value] : undefined)
            }
            className="h-11 w-auto shrink-0 bg-card max-md:max-w-[45%]"
          >
            <option value="">Semua {filter.title.toLowerCase()}</option>
            {filter.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        );
      })}
      <SelectDone table={table} />
    </div>
  );
}
