import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Panel } from "@/components/kit/panel";
import { footerNav, navGroups } from "@/components/layout/sidebar-data";
import { useSignOut } from "@/components/layout/sign-out";
import { PageHeader } from "@/components/page-header";
import { useSearch } from "@/context/search-provider";

const ITEM = "flex min-h-13 items-center px-4 text-start text-base active:bg-foreground/5";

/** Pencarian dan semua halaman yang tidak ada di bilah bawah HP. */
export function MenuPage() {
  const { ask, dialog } = useSignOut();
  const { setOpen } = useSearch();
  return (
    <>
      <PageHeader title="Menu" />
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-12 items-center gap-3 rounded-lg border border-input bg-card px-4 text-start text-muted-foreground max-md:-mx-1"
      >
        <Search aria-hidden className="size-5" />
        Cari tamu, vendor, atau halaman
      </button>
      <div className="grid gap-4">
        {navGroups.map((group) => (
          <Panel key={group.title} title={group.title}>
            <nav aria-label={group.title} className="grid grid-cols-2">
              {group.items.map((link) => (
                <Link key={link.url} to={link.url as "/admin"} className={ITEM}>
                  {link.title}
                </Link>
              ))}
            </nav>
          </Panel>
        ))}
        <Panel>
          <div className="grid grid-cols-2">
            {footerNav.map((link) => (
              <Link key={link.url} to={link.url as "/admin"} className={ITEM}>
                {link.title}
              </Link>
            ))}
            <button type="button" onClick={ask} className={ITEM}>
              Keluar
            </button>
          </div>
        </Panel>
      </div>
      {dialog}
    </>
  );
}
