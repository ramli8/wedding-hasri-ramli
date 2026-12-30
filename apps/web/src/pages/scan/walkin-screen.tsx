import type { SnapshotGuest } from "@wedding/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronDown } from "lucide-react";
import { type FormEvent, useState } from "react";
import { BigButton, LabeledInput } from "@/components/device/controls";
import { COLUMN, DEVICE_CARD, DeviceScreen, ScreenHead, SOFT } from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { deviceErrorText } from "../../lib/device-error.js";
import { addWalkin, type Outcome } from "../../lib/scan/actions.js";
import { db, type LocalGroup } from "../../lib/scan/db.js";
import { similarGuests } from "../../lib/scan/search.js";
import { GuestRow, useFound } from "./guest-row.js";
import { useEscape } from "./use-escape.js";

export type WalkinDraft = { name: string; groupId: string | null };

/**
 * Tamu yang tidak ada di daftar: dibuat di perangkat dan langsung dicatat masuk 1 orang (jumlahnya
 * bisa diubah di hasilnya). Bila nama mirip sudah ada di daftar, tamu itu ditawarkan lebih dulu.
 */
export function WalkinScreen({
  draft,
  onDraft,
  onPick,
  onDone,
  onClose,
  className,
}: {
  /** Disimpan di halaman supaya tidak hilang bila layarnya tertutup tanpa sengaja. */
  draft: WalkinDraft;
  onDraft: (draft: WalkinDraft) => void;
  onPick: (guest: SnapshotGuest) => void;
  onDone: (outcome: Outcome) => void;
  onClose: () => void;
  className?: string;
}) {
  const groups = useLiveQuery(() => db.groups.toArray(), [], []);
  const [isNew, setIsNew] = useState(false);
  const similar = useFound(similarGuests, isNew ? "" : draft.name);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEscape(onClose);
  const asking = similar.length > 0 && !isNew;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (asking || busy || !draft.name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await addWalkin({ displayName: draft.name, groupId: draft.groupId, pax: 1 }));
    } catch (err) {
      setError(deviceErrorText(err, "Belum tersimpan. Ketuk lagi."));
      setBusy(false);
    }
  }

  return (
    <DeviceScreen surface="ground" className={className}>
      <ScreenHead title="Tambah tamu" onBack={onClose} />
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div
          className={cn(
            COLUMN,
            DEVICE_CARD,
            "mt-4 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4 compact:mt-3 compact:gap-3 compact:p-3",
          )}
        >
          <LabeledInput
            label="Nama"
            autoFocus
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            maxLength={200}
            enterKeyHint="done"
            value={draft.name}
            onChange={(event) => {
              onDraft({ ...draft, name: event.target.value });
              if (!event.target.value.trim()) setIsNew(false);
            }}
          />
          {error && (
            <p role="alert" className="text-base font-semibold text-destructive-ink">
              {error}
            </p>
          )}

          {asking ? (
            <section aria-label="Sudah ada di daftar" className="px-1">
              <h2 className="text-[1.0625rem] font-medium text-muted-foreground">
                Sudah ada di daftar
              </h2>
              <ul>
                {similar.map((row) => (
                  <GuestRow key={row.guest.id} found={row} onPick={() => onPick(row.guest)} />
                ))}
              </ul>
            </section>
          ) : (
            <GroupField
              groups={groups}
              value={draft.groupId}
              onChange={(groupId) => onDraft({ ...draft, groupId })}
            />
          )}
        </div>

        <footer className={cn(COLUMN, "flex shrink-0 pt-3")}>
          {asking ? (
            // `key` berbeda: tanpa itu tombol yang sama berubah menjadi submit di tengah ketukan dan
            // tamunya langsung tercatat.
            <BigButton key="baru" tone="outline" className="flex-1" onClick={() => setIsNew(true)}>
              Bukan, tamu baru
            </BigButton>
          ) : (
            <BigButton
              key="catat"
              type="submit"
              className="flex-1"
              disabled={busy || !draft.name.trim()}
            >
              Catat masuk
            </BigButton>
          )}
        </footer>
      </form>
    </DeviceScreen>
  );
}

/** Kelompok tamu: kotak yang membuka daftarnya di tempat, dan menutup lagi setelah dipilih. */
function GroupField({
  groups,
  value,
  onChange,
}: {
  groups: LocalGroup[];
  value: string | null;
  onChange: (groupId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = groups.find((group) => group.id === value);
  if (groups.length === 0) return null;
  return (
    <div className={cn(SOFT, "rounded-[1.25rem]")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          // Papan ketik menutupi daftarnya.
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          setOpen(!open);
        }}
        className="press flex w-full items-center gap-3 px-5.5 pt-3 pb-2.5 text-start compact:pt-2 compact:pb-1.5"
      >
        <span className="grid min-w-0 flex-1">
          <span className="text-[0.9375rem] font-medium text-muted-foreground">Kelompok</span>
          <span className="h-10 truncate text-2xl leading-10 font-semibold tracking-[-0.01em] compact:h-8 compact:text-xl compact:leading-8">
            {chosen?.name}
          </span>
        </span>
        <ChevronDown
          className={cn("size-6 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open && (
        <ul className="px-2 pb-2">
          {groups.map((group) => {
            const selected = group.id === value;
            return (
              <li key={group.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    onChange(selected ? null : group.id);
                    setOpen(false);
                  }}
                  className="press flex min-h-14 w-full items-center gap-3 rounded-2xl px-3.5 text-start text-lg font-medium active:bg-track"
                >
                  <span className="min-w-0 flex-1 truncate">{group.name}</span>
                  {selected && (
                    <Check className="size-5.5 shrink-0" strokeWidth={2.6} aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
