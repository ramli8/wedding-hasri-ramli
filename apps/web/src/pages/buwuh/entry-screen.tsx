import type { BuwuhGender, BuwuhItem } from "@wedding/shared";
import { useRef } from "react";
import { TableScreen } from "@/components/buwuh/table-screen";
import { BigButton, LabeledInput } from "@/components/device/controls";
import { DEVICE_CARD } from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { GENDER_LABEL } from "./menu-screen.js";

export type Draft = {
  /** Catatan yang sedang diubah; null = pemberi baru. */
  id: string | null;
  gender: BuwuhGender;
  name: string;
  address: string;
  items: BuwuhItem[];
  /** Hanya amplop: laki-laki, atau catatan lama perempuan tanpa barang. */
  envelopeOnly: boolean;
};

/** Nama dan alamat pemberi. Perempuan lanjut ke barangnya; laki-laki amplopnya langsung diterima. */
export function EntryScreen({
  draft,
  error,
  busy,
  onChange,
  onBack,
  onNext,
}: {
  draft: Draft;
  error: string | null;
  busy: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { name, address, envelopeOnly } = draft;
  const addressInput = useRef<HTMLInputElement>(null);

  return (
    <TableScreen title={GENDER_LABEL[draft.gender]} onBack={onBack}>
      <div className={cn(DEVICE_CARD, "grid gap-2.5 p-3.5")}>
        <LabeledInput
          label="Nama"
          autoFocus={name === ""}
          value={name}
          maxLength={120}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="next"
          onChange={(event) => onChange({ name: event.target.value })}
          onKeyDown={(event) => event.key === "Enter" && addressInput.current?.focus()}
        />
        <LabeledInput
          ref={addressInput}
          label="Alamat"
          value={address}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="done"
          onChange={(event) => onChange({ address: event.target.value })}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        />
        {error && (
          <p role="alert" className="text-base font-semibold text-destructive-ink">
            {error}
          </p>
        )}
      </div>
      <BigButton className="mt-3 w-full" disabled={!name.trim() || busy} onClick={onNext}>
        {!envelopeOnly ? "Lanjut" : draft.id ? "Simpan" : "Terima amplop"}
      </BigButton>
    </TableScreen>
  );
}
