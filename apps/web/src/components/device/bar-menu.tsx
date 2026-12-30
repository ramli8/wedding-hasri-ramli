import { Ellipsis, type LucideIcon, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/context/theme-provider";
import { RoundButton } from "./screen";

/** Tombol ⋯ alat hari-H: hal yang jarang dipakai, supaya layarnya tetap lega. */
export function BarMenu({
  title,
  className,
  children,
}: {
  /** Nama perangkat ini. */
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <RoundButton icon={Ellipsis} label="Menu" className={className} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-3xl p-2">
        {title && (
          <DropdownMenuLabel className="px-3 py-2 text-base font-medium text-muted-foreground">
            {title}
          </DropdownMenuLabel>
        )}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function BarMenuItem({
  icon: Icon,
  danger,
  onSelect,
  children,
}: {
  icon: LucideIcon;
  danger?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenuItem
      variant={danger ? "destructive" : "default"}
      onSelect={onSelect}
      className="h-13 gap-3.5 rounded-full px-3.5 text-base font-medium"
    >
      <Icon className="size-5" />
      {children}
    </DropdownMenuItem>
  );
}

export function ThemeMenuItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <BarMenuItem icon={dark ? Sun : Moon} onSelect={() => setTheme(dark ? "light" : "dark")}>
      {dark ? "Tampilan terang" : "Tampilan gelap"}
    </BarMenuItem>
  );
}
