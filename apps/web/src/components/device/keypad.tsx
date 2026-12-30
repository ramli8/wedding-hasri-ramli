import { Delete } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { COLUMN } from "./screen";

/** Papan angka besar selebar layar; `extra` mengisi kiri bawah, misalnya "000" untuk uang. */
export function Keypad({
  extra,
  onKey,
  onDelete,
}: {
  extra: string;
  onKey: (key: string) => void;
  onDelete: () => void;
}) {
  return (
    <div className={cn(COLUMN, "grid shrink-0 grid-cols-3")}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", extra, "0"].map((key) => (
        <Key key={key} onClick={() => onKey(key)}>
          {key}
        </Key>
      ))}
      <Key label="Hapus angka" onClick={onDelete}>
        <Delete className="size-8" aria-hidden />
      </Key>
    </div>
  );
}

function Key({
  label,
  onClick,
  children,
}: {
  label?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="press grid h-19 place-items-center rounded-3xl text-[2.125rem] font-semibold tabular-nums active:bg-muted dark:active:bg-secondary compact:h-14 compact:text-3xl"
    >
      {children}
    </button>
  );
}
