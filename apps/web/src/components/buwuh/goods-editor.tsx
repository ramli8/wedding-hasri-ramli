import {
  type BuwuhCatalogItem,
  type BuwuhItem,
  MAX_BUWUH_ITEMS,
  MAX_BUWUH_QUANTITY,
} from "@wedding/shared";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/kit/button";
import { Input } from "@/components/ui/input";

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const format = (quantity: number) =>
  quantity
    ? quantity.toLocaleString("id-ID", { maximumFractionDigits: 2, useGrouping: false })
    : "";

/** Barang di formulir admin: ketuk untuk menambah, lalu isi jumlahnya di barisnya. */
export function GoodsEditor({
  catalog,
  items,
  onChange,
}: {
  catalog: BuwuhCatalogItem[];
  items: BuwuhItem[];
  onChange: (items: BuwuhItem[]) => void;
}) {
  // Kunci tetap per baris: menghapus satu baris tidak menggeser isian baris di bawahnya. `typed` =
  // namanya diketik sendiri, jadi tetap kolom isian walau sempat sama dengan nama di daftar.
  const [rows, setRows] = useState(() => items.map((_, key) => ({ key, typed: false })));
  const nextKey = rows.reduce((max, row) => Math.max(max, row.key + 1), 0);
  const unused = catalog.filter((c) => !items.some((item) => sameName(item.name, c.name)));
  const patch = (index: number, next: Partial<BuwuhItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...next } : item)));
  const add = (item: BuwuhCatalogItem, typed = false) => {
    setRows([...rows, { key: nextKey, typed }]);
    onChange([...items, { ...item, quantity: 1 }]);
  };
  const remove = (index: number) => {
    setRows(rows.filter((_, i) => i !== index));
    onChange(items.filter((_, i) => i !== index));
  };
  const rename = (index: number, name: string) => {
    setRows(rows.map((row, i) => (i === index ? { ...row, typed: true } : row)));
    patch(index, { name });
  };

  return (
    <div className="grid gap-3">
      {items.length > 0 && (
        <ul className="grid gap-2">
          {items.map((item, index) => {
            const row = rows[index];
            const listed = !row?.typed && catalog.some((c) => sameName(c.name, item.name));
            const label = item.name || "barang";
            return (
              <li key={row?.key ?? `baris-${index}`} className="flex items-center gap-2">
                {listed ? (
                  <span className="min-w-0 flex-1 truncate ps-1 font-medium">{item.name}</span>
                ) : (
                  <Input
                    aria-label="Nama barang"
                    placeholder="Nama barang"
                    value={item.name}
                    maxLength={60}
                    onChange={(event) => rename(index, event.target.value)}
                    className="min-w-0 flex-1"
                  />
                )}
                <QuantityInput
                  label={`Jumlah ${label}`}
                  value={item.quantity}
                  onChange={(quantity) => patch(index, { quantity })}
                />
                {listed ? (
                  <span className="w-18 truncate text-muted-foreground">{item.unit}</span>
                ) : (
                  <Input
                    aria-label={`Satuan ${label}`}
                    placeholder="Satuan"
                    value={item.unit}
                    maxLength={20}
                    onChange={(event) => patch(index, { unit: event.target.value })}
                    className="w-22"
                  />
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Hapus ${label}`}
                  onClick={() => remove(index)}
                  className="size-11 md:size-9"
                >
                  <X aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {items.length < MAX_BUWUH_ITEMS && (
        <div className="flex flex-wrap gap-2">
          {unused.map((item) => (
            <Button
              key={item.name}
              variant="secondary"
              onClick={() => add(item)}
              className="h-11 rounded-full md:h-9"
            >
              <Plus aria-hidden />
              {item.name}
            </Button>
          ))}
          <Button
            variant="secondary"
            onClick={() => add({ name: "", unit: "" }, true)}
            className="h-11 rounded-full md:h-9"
          >
            <Plus aria-hidden />
            Barang lain
          </Button>
        </div>
      )}
    </div>
  );
}

/** Menerima "2,5"; selama belum sah, jumlahnya dianggap 0 supaya tidak ikut tersimpan. */
function QuantityInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(() => format(value));
  return (
    <Input
      aria-label={label}
      inputMode="decimal"
      value={text}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        const next = event.target.value.replace(/[^\d.,]/g, "").replace(".", ",");
        setText(next);
        const quantity = Number(next.replace(",", "."));
        onChange(quantity > 0 && quantity <= MAX_BUWUH_QUANTITY ? quantity : 0);
      }}
      className="w-20 text-center tabular-nums"
    />
  );
}
