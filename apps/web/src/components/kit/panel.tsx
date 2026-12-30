import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Bentuk lembar putih; dipakai langsung bila elemennya bukan `Panel` (mis. tabel, formulir). Di HP
 * lembar bersudut besar di atas latar abu. Di laptop seluruh halaman sudah berupa satu lembar putih
 * (`app-layout.tsx`), jadi lembar di dalamnya melebur tanpa latar (lihat `.sheet` di styles.css).
 */
export const SHEET = "sheet";

/**
 * Bagian isi halaman admin. Judulnya memberi nama isi, `count` jumlahnya, `action` di ujung kanan.
 */
export function Panel({
  title,
  count,
  action,
  padded,
  className,
  children,
}: {
  title?: ReactNode;
  count?: ReactNode;
  action?: ReactNode;
  /** Isinya bukan baris daftar (formulir, foto): beri jarak dari tepi. */
  padded?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={cn(SHEET, className)}>
      {title && (
        <div className="flex min-h-12 items-center justify-between gap-3 px-3 py-1">
          <h2 id={id} className="min-w-0 text-lg font-semibold tracking-[-0.01em]">
            {title}
            {count !== undefined && (
              <span className="ms-2 font-normal text-muted-foreground tabular-nums">{count}</span>
            )}
          </h2>
          {action}
        </div>
      )}
      {padded && children ? <div className="grid gap-5 px-3 py-2">{children}</div> : children}
    </section>
  );
}

/** Baris di atas daftar: tab di kiri, pilihan saringan di kanan. */
export function ListBar({ tools, tabs }: { tools?: ReactNode; tabs?: ReactNode }) {
  if (!tools && !tabs) return null;
  return (
    <div className="flex flex-col gap-2.5 empty:hidden @4xl/content:flex-row @4xl/content:items-center @4xl/content:justify-between @4xl/content:gap-4">
      {tabs && <div className="min-w-0">{tabs}</div>}
      {tools}
    </div>
  );
}
