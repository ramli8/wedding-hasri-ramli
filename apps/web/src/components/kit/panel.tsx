import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

/** Bentuk lembar putih; dipakai langsung bila elemennya bukan `Panel` (mis. tabel, formulir). */
export const SHEET = "sheet overflow-clip rounded-[0.875rem] border bg-card max-md:-mx-1";

/**
 * Lembar putih di atas latar krem: satu-satunya wadah isi halaman admin, seperti kartu putih di
 * undangan (docs/design.md). Judulnya memberi nama isi, `count` jumlahnya, `action` di ujung kanan.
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
        <div className="row-line flex min-h-12.5 items-center justify-between gap-3 px-4 py-1.5 md:px-5">
          <h2 id={id} className="min-w-0 text-base font-bold">
            {title}
            {count !== undefined && (
              <span className="ms-2 font-normal text-muted-foreground tabular-nums">{count}</span>
            )}
          </h2>
          {action}
        </div>
      )}
      {padded && children ? <div className="grid gap-4 p-4 md:px-5">{children}</div> : children}
    </section>
  );
}

/**
 * Baris di atas daftar. Di laptop tab di kiri dan kotak cari di kanan; di HP kotak cari di atas,
 * tab di bawahnya.
 */
export function ListBar({ tools, tabs }: { tools?: ReactNode; tabs?: ReactNode }) {
  if (!tools && !tabs) return null;
  return (
    <div className="flex flex-col gap-2 @4xl/content:flex-row-reverse @4xl/content:items-center @4xl/content:justify-between @4xl/content:gap-6">
      {tools}
      {tabs && <div className="min-w-0 @4xl/content:flex-1">{tabs}</div>}
    </div>
  );
}
