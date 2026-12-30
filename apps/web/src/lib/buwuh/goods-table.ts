import { type BuwuhCatalogItem, type BuwuhItem, formatBuwuhQuantity } from "@wedding/shared";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Kolom tabel barang: barang di daftar yang pernah diterima, urut daftar barang. */
export function goodsColumns(
  entries: readonly { items: readonly BuwuhItem[] }[],
  catalog: readonly BuwuhCatalogItem[],
): BuwuhCatalogItem[] {
  return catalog.filter(({ name }) =>
    entries.some((entry) => entry.items.some((item) => same(item.name, name))),
  );
}

/** Jumlah satu barang dari satu pemberi; satuannya ditulis hanya bila berbeda dari kolomnya. */
export function goodsCell(items: readonly BuwuhItem[], column: BuwuhCatalogItem): string {
  return items
    .filter((item) => same(item.name, column.name))
    .map((item) => {
      const quantity = formatBuwuhQuantity(item.quantity);
      return !item.unit || same(item.unit, column.unit) ? quantity : `${quantity} ${item.unit}`;
    })
    .join(" + ");
}

/** Barang yang tidak ada di daftar barang. */
export function otherGoods(items: readonly BuwuhItem[], catalog: readonly BuwuhCatalogItem[]) {
  return items.filter((item) => !catalog.some(({ name }) => same(item.name, name)));
}

/** Nama dan total tiap barang di daftar: ["Beras", "17,5 kg + 1 karung"]. */
export function goodsTotals(
  totals: readonly BuwuhItem[],
  catalog: readonly BuwuhCatalogItem[],
): [name: string, total: string][] {
  return goodsColumns([{ items: totals }], catalog).map(({ name }) => [
    name,
    totals
      .filter((item) => same(item.name, name))
      .map((item) => `${formatBuwuhQuantity(item.quantity)} ${item.unit}`.trim())
      .join(" + "),
  ]);
}
