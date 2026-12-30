import { Plus, Search } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/kit/button";
import { SearchInput } from "@/components/kit/search-input";

const TOOLS_ID = "alat-judul";

/**
 * Judul halaman dan aksinya di kanan: satu tombol utama lalu `MoreMenu`. Di layar lebar boleh ada
 * satu tombol lain di depannya. Tombol cari halaman (`HeaderSearch`) menempati `alat-judul`.
 */
export function PageHeader({
  title,
  summary,
  actions,
  back,
}: {
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  /** Tombol bulat di depan judul, mis. kembali ke daftar. */
  back?: ReactNode;
}) {
  return (
    <header className="group/header max-md:**:data-[slot=button]:data-[variant=outline]:bg-card flex flex-wrap items-center justify-between gap-x-2 gap-y-1 ps-3 pe-1 max-md:pe-0">
      <div className="flex min-h-11.5 min-w-0 items-center gap-3 max-md:group-has-[[data-search-open]]/header:hidden">
        {back}
        <h1 className="min-w-0 text-[1.75rem] leading-tight font-semibold tracking-[-0.022em] max-md:text-[1.625rem]">
          {title}
        </h1>
      </div>
      <div className="flex min-w-0 items-center gap-2 max-md:gap-1.5 max-md:**:data-[size=icon]:size-11 max-md:group-has-[[data-search-open]]/header:w-full max-md:group-has-[[data-search-open]]/header:*:not-[#alat-judul]:hidden">
        <div id={TOOLS_ID} className="contents" />
        {actions}
      </div>
      {summary && <p className="w-full text-base text-muted-foreground">{summary}</p>}
    </header>
  );
}

/** Menaruh alat daftar (cari, saring) di baris judul halaman, di depan tombol-tombolnya. */
export function HeaderTools({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(TOOLS_ID)), []);
  return slot ? createPortal(children, slot) : null;
}

/**
 * Tombol cari bulat di baris judul. Ditekan: menjadi kotak cari, di HP selebar layar menggantikan
 * judul. Menutupnya mengosongkan pencarian.
 */
export function HeaderSearch({
  value,
  onChange,
  placeholder,
  focusKey = 0,
  onEnter,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Dinaikkan halaman untuk membuka kotak cari dan menaruh kursor di sana. */
  focusKey?: number;
  onEnter?: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (focusKey > 0) setOpen(true);
  }, [focusKey]);
  const shown = open || value !== "";
  return (
    <HeaderTools>
      {shown ? (
        <div data-search-open className="flex min-w-0 max-md:flex-1 md:w-64">
          <SearchInput
            key={focusKey}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            onEnter={onEnter}
            autoFocus={open}
            onClose={() => {
              onChange("");
              setOpen(false);
            }}
          />
        </div>
      ) : (
        <Button
          variant="outline"
          size="icon"
          aria-label={placeholder}
          onClick={() => setOpen(true)}
        >
          <Search aria-hidden />
        </Button>
      )}
    </HeaderTools>
  );
}

/** Tombol utama di judul halaman: "Tambah"; pembaca layar mendengar "Tambah tamu". */
export function AddButton({
  verb = "Tambah",
  noun,
  ...props
}: Omit<ComponentProps<typeof Button>, "children"> & { verb?: string; noun: string }) {
  return (
    <Button size="lg" className="max-md:px-3.5" {...props}>
      <Plus aria-hidden />
      <span>
        {verb}
        <span className="sr-only"> {noun}</span>
      </span>
    </Button>
  );
}
