import { Link } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/kit/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** `phone`: hanya di HP, untuk tombol yang di layar lebar tampil sendiri di samping menu ini. */
export type MoreItem = { phone?: boolean } & (
  | { heading: string }
  | { separator: true }
  | {
      label: string;
      icon: ReactNode;
      disabled?: boolean;
      onSelect?: () => void;
      /** Halaman admin lain. */
      to?: string;
      /** Unduhan, atau tautan yang dibuka di tab baru (`newTab`). */
      href?: string;
      newTab?: boolean;
    }
);

/**
 * Menu "⋯" di kanan judul halaman. Di HP judul hanya ditemani satu tombol utama; semua tombol
 * lainnya masuk ke sini.
 */
export function MoreMenu({ items }: { items: (MoreItem | false)[] }) {
  const shown = items.filter((item) => item !== false);
  if (shown.length === 0) return null;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Lainnya"
          className={cn(shown.every((item) => item.phone) && "md:hidden")}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {shown.map((item, index) => {
          const className = item.phone ? "md:hidden" : undefined;
          if ("separator" in item)
            // biome-ignore lint/suspicious/noArrayIndexKey: pemisah tidak punya identitas
            return <DropdownMenuSeparator key={`garis-${index}`} className={className} />;
          if ("heading" in item)
            return (
              <DropdownMenuLabel
                key={item.heading}
                className={cn("text-xs font-medium text-muted-foreground", className)}
              >
                {item.heading}
              </DropdownMenuLabel>
            );
          const content = (
            <>
              {item.icon}
              {item.label}
            </>
          );
          return (
            <DropdownMenuItem
              key={item.label}
              asChild={Boolean(item.to ?? item.href)}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={className}
            >
              {item.to ? (
                <Link to={item.to as "/admin"}>{content}</Link>
              ) : item.href ? (
                <a href={item.href} {...(item.newTab && { target: "_blank", rel: "noopener" })}>
                  {content}
                </a>
              ) : (
                content
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
