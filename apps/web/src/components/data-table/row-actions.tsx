import { DotsHorizontalIcon } from "@radix-ui/react-icons";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type RowAction =
  | "separator"
  | {
      label: string;
      icon?: ReactNode;
      onSelect: () => void;
      destructive?: boolean;
      disabled?: boolean;
      /** Mis. `md:hidden` untuk aksi yang di layar lebar sudah tampil sebagai tombol sendiri. */
      className?: string;
    };

/** Menu "…" di ujung baris (DataTableRowActions shadcn-admin). */
export function DataTableRowActions({ actions }: { actions: RowAction[] }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="flex size-9 p-0 data-[state=open]:bg-muted max-md:size-11"
        >
          <DotsHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Buka menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {actions.map((action, index) =>
          action === "separator" ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: pemisah tidak punya identitas
            <DropdownMenuSeparator key={`sep-${index}`} />
          ) : (
            <DropdownMenuItem
              key={action.label}
              variant={action.destructive ? "destructive" : "default"}
              disabled={action.disabled}
              onClick={action.onSelect}
              className={action.className}
            >
              {action.label}
              {action.icon && <span className="ms-auto [&_svg]:size-4">{action.icon}</span>}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
