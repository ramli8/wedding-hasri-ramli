import { Link } from "@tanstack/react-router";
import { LogOut, Search } from "lucide-react";
import { Panel } from "@/components/kit/panel";
import { footerNav, navGroups } from "@/components/layout/sidebar-data";
import { useSignOut } from "@/components/layout/sign-out";
import { PageHeader } from "@/components/page-header";
import { useSearch } from "@/context/search-provider";

const ITEM =
  "flex min-h-11.5 items-center gap-3 rounded-[1rem] px-3 text-start text-base font-medium active:bg-foreground/6 [&_svg]:size-5";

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
        className="flex h-12.5 items-center gap-3 rounded-full bg-card px-5 text-start text-base text-muted-foreground md:bg-muted"
      >
        <Search aria-hidden className="size-5" />
        Cari tamu, vendor, atau halaman
      </button>
      <div className="grid gap-2.5">
        {navGroups.map((group) => (
          <Panel key={group.title}>
            <h2 className="px-3 pt-1.5 pb-0.5 text-sm text-muted-foreground">{group.title}</h2>
            <nav aria-label={group.title} className="grid grid-cols-2">
              {group.items.map((link) => (
                <Link key={link.url} to={link.url as "/admin"} className={ITEM}>
                  <link.icon aria-hidden />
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
                <link.icon aria-hidden />
                {link.title}
              </Link>
            ))}
            <button type="button" onClick={ask} className={ITEM}>
              <LogOut aria-hidden />
              Keluar
            </button>
          </div>
        </Panel>
      </div>
      {dialog}
    </>
  );
}
