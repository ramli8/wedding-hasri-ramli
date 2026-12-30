import type { BuwuhCatalogItem, BuwuhGender, BuwuhInput, BuwuhItem } from "@wedding/shared";
import { type Ref, useRef } from "react";
import { Button } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { MoneyInput } from "@/components/kit/money-input";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { GoodsEditor } from "./goods-editor";

export type BuwuhValue = {
  /** Null = catatan lama yang belum dibedakan. */
  gender: BuwuhGender | null;
  name: string;
  address: string;
  items: BuwuhItem[];
  /** Amplop diterima. */
  envelope: boolean;
  /** Isi amplop; null atau 0 = belum dibuka. */
  amount: number | null;
};

export type BuwuhErrors = { name: string | null; gift: string | null };

/** Laki-laki selalu amplop, tidak pernah barang. */
const goodsOf = (value: BuwuhValue) => (value.gender === "laki-laki" ? [] : value.items);
const hasEnvelope = (value: BuwuhValue) => value.envelope || (value.amount ?? 0) > 0;

export function buwuhErrors(value: BuwuhValue): BuwuhErrors {
  const goods = goodsOf(value);
  const gift = goods.some((item) => !item.name.trim() || item.quantity <= 0)
    ? "Isi nama dan jumlah barangnya"
    : goods.length === 0 && !hasEnvelope(value)
      ? "Pilih barang atau amplop"
      : null;
  return { name: value.name.trim() ? null : "Nama wajib diisi", gift };
}

/**
 * Bentuk yang dikirim ke server. `envelope` dan `amount` hanya ikut bila admin mengubahnya: HP meja
 * bisa saja baru menandai amplopnya, atau admin lain baru mengisinya, selagi formulir ini terbuka.
 */
export function buwuhPayload(value: BuwuhValue, initial?: BuwuhValue): BuwuhInput {
  return {
    gender: value.gender,
    name: value.name,
    address: value.address,
    items: goodsOf(value),
    ...(initial && value.amount === initial.amount ? {} : { amount: value.amount ?? 0 }),
    ...(value.envelope === initial?.envelope ? {} : { envelope: value.envelope }),
  };
}

const GENDERS = [
  { value: "perempuan", label: "Perempuan" },
  { value: "laki-laki", label: "Laki-laki" },
] as const;

/** Isian satu catatan buwuh di dialog admin. */
export function BuwuhFields({
  value,
  onChange,
  catalog,
  errors,
  nameRef,
  autoFocus,
}: {
  value: BuwuhValue;
  onChange: (next: BuwuhValue) => void;
  catalog: BuwuhCatalogItem[];
  errors: BuwuhErrors | null;
  nameRef?: Ref<HTMLInputElement>;
  autoFocus?: boolean;
}) {
  const set = (patch: Partial<BuwuhValue>) => onChange({ ...value, ...patch });
  /** Tanda amplop sebelum "Laki-laki" diketuk, untuk dikembalikan bila ternyata salah ketuk. */
  const envelopeBefore = useRef(value.envelope);
  const setGender = (gender: BuwuhGender) => {
    if (gender === value.gender) return;
    if (gender === "laki-laki") envelopeBefore.current = value.envelope;
    set({ gender, envelope: gender === "laki-laki" || envelopeBefore.current });
  };

  return (
    <div className="grid gap-5">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Jenis kelamin</legend>
        {GENDERS.map(({ value: gender, label }) => (
          <Button
            key={gender}
            variant={value.gender === gender ? "default" : "secondary"}
            aria-pressed={value.gender === gender}
            onClick={() => setGender(gender)}
            className="h-11 rounded-full md:h-10"
          >
            {label}
          </Button>
        ))}
      </fieldset>

      <Field label="Nama" required error={errors?.name ?? null}>
        {(id) => (
          <Input
            id={id}
            ref={nameRef}
            autoFocus={autoFocus}
            value={value.name}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="words"
            onChange={(e) => set({ name: e.target.value })}
          />
        )}
      </Field>

      <Field label="Alamat">
        {(id) => (
          <Input
            id={id}
            value={value.address}
            maxLength={200}
            autoComplete="off"
            autoCapitalize="words"
            onChange={(e) => set({ address: e.target.value })}
          />
        )}
      </Field>

      {value.gender !== "laki-laki" && (
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 text-sm leading-none font-medium">Barang</legend>
          <GoodsEditor catalog={catalog} items={value.items} onChange={(items) => set({ items })} />
        </fieldset>
      )}

      {/* Laki-laki pasti amplop, dan nominal hanya ada kalau amplopnya ada. */}
      {value.gender !== "laki-laki" && !(value.amount ?? 0) && (
        // biome-ignore lint/a11y/noLabelWithoutControl: Switch di dalamnya adalah kontrolnya
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
          Amplop diterima
          <Switch
            checked={value.envelope}
            onCheckedChange={(envelope) => set({ envelope: envelope === true })}
          />
        </label>
      )}
      {errors?.gift && (
        <p data-form-error="" className="text-sm text-destructive">
          {errors.gift}
        </p>
      )}

      {hasEnvelope(value) && (
        <Field label="Isi amplop">
          {(id) => (
            <MoneyInput
              id={id}
              value={value.amount || null}
              onValueChange={(amount) => set({ amount })}
            />
          )}
        </Field>
      )}
    </div>
  );
}
