import type { Row, Table } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Isi baris dua tingkat di HP: nama, lalu keterangan singkat. Dipakai di sel berperan `title`
 * dengan kolom lain `hidden`. Seluruh baris bisa diketuk untuk membuka rinciannya; selama mode
 * memilih menyala, ketukan mencentang barisnya.
 */
export function CompactRow<TData>({
  row,
  table,
  title,
  lead,
  details,
  end,
  done,
  onOpen,
}: {
  row: Row<TData>;
  table: Table<TData>;
  title: string;
  /** Keterangan pertama; dipotong bila tidak muat supaya `details` selalu terbaca. */
  lead: string;
  details: (string | false | null | undefined)[];
  /** Di ujung kanan baris, mis. status. */
  end?: ReactNode;
  /** Sudah selesai: judulnya dicoret. */
  done?: boolean;
  onOpen?: () => void;
}) {
  const selecting = table.options.meta?.selecting ?? false;
  const onClick = selecting ? () => row.toggleSelected() : onOpen;
  const rest = details.filter(Boolean).join(" · ");
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "line-clamp-2 text-base font-semibold",
            done && "text-muted-foreground line-through",
          )}
        >
          {title}
        </span>
        <span className="flex text-[0.9375rem] font-normal text-muted-foreground">
          <span className="truncate">{lead}</span>
          {rest && <span className="shrink-0 whitespace-pre"> · {rest}</span>}
        </span>
      </span>
      {end && <span className="shrink-0 text-end text-[0.9375rem]">{end}</span>}
    </>
  );
  const className = "flex min-h-11 w-full min-w-0 items-center gap-3 text-start";
  if (!onClick) return <div className={className}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      // Lapisan setinggi baris: mengetuk di mana pun di baris sama dengan mengetuk namanya.
      className={cn(
        className,
        "after:absolute after:inset-0 after:rounded-[1.125rem] active:after:bg-foreground/6",
      )}
    >
      {content}
    </button>
  );
}

/** Sel nama di layar lebar: judul tebal, keterangan kecil di bawahnya. `onOpen` membuka rinciannya. */
export function TitleCell({
  title,
  note,
  done,
  onOpen,
}: {
  title: ReactNode;
  note?: ReactNode;
  /** Sudah selesai: judulnya dicoret. */
  done?: boolean;
  onOpen?: () => void;
}) {
  const className = cn(
    // `w-max`: kolomnya selalu selebar nama terpanjang, jadi tidak menimpa kolom di sebelahnya.
    "w-max max-w-80 truncate text-base font-semibold",
    done && "font-normal text-muted-foreground line-through",
  );
  return (
    <div className="grid min-w-0 justify-items-start">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={cn(className, "text-start after:absolute after:inset-0")}
        >
          {title}
        </button>
      ) : (
        <span className={className}>{title}</span>
      )}
      {note && (
        <span className="w-max max-w-80 truncate text-[0.9375rem] text-muted-foreground">
          {note}
        </span>
      )}
    </div>
  );
}
