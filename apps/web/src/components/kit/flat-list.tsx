import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Baris-baris di dalam lembar putih (`Panel`). */
export function FlatList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={className}>{children}</ul>;
}

export type FlatRowProps = {
  title: ReactNode;
  note?: ReactNode;
  /** Di kanan baris, mis. tanggal atau nominal. */
  end?: ReactNode;
  /** Keterangan kecil di bawah `end`. */
  endNote?: ReactNode;
  /** Yang di kanan perlu ditindak (terlambat): ditulis merah. */
  late?: boolean;
  to?: string;
  search?: Record<string, string>;
  onClick?: () => void;
  /** Tombol di ujung kanan, di luar area yang membuka baris. */
  action?: ReactNode;
  /** `action` hanya tampil di layar lebar; di HP ada di dalam yang dibuka barisnya. */
  wideAction?: boolean;
  chevron?: boolean;
  className?: string;
};

/** Satu baris daftar: judul dan keterangan di kiri, angka di kanan. Seluruh baris bisa diketuk. */
export function FlatRow({
  title,
  note,
  end,
  endNote,
  late,
  to,
  search,
  onClick,
  action,
  wideAction,
  chevron,
  className,
}: FlatRowProps) {
  const content = (
    <>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="line-clamp-2 text-[0.9375rem] font-semibold md:text-base">{title}</span>
        {note && (
          <span className="truncate text-[0.8125rem] md:text-sm text-muted-foreground">{note}</span>
        )}
      </span>
      {(end || endNote) && (
        <span className="grid shrink-0 gap-0.5 text-end">
          {end && (
            <span
              className={cn(
                "text-[0.9375rem] font-semibold tabular-nums md:text-base",
                late && !endNote && "text-destructive",
              )}
            >
              {end}
            </span>
          )}
          {endNote && (
            <span
              className={cn(
                "text-[0.8125rem] md:text-sm",
                late ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {endNote}
            </span>
          )}
        </span>
      )}
      {chevron && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
    </>
  );
  const open =
    "flex min-w-0 flex-1 items-center gap-3 py-2.5 text-start outline-none after:absolute after:inset-0 hover:after:bg-foreground/[0.03] active:after:bg-foreground/5 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset";
  return (
    <li className={cn("row-line flex min-h-16 items-center gap-3 px-4 md:px-5", className)}>
      {to ? (
        <Link to={to as "/admin"} search={search as never} className={open}>
          {content}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={open}>
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 py-2.5">{content}</div>
      )}
      {action && (
        <div className={cn("relative z-1 shrink-0", wideAction && "max-md:hidden")}>{action}</div>
      )}
    </li>
  );
}
