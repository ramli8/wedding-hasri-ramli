import {
  type BuwuhCatalogItem,
  type BuwuhItem,
  MAX_BUWUH_ITEMS,
  MAX_BUWUH_QUANTITY,
} from "@wedding/shared";
import { Minus, Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { BottomSheet } from "@/components/device/bottom-sheet";
import { BIG_INPUT, BigButton } from "@/components/device/controls";
import { cn } from "@/lib/utils";
import { GoodsPicture } from "./goods-picture.js";

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const formatQty = (quantity: number) =>
  quantity.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const NUMBERS = Array.from({ length: 10 }, (_, i) => i + 1);
const indexOf = (items: BuwuhItem[], name: string) =>
  items.findIndex((item) => sameName(item.name, name));

/**
 * Barang sebagai kartu bergambar: mengetuk kartu kosong mencatat 1, mengetuknya lagi menambah 1.
 * Kartu yang terakhir diketuk menjadi barang terpilih, dan jumlahnya diatur dari `QuantityPanel`.
 * "Barang lain" untuk barang di luar daftar.
 */
export function GoodsGrid({
  catalog,
  items,
  selected,
  onSelect,
  onChange,
  onOther,
}: {
  catalog: BuwuhCatalogItem[];
  items: BuwuhItem[];
  selected: string | null;
  onSelect: (name: string) => void;
  onChange: (items: BuwuhItem[]) => void;
  onOther: () => void;
}) {
  // Barang di luar daftar yang sudah dipilih juga tampil sebagai kartu.
  const extra = items.filter((item) => !catalog.some((c) => sameName(c.name, item.name)));
  const cards: BuwuhCatalogItem[] = [
    ...catalog,
    ...extra.map(({ name, unit }) => ({ name, unit })),
  ];

  function tap(card: BuwuhCatalogItem) {
    const index = indexOf(items, card.name);
    const current = items[index];
    if (!current) {
      if (items.length >= MAX_BUWUH_ITEMS) return;
      onChange([...items, { name: card.name, unit: card.unit, quantity: 1 }]);
    } else if (selected !== null && sameName(selected, card.name)) {
      const quantity = Math.round((current.quantity + 1) * 100) / 100;
      if (quantity > MAX_BUWUH_QUANTITY) return;
      onChange(items.map((item, i) => (i === index ? { ...item, quantity } : item)));
    }
    onSelect(card.name);
  }

  return (
    <div className="grid max-h-[36rem] flex-1 auto-rows-[minmax(5.25rem,1fr)] grid-cols-2 gap-2.5 short:grid-cols-6 short:gap-2">
      {cards.map((card) => {
        const item = items[indexOf(items, card.name)];
        const active = !!item && selected !== null && sameName(selected, card.name);
        const amount = item && [formatQty(item.quantity), item.unit].filter(Boolean).join(" ");
        return (
          <button
            key={card.name.toLowerCase()}
            type="button"
            aria-pressed={active}
            aria-label={amount ? `${card.name}, ${amount}` : card.name}
            onClick={() => tap(card)}
            className={cn(
              CARD,
              "border-2",
              item ? "border-primary" : "border-transparent",
              active ? "bg-accent" : "bg-card",
            )}
          >
            <GoodsPicture name={card.name} className={PICTURE} />
            <span className="line-clamp-2 text-lg leading-tight font-semibold compact:text-base compact:leading-tight">
              {card.name}
            </span>
            {amount && (
              <span className="absolute top-2.5 right-2.5 grid h-8 max-w-[65%] place-items-center rounded-full bg-primary px-2.5 text-base font-bold text-primary-foreground tabular-nums compact:top-2 compact:right-2 compact:h-7">
                <span className="max-w-full truncate">{amount}</span>
              </span>
            )}
          </button>
        );
      })}
      <button type="button" onClick={onOther} className={cn(CARD, "border-2 border-input")}>
        <Plus className="size-8 compact:size-6" aria-hidden />
        <span className="text-lg leading-tight font-semibold compact:text-base compact:leading-tight">
          Barang lain
        </span>
      </button>
    </div>
  );
}

const CARD =
  "press relative flex min-w-0 flex-col items-start justify-between gap-1 rounded-2xl p-3.5 text-start compact:p-2.5";
const PICTURE = "size-14 shrink-0 compact:size-9";

/** Jumlah barang terpilih: ketuk angkanya, atau "Jumlah lain" untuk pecahan dan di atas 10. */
export function QuantityPanel({
  items,
  selected,
  onChange,
  onEdit,
}: {
  items: BuwuhItem[];
  selected: string | null;
  onChange: (items: BuwuhItem[]) => void;
  onEdit: (item: BuwuhItem) => void;
}) {
  const index = selected === null ? -1 : indexOf(items, selected);
  const item = items[index];
  const link = "press h-11 px-2 text-base font-semibold disabled:opacity-40";
  return (
    <section aria-label="Jumlah barang">
      <div className="flex items-center gap-1">
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold" aria-live="polite">
          {item?.name ?? <span className="text-muted-foreground">Jumlah</span>}
        </h2>
        <button
          type="button"
          disabled={!item}
          onClick={() => onChange(items.filter((_, i) => i !== index))}
          className={cn(link, "text-destructive-ink")}
        >
          Hapus
        </button>
        <button
          type="button"
          disabled={!item}
          onClick={() => item && onEdit(item)}
          className={cn(link, "-me-2")}
        >
          Jumlah lain
        </button>
      </div>
      <div className="grid grid-cols-5 gap-2 short:grid-cols-10">
        {NUMBERS.map((quantity) => {
          const on = item?.quantity === quantity;
          return (
            <button
              key={quantity}
              type="button"
              disabled={!item}
              aria-pressed={on}
              aria-label={`${quantity} ${item?.unit ?? ""}`.trim()}
              onClick={() =>
                onChange(items.map((it, i) => (i === index ? { ...it, quantity } : it)))
              }
              className={cn(
                "press h-14 rounded-[14px] border-[1.5px] text-2xl font-bold tabular-nums disabled:opacity-40 compact:h-12 compact:text-xl",
                on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
              )}
            >
              {quantity}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Lembar untuk jumlah pecahan ("2,5"), ganti satuan, dan barang di luar daftar. */
export function QuantitySheet({
  editing,
  items,
  onClose,
  onChange,
  onSelect,
}: {
  /** null = tertutup; "baru" = barang di luar daftar. */
  editing: BuwuhItem | "baru" | null;
  items: BuwuhItem[];
  onClose: () => void;
  onChange: (items: BuwuhItem[]) => void;
  onSelect: (name: string) => void;
}) {
  const initial = editing === "baru" ? { name: "", unit: "", quantity: 1 } : editing;

  function save(next: BuwuhItem) {
    const item = { ...next, name: next.name.trim(), unit: next.unit.trim() };
    if (!item.name || item.quantity <= 0) return;
    const index = indexOf(items, item.name);
    if (index >= 0) onChange(items.map((it, i) => (i === index ? item : it)));
    else if (items.length < MAX_BUWUH_ITEMS) onChange([...items, item]);
    onSelect(item.name);
    onClose();
  }

  return (
    <BottomSheet open={editing !== null} onClose={onClose} title={initial?.name || "Barang lain"}>
      {initial && <QuantityForm key={initial.name} initial={initial} onSave={save} />}
    </BottomSheet>
  );
}

/** Kartu barang, papan jumlah, dan lembarnya sekaligus, untuk formulir di admin. */
export function GoodsEditor({
  catalog,
  items,
  onChange,
}: {
  catalog: BuwuhCatalogItem[];
  items: BuwuhItem[];
  onChange: (items: BuwuhItem[]) => void;
}) {
  const [selected, setSelected] = useState<string | null>(items[0]?.name ?? null);
  const [editing, setEditing] = useState<BuwuhItem | "baru" | null>(null);
  return (
    <div className="flex flex-col gap-2.5">
      <GoodsGrid
        catalog={catalog}
        items={items}
        selected={selected}
        onSelect={setSelected}
        onChange={onChange}
        onOther={() => setEditing("baru")}
      />
      <QuantityPanel items={items} selected={selected} onChange={onChange} onEdit={setEditing} />
      <QuantitySheet
        editing={editing}
        items={items}
        onClose={() => setEditing(null)}
        onChange={onChange}
        onSelect={setSelected}
      />
    </div>
  );
}

function parseQty(text: string): number | null {
  const normalized = text.trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100) / 100;
}

/** Ubah jumlah (boleh pecahan: "2,5") dan satuan satu barang; untuk barang lain juga namanya. */
function QuantityForm({
  initial,
  onSave,
}: {
  initial: BuwuhItem;
  onSave: (next: BuwuhItem) => void;
}) {
  const isOther = !initial.name;
  const [name, setName] = useState(initial.name);
  const [unit, setUnit] = useState(initial.unit);
  const [text, setText] = useState(formatQty(initial.quantity));
  const quantity = parseQty(text);
  const valid =
    quantity !== null && quantity > 0 && quantity <= MAX_BUWUH_QUANTITY && !!name.trim();

  const step = (delta: number) => {
    const next = Math.max(0, Math.round(((quantity ?? 0) + delta) * 100) / 100);
    setText(formatQty(next));
  };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (valid) onSave({ name, unit, quantity });
  }

  const stepButton =
    "press grid size-16 shrink-0 place-items-center rounded-[14px] border-[1.5px] border-input bg-card";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {isOther && (
        <label className="flex flex-col gap-1.5 font-semibold">
          Nama barang
          <input
            // biome-ignore lint/a11y/noAutofocus: lembar baru dibuka untuk mengetik nama barang
            autoFocus
            value={name}
            maxLength={60}
            autoComplete="off"
            autoCapitalize="sentences"
            onChange={(e) => setName(e.target.value)}
            className={`${BIG_INPUT} font-medium`}
          />
        </label>
      )}
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Kurangi" onClick={() => step(-1)} className={stepButton}>
          <Minus className="size-7" aria-hidden />
        </button>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Jumlah</span>
          <input
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))}
            className={cn(BIG_INPUT, "h-16 text-center text-3xl font-bold tabular-nums")}
          />
        </label>
        <button type="button" aria-label="Tambah" onClick={() => step(1)} className={stepButton}>
          <Plus className="size-7" aria-hidden />
        </button>
      </div>
      <label className="flex flex-col gap-1.5 font-semibold">
        Satuan
        <input
          value={unit}
          maxLength={20}
          autoComplete="off"
          placeholder="kg, bungkus, liter…"
          onChange={(e) => setUnit(e.target.value)}
          className={`${BIG_INPUT} font-medium`}
        />
      </label>
      <BigButton type="submit" disabled={!valid}>
        Selesai
      </BigButton>
    </form>
  );
}
