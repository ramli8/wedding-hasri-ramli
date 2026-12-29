import { ArrowDown, ArrowUp, SquarePen, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { DataTableRowActions, type RowAction } from "@/components/data-table/row-actions";
import { cn } from "@/lib/utils";

/** Urutan id setelah butir ke-`index` digeser; null bila sudah di ujung. */
export function movedIds(items: { id: string }[], index: number, delta: -1 | 1): string[] | null {
  const ids = items.map((item) => item.id);
  const a = ids[index];
  const b = ids[index + delta];
  if (a === undefined || b === undefined) return null;
  ids[index] = b;
  ids[index + delta] = a;
  return ids;
}

type ItemListProps<T extends { id: string }> = {
  items: T[];
  title: (item: T) => ReactNode;
  note?: (item: T) => ReactNode;
  image?: (item: T) => ReactNode;
  /** Di bawah baris, di luar area yang membuka formulirnya. */
  extra?: (item: T) => ReactNode;
  onEdit: (item: T) => void;
  onDelete: (item: T) => void;
  onReorder: (ids: string[]) => void;
  busy?: boolean;
};

/**
 * Daftar butir yang urutannya diatur admin (cerita, rekening, kado, pertanyaan). Mengetuk baris
 * membuka formulirnya; memindahkan dan menghapus ada di menu ⋯.
 */
export function ItemList<T extends { id: string }>({
  items,
  title,
  note,
  image,
  extra,
  onEdit,
  onDelete,
  onReorder,
  busy,
}: ItemListProps<T>) {
  const move = (index: number, delta: -1 | 1) => {
    const ids = movedIds(items, index, delta);
    if (ids) onReorder(ids);
  };
  return (
    <ol>
      {items.map((item, index) => {
        const text = note?.(item);
        const actions: RowAction[] = [
          { label: "Ubah", icon: <SquarePen />, onSelect: () => onEdit(item) },
          {
            label: "Naikkan",
            icon: <ArrowUp />,
            disabled: index === 0 || busy,
            onSelect: () => move(index, -1),
          },
          {
            label: "Turunkan",
            icon: <ArrowDown />,
            disabled: index === items.length - 1 || busy,
            onSelect: () => move(index, 1),
          },
          "separator",
          { label: "Hapus", icon: <Trash2 />, destructive: true, onSelect: () => onDelete(item) },
        ];
        return (
          <li key={item.id} className="row-line px-4 md:px-5">
            <div className="relative flex min-h-16 items-center gap-3">
              <button
                type="button"
                onClick={() => onEdit(item)}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-3 py-2.5 text-start outline-none",
                  "after:absolute after:inset-y-0 after:-inset-x-4 hover:after:bg-foreground/[0.03] active:after:bg-foreground/5 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                )}
              >
                {image?.(item)}
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="line-clamp-2 text-[0.9375rem] font-semibold">{title(item)}</span>
                  {text && (
                    <span className="line-clamp-1 text-[0.8125rem] text-muted-foreground">
                      {text}
                    </span>
                  )}
                </span>
              </button>
              <div className="relative z-1 -me-2 shrink-0">
                <DataTableRowActions actions={actions} />
              </div>
            </div>
            {extra?.(item)}
          </li>
        );
      })}
    </ol>
  );
}
