import type { SnapshotGuest } from "@wedding/shared";
import { UserPlus, X } from "lucide-react";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { SearchField } from "@/components/device/controls";
import { COLUMN, DEVICE_CARD, DeviceScreen, RoundButton } from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { isTyped, searchGuests } from "../../lib/scan/search.js";
import { GuestRow, useFound } from "./guest-row.js";
import { useEscape } from "./use-escape.js";

/** Tamu yang lupa membawa QR: nama atau kode, satu ketukan di barisnya langsung mencatat. */
export function SearchScreen({
  initial,
  onPick,
  onCode,
  onWalkin,
  onClose,
  className,
  children,
}: {
  /** Ketikan yang membuka layar ini (laptop atau scanner USB). */
  initial: string;
  onPick: (guest: SnapshotGuest) => void;
  onCode: (code: string) => void;
  onWalkin: (name: string) => void;
  onClose: () => void;
  className?: string;
  /** Tampil selama belum ada yang diketik. */
  children?: ReactNode;
}) {
  const [query, setQuery] = useState(initial);
  const found = useFound(searchGuests, query);
  const input = useRef<HTMLInputElement>(null);
  useEscape(onClose);
  const text = query.trim();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    // Hasil yang hanya mirip ("Rudi" menemukan "Budi") harus diketuk sendiri.
    if (found.length === 1 && found[0] && isTyped(found[0].guest, text)) onPick(found[0].guest);
    else if (found.length === 0 && text) onCode(text);
    else input.current?.blur();
  }

  return (
    <DeviceScreen surface="ground" className={className}>
      <form onSubmit={onSubmit} className={cn(COLUMN, "flex shrink-0 items-center gap-2")}>
        <SearchField
          id="cari-tamu"
          ref={input}
          autoFocus
          aria-label="Cari nama atau kode"
          placeholder="Nama"
          autoCapitalize="none"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <RoundButton icon={X} label="Tutup" onClick={onClose} className="size-16 compact:size-14" />
      </form>
      <div
        className={cn(
          COLUMN,
          DEVICE_CARD,
          "mt-3 min-h-0 overflow-y-auto overscroll-contain px-5 py-2 empty:hidden",
        )}
      >
        {found.length > 0 ? (
          <ul>
            {found.map((row) => (
              <GuestRow key={row.guest.id} found={row} onPick={() => onPick(row.guest)} />
            ))}
          </ul>
        ) : text.length >= 2 ? (
          <>
            <p className="pt-4 text-lg text-muted-foreground">Tidak ada yang cocok</p>
            <button
              type="button"
              onClick={() => onWalkin(text)}
              className="press flex h-16 items-center gap-2.5 text-[1.1875rem] font-semibold"
            >
              <UserPlus className="size-[1.375rem]" aria-hidden />
              Tambah tamu
            </button>
          </>
        ) : (
          children
        )}
      </div>
    </DeviceScreen>
  );
}
