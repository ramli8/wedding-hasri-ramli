import {
  type BuwuhCatalogItem,
  type BuwuhItem,
  MAX_BUWUH_ITEMS,
  MAX_BUWUH_QUANTITY,
} from "@wedding/shared";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { TableScreen } from "@/components/buwuh/table-screen";
import { BigButton, ChoiceChip, LabeledInput } from "@/components/device/controls";
import { DEVICE_CARD, RoundButton, SOFT } from "@/components/device/screen";
import { cn } from "@/lib/utils";

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const formatQty = (quantity: number) =>
  quantity.toLocaleString("id-ID", { maximumFractionDigits: 2 });
/** "Gula 3 kg" */
export const formatItem = (item: BuwuhItem) =>
  [item.name, formatQty(item.quantity), item.unit].filter(Boolean).join(" ");

/**
 * Menambah atau mengurangi satu barang; sampai nol barangnya hilang, dan yang belum ada ditambahkan di
 * akhir.
 */
function step(items: BuwuhItem[], choice: BuwuhCatalogItem, by: 1 | -1): BuwuhItem[] {
  const index = items.findIndex((item) => sameName(item.name, choice.name));
  const item = items[index];
  if (!item) {
    if (by < 0 || items.length >= MAX_BUWUH_ITEMS) return items;
    return [...items, { name: choice.name, unit: choice.unit, quantity: 1 }];
  }
  // Pecahan dari admin seperti 2,1 dikurangi 1 tidak boleh menjadi 1,0999999.
  const quantity = Math.min(MAX_BUWUH_QUANTITY, Math.round((item.quantity + by) * 100) / 100);
  if (quantity <= 0) return items.filter((_, i) => i !== index);
  return items.map((it, i) => (i === index ? { ...it, quantity } : it));
}

/** Barang satu pemberi: satu kotak per barang, jumlahnya hanya dengan + dan −. */
export function GoodsScreen({
  name,
  address,
  catalog,
  items,
  error,
  busy,
  onChange,
  onBack,
  onSave,
}: {
  name: string;
  address: string;
  catalog: BuwuhCatalogItem[];
  items: BuwuhItem[];
  error: string | null;
  busy: boolean;
  onChange: (items: BuwuhItem[]) => void;
  onBack: () => void;
  onSave: () => void;
}) {
  const [other, setOther] = useState(false);
  if (other) {
    return (
      <OtherScreen
        units={[...new Set([...catalog.map((c) => c.unit), "kg", "bungkus", "liter", "butir"])]}
        onBack={() => setOther(false)}
        onAdd={(choice) => {
          onChange(step(items, choice, 1));
          setOther(false);
        }}
      />
    );
  }
  const others = items.filter((item) => !catalog.some((c) => sameName(c.name, item.name)));
  return (
    <TableScreen
      title={name}
      detail={address}
      onBack={onBack}
      footer={
        <BigButton className="flex-1" disabled={items.length === 0 || busy} onClick={onSave}>
          Simpan
        </BigButton>
      }
    >
      {error && (
        <p role="alert" className="pb-3 text-base font-semibold text-destructive-ink">
          {error}
        </p>
      )}
      <ul
        aria-label="Barang"
        className="grid h-full auto-rows-[minmax(min-content,11.5rem)] grid-cols-2 gap-2"
      >
        {[...catalog, ...others].map((choice) => {
          const item = items.find((it) => sameName(it.name, choice.name));
          return (
            <li key={choice.name.toLowerCase()}>
              {item ? (
                <FilledTile
                  item={item}
                  onLess={() => onChange(step(items, item, -1))}
                  onMore={() => onChange(step(items, item, 1))}
                />
              ) : (
                <EmptyTile name={choice.name} onClick={() => onChange(step(items, choice, 1))} />
              )}
            </li>
          );
        })}
        <li>
          <EmptyTile name="Barang lain" onClick={() => setOther(true)} />
        </li>
      </ul>
    </TableScreen>
  );
}

const TILE =
  "flex size-full min-h-31 touch-manipulation flex-col justify-between rounded-[1.75rem] p-2.5 text-start select-none";
const TILE_NAME = "px-2 pt-1.5 text-xl leading-tight font-semibold text-balance compact:text-lg";
/** + kotak kosong dan + kotak terisi berada di tempat yang sama, jadi bisa diketuk terus. */
const TILE_BUTTON = "size-12 max-[374px]:size-11";

function EmptyTile({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn("press", TILE, SOFT)}>
      <span className={TILE_NAME}>{name}</span>
      <span className={cn("grid place-items-center self-end rounded-full bg-ground", TILE_BUTTON)}>
        <Plus className="size-6" aria-hidden />
      </span>
    </button>
  );
}

function FilledTile({
  item,
  onLess,
  onMore,
}: {
  item: BuwuhItem;
  onLess: () => void;
  onMore: () => void;
}) {
  const round = cn(
    "touch-manipulation bg-primary-foreground/14 *:size-6 active:bg-primary-foreground/25",
    TILE_BUTTON,
  );
  return (
    <div className={cn("bg-primary text-primary-foreground", TILE)}>
      <span className={TILE_NAME}>{item.name}</span>
      <span className="flex items-center justify-between">
        <RoundButton
          icon={Minus}
          label={`Kurangi ${item.name}`}
          onClick={onLess}
          className={round}
        />
        <span aria-live="polite" className="grid min-w-0 flex-1 text-center leading-none">
          <span className="sr-only">{item.name}</span>
          <span
            className={cn(
              "font-bold tracking-[-0.03em] tabular-nums",
              formatQty(item.quantity).length > 3 ? "text-lg" : "text-[1.75rem]",
            )}
          >
            {formatQty(item.quantity)}
          </span>
          <span className="truncate text-[0.8125rem] leading-tight font-medium">{item.unit}</span>
        </span>
        <RoundButton icon={Plus} label={`Tambah ${item.name}`} onClick={onMore} className={round} />
      </span>
    </div>
  );
}

/** Barang di luar daftar: nama dan satuannya; jumlahnya mulai dari 1. */
function OtherScreen({
  units,
  onBack,
  onAdd,
}: {
  units: string[];
  onBack: () => void;
  onAdd: (item: BuwuhCatalogItem) => void;
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  return (
    <TableScreen title="Barang lain" onBack={onBack}>
      <div className={cn(DEVICE_CARD, "p-3.5")}>
        <LabeledInput
          label="Nama barang"
          autoFocus
          value={name}
          maxLength={60}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        />
        <fieldset className="flex flex-wrap gap-2 pt-3">
          <legend className="sr-only">Satuan</legend>
          {units.filter(Boolean).map((option) => (
            <ChoiceChip
              key={option}
              selected={option === unit}
              onClick={() => setUnit(option === unit ? "" : option)}
            >
              {option}
            </ChoiceChip>
          ))}
        </fieldset>
      </div>
      <BigButton
        className="mt-3 w-full"
        disabled={!name.trim()}
        onClick={() => onAdd({ name: name.trim(), unit })}
      >
        Tambah
      </BigButton>
    </TableScreen>
  );
}
