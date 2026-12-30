import { type BuwuhCatalogItem, type BuwuhSummary, formatBuwuhItems } from "@wedding/shared";
import { DetailRows } from "@/components/kit/detail-panel";
import { Panel } from "@/components/kit/panel";
import { goodsTotals, otherGoods } from "@/lib/buwuh/goods-table";
import { formatRupiah } from "../../lib/format.js";

const FIGURE =
  "text-[1.75rem] leading-tight font-semibold tracking-[-0.028em] tabular-nums md:text-[2.125rem]";
const NOTE = "text-[0.9375rem] text-muted-foreground";

/** Kumulatif semua catatan: uang dan jumlah orang, lalu tiap barang dengan jumlah rata kanan. */
export function BuwuhTotals({
  summary,
  catalog,
}: {
  summary: BuwuhSummary;
  catalog: BuwuhCatalogItem[];
}) {
  return (
    <Panel padded>
      <section
        aria-label="Kumulatif"
        className="grid gap-5 py-1 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-10 md:pb-6"
      >
        <div className="flex justify-between gap-4 md:flex-col md:justify-start md:gap-5">
          <div>
            <p className={FIGURE}>{formatRupiah(summary.amountTotal)}</p>
            <p className={NOTE}>
              {summary.envelopesOpened > 0 ? `Dari ${summary.envelopesOpened} amplop` : "Uang"}
            </p>
          </div>
          <div className="max-md:text-end">
            <p className={FIGURE}>{summary.count.toLocaleString("id-ID")}</p>
            <p className={NOTE}>Orang</p>
          </div>
        </div>
        <DetailRows
          rows={[
            ...goodsTotals(summary.goods, catalog),
            ["Lainnya", formatBuwuhItems(otherGoods(summary.goods, catalog))],
          ]}
        />
      </section>
    </Panel>
  );
}
