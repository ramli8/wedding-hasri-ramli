import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/kit/button";

/**
 * Judul halaman, satu baris ringkasan (`summary`), dan aksi di kanan: satu tombol utama lalu
 * `MoreMenu`. Di layar lebar boleh ada satu tombol lain di depannya.
 */
export function PageHeader({
  title,
  summary,
  actions,
}: {
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h1 className="flex min-h-11 min-w-0 items-center font-serif text-[1.8125rem] leading-tight tracking-[-0.01em] md:text-[2rem]">
        {title}
      </h1>
      {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      {summary && <p className="w-full text-base text-muted-foreground">{summary}</p>}
    </header>
  );
}

/** Tombol utama di judul halaman: "Tambah tamu", di HP cukup "Tambah". */
export function AddButton({
  verb = "Tambah",
  noun,
  ...props
}: Omit<ComponentProps<typeof Button>, "children"> & { verb?: string; noun: string }) {
  return (
    <Button size="lg" {...props}>
      <span>
        {verb}
        <span className="max-md:sr-only"> {noun}</span>
      </span>
    </Button>
  );
}
