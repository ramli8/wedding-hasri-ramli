import type { SnapshotGuest } from "@wedding/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { Search, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { BIG_INPUT, BigButton } from "@/components/device/controls";
import { checkedInAt, type RecentCheckin } from "../../lib/scan/actions.js";
import { db } from "../../lib/scan/db.js";
import { formatClock } from "../../lib/scan/format.js";
import { searchGuests } from "../../lib/scan/search.js";

type Found = { guest: SnapshotGuest; checkedInAt: string | null };

/** Mencari tamu yang lupa membawa QR: nama atau kode, satu ketukan di barisnya langsung mencatat. */
export function SearchPanel({
  disabled,
  focusKey,
  recent,
  children,
  onPick,
  onCode,
  onTyping,
  onWalkin,
}: {
  disabled: boolean;
  /** Setiap kali nilainya berubah, kolom cari siap menerima ketikan lagi (khusus laptop). */
  focusKey: string;
  recent: RecentCheckin[];
  /** Tampil di antara kolom cari dan daftar "Baru masuk". */
  children?: ReactNode;
  onPick: (guest: SnapshotGuest) => void;
  onCode: (code: string) => void;
  onTyping: () => void;
  onWalkin: () => void;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const groups = useLiveQuery(() => db.groups.toArray(), [], []);
  const inputRef = useRef<HTMLInputElement>(null);

  // Laptop dengan papan ketik atau scanner USB: ketikan berikutnya selalu masuk ke kolom cari.
  // Di HP tab Cari yang memfokuskannya, supaya papan ketik tidak menutupi kamera.
  // biome-ignore lint/correctness/useExhaustiveDependencies: focusKey hanya pemicu
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) inputRef.current?.focus();
  }, [focusKey]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const guests = await searchGuests(query);
      const withTime = await Promise.all(
        guests.map(async (guest) => ({ guest, checkedInAt: await checkedInAt(guest.id) })),
      );
      if (!cancelled) setFound(withTime);
    })();
    return () => {
      cancelled = true;
    };
  }, [query]);

  const pick = (guest: SnapshotGuest) => {
    setQuery("");
    onPick(guest);
  };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (found.length === 1 && found[0]) pick(found[0].guest);
    else if (query.trim()) {
      setQuery("");
      onCode(query);
    }
  }

  const groupName = (id: string | null) => groups.find((group) => group.id === id)?.name;
  const searching = query.trim().length >= 2;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 md:p-5">
      <form onSubmit={onSubmit} className="relative shrink-0">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
          aria-hidden
        />
        <input
          id="cari-tamu"
          ref={inputRef}
          type="search"
          aria-label="Cari nama atau kode"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Nama tamu atau kode"
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            onTyping();
          }}
          className={`${BIG_INPUT} ps-12 pe-12 font-medium [&::-webkit-search-cancel-button]:hidden`}
        />
        {query && (
          <button
            type="button"
            aria-label="Kosongkan pencarian"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute top-1/2 end-1.5 grid size-11 -translate-y-1/2 place-items-center rounded-xl"
          >
            <X className="size-5" aria-hidden />
          </button>
        )}
      </form>

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain md:flex-1">
        {found.length > 0 ? (
          <ul className="divide-y overflow-hidden rounded-2xl bg-card">
            {found.map(({ guest, checkedInAt: at }) => (
              <li key={guest.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(guest)}
                  className="flex min-h-18 w-full items-center gap-3 px-4 py-2 text-start hover:bg-accent/50 active:bg-accent"
                >
                  <GuestText
                    name={guest.displayName}
                    detail={[
                      guest.isRombongan && "Rombongan",
                      groupName(guest.groupId),
                      guest.code ?? "tamu baru",
                    ]}
                  />
                  {at ? (
                    <span className="shrink-0 font-semibold text-warning-ink">
                      Masuk {formatClock(at)}
                    </span>
                  ) : (
                    <span className="grid h-11 shrink-0 place-items-center rounded-xl bg-primary px-4 text-base font-semibold text-primary-foreground">
                      Catat
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : searching ? (
          <p className="rounded-2xl bg-card px-4 py-6 text-center text-base text-muted-foreground">
            Tidak ada yang cocok.
          </p>
        ) : (
          <>
            {children}
            {recent.length > 0 && (
              <section aria-label="Baru masuk">
                <h2 className="mb-2 text-lg font-semibold">Baru masuk</h2>
                <ul className="divide-y overflow-hidden rounded-2xl bg-card">
                  {recent.map((item) => (
                    <li key={item.checkinId} className="flex min-h-16 items-center gap-3 px-4 py-2">
                      <GuestText
                        name={item.guest.displayName}
                        detail={[item.group?.name, `${item.pax} orang`]}
                      />
                      <span className="shrink-0 text-base text-muted-foreground tabular-nums">
                        {formatClock(item.scannedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      <BigButton tone="outline" onClick={onWalkin} disabled={disabled}>
        Tamu baru
      </BigButton>
    </div>
  );
}

function GuestText({
  name,
  detail,
}: {
  name: string;
  detail: (string | false | null | undefined)[];
}) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-lg leading-snug font-semibold">{name}</span>
      <span className="block truncate text-[15px] text-muted-foreground">
        {detail.filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}
