import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useMutation } from "@tanstack/react-query";
import type { BuwuhEntry } from "@wedding/shared";
import { Check } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { BigButton, SearchField } from "@/components/device/controls";
import { Keypad } from "@/components/device/keypad";
import { COLUMN, DeviceScreen, ScreenHead } from "@/components/device/screen";
import { Alert } from "@/components/kit/alert";
import { cn } from "@/lib/utils";
import { adminApi } from "../../lib/admin-api.js";
import { formatRupiah } from "../../lib/format.js";
import { useRefresh } from "../../lib/queries.js";

/** Amplop diterima di meja (laki-laki) tetapi nominalnya belum diisi. */
export const isSealed = (entry: BuwuhEntry) => entry.envelopeAt !== null && entry.amount === 0;

export function useSaveAmount() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      adminApi.buwuh.setAmount(id, amount),
    // Pesannya menyebut nama dan nominal, ditulis pemanggil.
    meta: { toast: false },
    onSuccess: () => refresh("buwuh"),
  });
}

/** Nominal terbesar yang diterima server: 12 angka. */
const MAX_DIGITS = 12;
const MAX_FOUND = 20;

/**
 * Membuka amplop di HP, satu demi satu: isi nominal dengan papan angka, Simpan, lalu cari nama di
 * amplop berikutnya. Urutan amplop di tangan tidak sama dengan urutan daftar, jadi berikutnya
 * dicari, bukan ditebak.
 */
export function OpenEnvelopes({
  items,
  initial,
  onClose,
}: {
  items: BuwuhEntry[];
  initial: string;
  onClose: () => void;
}) {
  const [id, setId] = useState<string | null>(initial);
  const [saved, setSaved] = useState<{ name: string; amount: number } | null>(null);
  const entry = items.find((item) => item.id === id) ?? null;
  // Amplop perempuan tidak ditandai di meja, jadi yang dicari semua orang yang uangnya masih kosong.
  const unfilled = items.filter((item) => item.amount === 0);

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          className="outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Buka amplop</DialogPrimitive.Title>
          {entry ? (
            <AmountScreen
              key={entry.id}
              entry={entry}
              onBack={onClose}
              onSaved={(amount) => {
                setSaved({ name: entry.name, amount });
                setId(null);
              }}
            />
          ) : (
            <NextScreen saved={saved} unfilled={unfilled} onPick={setId} onBack={onClose} />
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function AmountScreen({
  entry,
  onBack,
  onSaved,
}: {
  entry: BuwuhEntry;
  onBack: () => void;
  onSaved: (amount: number) => void;
}) {
  const [text, setText] = useState(entry.amount ? String(entry.amount) : "");
  // Ketukan pertama mengganti nominal lama, bukan menambah di belakangnya.
  const [touched, setTouched] = useState(entry.amount === 0);
  // Admin lain baru mengisi amplop ini: tampilkan isinya, jangan ditimpa tanpa terlihat.
  useEffect(() => {
    setText(entry.amount ? String(entry.amount) : "");
    setTouched(entry.amount === 0);
  }, [entry.amount]);
  const save = useSaveAmount();
  const amount = Number(text || "0");

  const type = (key: string) => {
    const next = ((touched ? text : "") + key).replace(/^0+/, "");
    setTouched(true);
    if (next.length <= MAX_DIGITS) setText(next);
  };

  return (
    <DeviceScreen className="z-50">
      <ScreenHead title="Isi amplop" onBack={onBack} />
      <div
        className={cn(
          COLUMN,
          "flex min-h-0 flex-1 flex-col items-center justify-center gap-6 py-2 text-center compact:gap-2",
        )}
      >
        <div>
          <h2 className="text-[1.625rem] leading-tight font-semibold tracking-[-0.02em] text-balance wrap-anywhere">
            {entry.name}
          </h2>
          {entry.address && (
            <p className="text-[1.0625rem] text-muted-foreground">{entry.address}</p>
          )}
        </div>
        <p
          aria-live="polite"
          className={cn(
            "flex max-w-full items-baseline gap-2.5 font-bold tracking-[-0.04em] tabular-nums",
            text.length > 9 ? "text-4xl" : text.length > 7 ? "text-5xl" : "text-[4.125rem]",
            "leading-[1.15] compact:text-5xl",
            !text && "text-track",
          )}
        >
          <span
            className={cn(
              "text-[1.625rem] font-semibold tracking-normal",
              text && "text-muted-foreground",
            )}
          >
            Rp
          </span>
          {amount.toLocaleString("id-ID")}
        </p>
        {save.error && <Alert tone="error">{save.error.message}</Alert>}
      </div>
      <Keypad
        extra="000"
        onKey={type}
        onDelete={() => {
          setTouched(true);
          setText((current) => current.slice(0, -1));
        }}
      />
      <footer className={cn(COLUMN, "flex shrink-0 pt-3")}>
        <BigButton
          className="flex-1"
          disabled={amount === entry.amount || save.isPending}
          onClick={() =>
            save.mutate({ id: entry.id, amount }, { onSuccess: () => onSaved(amount) })
          }
        >
          {save.isPending ? "Menyimpan…" : "Simpan"}
        </BigButton>
      </footer>
    </DeviceScreen>
  );
}

function NextScreen({
  saved,
  unfilled,
  onPick,
  onBack,
}: {
  saved: { name: string; amount: number } | null;
  unfilled: BuwuhEntry[];
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const found = needle
    ? unfilled.filter((entry) =>
        `${entry.name} ${entry.address ?? ""}`.toLowerCase().includes(needle),
      )
    : [];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (found.length === 1 && found[0]) onPick(found[0].id);
  }

  return (
    <DeviceScreen className="z-50">
      <ScreenHead title="Buka amplop" onBack={onBack} />
      <div className={cn(COLUMN, "min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pt-7")}>
        {saved && (
          <p
            role="status"
            className="flex items-center gap-2 pb-6 text-lg font-semibold text-ok dark:text-ok-line"
          >
            <Check className="size-5.5 shrink-0" strokeWidth={2.8} aria-hidden />
            {saved.amount > 0
              ? `${saved.name}, ${formatRupiah(saved.amount)}`
              : `Isi amplop ${saved.name} dikosongkan`}
          </p>
        )}
        {unfilled.length === 0 ? (
          <p className="text-3xl leading-tight font-semibold tracking-[-0.02em]">
            Semua amplop sudah dibuka
          </p>
        ) : (
          <>
            <form onSubmit={onSubmit}>
              <SearchField
                autoFocus
                aria-label="Cari nama"
                placeholder="Nama"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </form>
            {found.length > 0 ? (
              <ul className="pt-3">
                {found.slice(0, MAX_FOUND).map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onPick(entry.id)}
                      className="press grid min-h-18 w-full content-center text-start"
                    >
                      <span className="text-xl font-semibold">{entry.name}</span>
                      <span className="text-[1.0625rem] text-muted-foreground">
                        {entry.address}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              needle && <p className="pt-2 text-lg text-muted-foreground">Tidak ada yang cocok</p>
            )}
          </>
        )}
      </div>
      {unfilled.length === 0 && (
        <footer className={cn(COLUMN, "flex shrink-0")}>
          <BigButton className="flex-1" onClick={onBack}>
            Selesai
          </BigButton>
        </footer>
      )}
    </DeviceScreen>
  );
}
