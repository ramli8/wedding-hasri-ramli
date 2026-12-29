import { Loader2 } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/device/bottom-sheet";
import { BIG_INPUT, BigButton, ChoiceChip } from "@/components/device/controls";

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Langkah terakhir: siapa yang memberi, dibuat secepat mungkin. Nama diketik langsung (boleh lewat
 * mikrofon keyboard); alamat dipilih dari tombol (daftar alamat yang diatur admin), dan hanya alamat
 * di luar daftar yang diketik lewat "Lainnya". Lembar naik di atas keyboard dan tombol Simpan
 * menempel di dasarnya; Enter di Nama menutup keyboard supaya tombol alamat terlihat.
 */
export function NameSheet({
  open,
  onClose,
  summary,
  known,
  name,
  address,
  onNameChange,
  onAddressChange,
  addresses,
  editing,
  busy,
  onSave,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  summary: string;
  /** Catatan lain di HP ini dengan nama yang sama. */
  known: string | null;
  name: string;
  address: string;
  onNameChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  addresses: string[];
  editing: boolean;
  busy: boolean;
  onSave: () => void;
  onDelete?: () => void;
}) {
  const [showError, setShowError] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const inList = addresses.some((a) => sameText(a, address));
  // "Lainnya" terbuka bila dipilih, bila alamat yang ada di luar daftar, atau bila daftar kosong.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (open) setTyping(false);
  }, [open]);
  const showInput = typing || addresses.length === 0 || (!!address.trim() && !inList);
  const missingName = !name.trim();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (missingName) {
      setShowError(true);
      nameRef.current?.focus();
      return;
    }
    setShowError(false);
    onSave();
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={<span className="block truncate">{editing ? `Ubah · ${summary}` : summary}</span>}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="buwuh-nama" className="shrink-0 font-semibold">
              Nama
            </label>
            <span role="status" className="min-w-0 truncate text-sm font-medium text-warning-ink">
              {known && `Sudah ada: ${known}`}
            </span>
          </div>
          <input
            id="buwuh-nama"
            ref={nameRef}
            // biome-ignore lint/a11y/noAutofocus: lembar dibuka khusus untuk mengetik nama
            autoFocus
            value={name}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint={addresses.length > 0 ? "done" : "next"}
            aria-invalid={showError && missingName}
            onChange={(e) => onNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              // Tutup keyboard supaya tombol alamat terlihat; tanpa daftar, pindah ke kolom alamat.
              if (showInput) document.getElementById("buwuh-alamat")?.focus();
              else e.currentTarget.blur();
            }}
            className={`${BIG_INPUT} font-medium`}
          />
          {showError && missingName && (
            <span className="font-semibold text-destructive-ink">Nama wajib diisi</span>
          )}
        </div>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1.5 font-semibold">Alamat</legend>
          {addresses.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {addresses.map((value) => {
                const on = sameText(value, address);
                return (
                  <ChoiceChip
                    key={value}
                    selected={on}
                    onClick={() => {
                      setTyping(false);
                      onAddressChange(on ? "" : value);
                    }}
                  >
                    {value}
                  </ChoiceChip>
                );
              })}
              <ChoiceChip
                selected={showInput}
                onClick={() => {
                  setTyping(true);
                  if (inList) onAddressChange("");
                  requestAnimationFrame(() => document.getElementById("buwuh-alamat")?.focus());
                }}
              >
                Lainnya
              </ChoiceChip>
            </div>
          )}
          {showInput && (
            <input
              id="buwuh-alamat"
              aria-label="Alamat lainnya"
              value={inList ? "" : address}
              maxLength={200}
              autoComplete="off"
              autoCapitalize="words"
              spellCheck={false}
              enterKeyHint="done"
              onChange={(e) => onAddressChange(e.target.value)}
              className={`${BIG_INPUT} font-medium`}
            />
          )}
        </fieldset>

        {/* Menempel di dasar lembar: tetap terlihat walau isi lembar lebih tinggi dari layar. */}
        <div className="sticky -bottom-4 -mx-4 mt-1 flex flex-col gap-1 bg-background px-4 pt-1 pb-1">
          <BigButton type="submit" disabled={busy}>
            {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}
            {editing ? "Simpan perubahan" : "Simpan"}
          </BigButton>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="h-12 text-base font-semibold text-destructive-ink"
            >
              Hapus catatan ini
            </button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}
