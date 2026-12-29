import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  instagramDmUrl,
  type MediaRef,
  nextPaymentKind,
  VENDOR_PAYMENT_KIND_LABEL,
  VENDOR_PAYMENT_KINDS,
  type Vendor,
  type VendorCategory,
  type VendorOverview,
  type VendorPayment,
  type VendorPaymentKind,
  whatsappUrl,
} from "@wedding/shared";
import {
  Check,
  ChevronDown,
  Clock,
  Download,
  Eye,
  MessageCircle,
  Pencil,
  Phone,
  Tags,
  Trash2,
  Upload,
} from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { ImageField, uploadSizeError } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { useFileDrop } from "@/components/kit/file-drop";
import { FlatRow } from "@/components/kit/flat-list";
import { FormFooter } from "@/components/kit/invitation-kit";
import { MoneyInput } from "@/components/kit/money-input";
import { Panel, SHEET } from "@/components/kit/panel";
import { Select } from "@/components/kit/select";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { adminApi, downloads } from "../lib/admin-api.js";
import { formatDue, formatPhone, formatRupiah } from "../lib/format.js";
import { useRefresh, vendorsQuery } from "../lib/queries.js";

const todayWib = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

const dayFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
/** "2027-05-01" -> "1 Mei 2027". */
const formatDay = (ymd: string) => dayFormat.format(new Date(`${ymd}T00:00:00Z`));

/** Kelas isian: 16px dan 44px di HP (iOS memperbesar layar di bawah 16px). */
const INPUT = "h-11 text-base md:h-9 md:text-sm";

type FormState = { kind: "new"; categoryId?: string } | { kind: "edit"; vendor: Vendor };
type PayState = { vendorId: string; payment: VendorPayment | null };

export function VendorsPage() {
  const refresh = useRefresh();
  const navigate = useNavigate();
  const { vendor: detailId } = useSearch({ from: "/app/admin/vendor" });
  const overview = useQuery(vendorsQuery);
  const [form, setForm] = useState<FormState | null>(null);
  const [paying, setPaying] = useState<PayState | null>(null);
  const [deleting, setDeleting] = useState<Vendor | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [comparingId, setComparingId] = useState<string | null>(null);
  const [dayOfOpen, setDayOfOpen] = useState(false);
  const setDetailId = (id: string | null) =>
    void navigate({
      to: "/admin/vendor",
      search: { vendor: id ?? undefined },
      replace: true,
    });

  const select = useMutation({
    mutationFn: (v: { id: string; selected: boolean }) => adminApi.vendors.select(v.id, v.selected),
    meta: { toast: false },
    onSuccess: async ({ vendor }) => {
      await refresh("vendors");
      toast(vendor.isSelected ? `${vendor.name} dipesan` : `${vendor.name} kembali jadi kandidat`);
    },
  });

  const data = overview.data;
  const categoryName = new Map(data?.categories.map((c) => [c.id, c.name]));
  const order = new Map(data?.categories.map((c, i) => [c.id, i]));
  // Kandidat satu kategori berdekatan: yang dipesan dulu, lalu dari harga termurah.
  const vendors = [...(data?.vendors ?? [])].sort(
    (a, b) =>
      (order.get(a.categoryId) ?? 0) - (order.get(b.categoryId) ?? 0) ||
      Number(b.isSelected) - Number(a.isSelected) ||
      (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER),
  );
  const detail = data?.vendors.find((v) => v.id === detailId) ?? null;
  const payingVendor = data?.vendors.find((v) => v.id === paying?.vendorId) ?? null;

  const actions: RowActions = {
    busy: select.isPending,
    onDetail: (vendor) => setDetailId(vendor.id),
    onEdit: (vendor) => setForm({ kind: "edit", vendor }),
    onSelect: (vendor, selected) => select.mutate({ id: vendor.id, selected }),
    onPay: (vendor) => setPaying({ vendorId: vendor.id, payment: null }),
    onDelete: setDeleting,
  };

  return (
    <>
      <PageHeader
        title="Vendor"
        summary={
          data &&
          data.summary.selectedCount > 0 && (
            <>
              <b className="font-semibold text-foreground">
                {data.summary.remaining > 0
                  ? `Sisa ${formatRupiah(data.summary.remaining)}`
                  : "Semua lunas"}
              </b>
              {data.summary.remaining > 0
                ? ` dari ${formatRupiah(data.summary.contractTotal)}`
                : ` · ${formatRupiah(data.summary.paidTotal)}`}
            </>
          )
        }
        actions={
          <>
            <AddButton
              noun="vendor"
              onClick={() => setForm({ kind: "new" })}
              disabled={!data?.categories.length}
            />
            <MoreMenu
              items={[
                {
                  label: "Jam datang hari-H",
                  icon: <Clock />,
                  disabled: !data?.summary.selectedCount,
                  onSelect: () => setDayOfOpen(true),
                },
                { label: "Kategori", icon: <Tags />, onSelect: () => setCategoriesOpen(true) },
                { label: "Ekspor Excel", icon: <Download />, href: downloads.vendorsXlsx },
              ]}
            />
          </>
        }
      />

      {overview.isError && <Alert tone="error">{overview.error.message}</Alert>}
      {select.error && <Alert tone="error">{select.error.message}</Alert>}

      {data &&
        (data.categories.length === 0 ? (
          <EmptyCategories />
        ) : (
          <VendorList
            categories={data.categories}
            vendors={vendors}
            summary={data.summary}
            actions={actions}
            onCompare={setComparingId}
            onAdd={(categoryId) => setForm({ kind: "new", categoryId })}
          />
        ))}

      <Dialog open={dayOfOpen} onClose={() => setDayOfOpen(false)} wide title="Jam datang hari-H">
        {dayOfOpen && <DayOfList vendors={vendors} categoryName={categoryName} />}
      </Dialog>

      <Dialog
        open={comparingId !== null}
        onClose={() => setComparingId(null)}
        wide
        title={`${categoryName.get(comparingId ?? "") ?? ""}: bandingkan`}
      >
        {comparingId && (
          <CompareList
            vendors={vendors.filter((v) => v.categoryId === comparingId)}
            actions={actions}
            onAdd={() => setForm({ kind: "new", categoryId: comparingId })}
          />
        )}
      </Dialog>

      <Dialog
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.kind === "edit" ? "Ubah vendor" : "Tambah vendor"}
      >
        {form && data && (
          <VendorForm
            categories={data.categories}
            vendor={form.kind === "edit" ? form.vendor : null}
            defaultCategoryId={form.kind === "new" ? form.categoryId : undefined}
            onDone={() => setForm(null)}
          />
        )}
      </Dialog>

      <Dialog
        open={detail !== null}
        onClose={() => setDetailId(null)}
        wide
        title={detail?.name ?? ""}
        description={detail ? categoryName.get(detail.categoryId) : undefined}
      >
        {detail && (
          <VendorDetail
            vendor={detail}
            busy={select.isPending}
            onSelect={(selected) => select.mutate({ id: detail.id, selected })}
            onEdit={() => {
              setDetailId(null);
              setForm({ kind: "edit", vendor: detail });
            }}
            onPay={(payment) => setPaying({ vendorId: detail.id, payment })}
            onCompare={
              vendors.filter((v) => v.categoryId === detail.categoryId).length > 1
                ? () => {
                    setDetailId(null);
                    setComparingId(detail.categoryId);
                  }
                : undefined
            }
            onDelete={() => {
              setDetailId(null);
              setDeleting(detail);
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={payingVendor !== null}
        onClose={() => setPaying(null)}
        title={paying?.payment ? "Ubah pembayaran" : `Bayar ${payingVendor?.name ?? ""}`}
      >
        {payingVendor && paying && (
          <PaymentForm
            vendor={payingVendor}
            payment={paying.payment}
            onDone={() => setPaying(null)}
          />
        )}
      </Dialog>

      <Dialog
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Kategori vendor"
      >
        {data && <CategoriesPanel overview={data} />}
      </Dialog>

      <DeleteVendorDialog vendor={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

type RowActions = {
  busy: boolean;
  onDetail: (vendor: Vendor) => void;
  onEdit: (vendor: Vendor) => void;
  onSelect: (vendor: Vendor, selected: boolean) => void;
  onPay: (vendor: Vendor) => void;
  onDelete: (vendor: Vendor) => void;
};

/** Yang perlu ditindak di atas: lewat batas, tenggat terdekat, belum lunas, lalu yang lunas. */
function bookedOrder(vendor: Vendor): string {
  if (vendor.paymentStatus === "lunas") return "3";
  return vendor.dueOn ? `1${vendor.dueOn}` : "2";
}

/** Garis bagian harga yang sudah dibayar. */
function PaidLine({ vendor, className }: { vendor: Vendor; className?: string }) {
  const part = vendor.price ? Math.min(1, vendor.paidTotal / vendor.price) : 0;
  return (
    <span
      aria-hidden
      className={cn("block h-1.5 overflow-hidden rounded-full bg-foreground/10", className)}
    >
      <span className="block h-full rounded-full bg-leaf" style={{ width: `${part * 100}%` }} />
    </span>
  );
}

/** Kolom nama, harga, dibayar, sisa, tombol; di HP nama di atas dan tiga angka di bawahnya. */
const VENDOR_GRID =
  "grid grid-cols-3 gap-x-2 px-4 md:px-5 @4xl/content:grid-cols-[minmax(0,1fr)_7.5rem_7.25rem_7.75rem_4.75rem] @4xl/content:gap-x-4";

/** Satu angka vendor; namanya ditulis di atasnya di HP, di kepala kolom di laptop. */
function Amount({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className="relative min-w-0 text-sm whitespace-nowrap tabular-nums max-md:self-start @4xl/content:text-end @4xl/content:text-base">
      <span className="block text-[0.8125rem] font-normal text-muted-foreground @4xl/content:sr-only">
        {label}
      </span>
      <span className={className}>{children}</span>
    </span>
  );
}

function BookedRow({
  vendor,
  category,
  actions,
}: {
  vendor: Vendor;
  category: string;
  actions: RowActions;
}) {
  const paid = vendor.paymentStatus === "lunas";
  const late = vendor.dueState === "terlambat";
  return (
    <li className={cn("row-line relative items-center py-3", VENDOR_GRID)}>
      <button
        type="button"
        onClick={() => actions.onDetail(vendor)}
        className="col-span-2 min-w-0 text-start outline-none after:absolute after:inset-0 hover:after:bg-foreground/[0.03] active:after:bg-foreground/5 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset @4xl/content:col-span-1"
      >
        <span className="block text-[0.9375rem] font-semibold break-words md:text-base">
          {vendor.name}
        </span>
        <span className="block text-[0.8125rem] text-muted-foreground md:text-sm">{category}</span>
      </button>
      <div className="relative z-1 justify-self-end @4xl/content:order-last">
        {!paid && (
          <Button
            variant="outline"
            aria-label={`Bayar ${vendor.name}`}
            onClick={() => actions.onPay(vendor)}
          >
            Bayar
          </Button>
        )}
      </div>
      <PaidLine vendor={vendor} className="col-span-3 my-2 @4xl/content:hidden" />
      <Amount label="Harga" className={cn(vendor.price === null && "text-muted-foreground")}>
        {vendor.price === null ? "Belum diisi" : formatRupiah(vendor.price)}
      </Amount>
      <Amount
        label="Dibayar"
        className={vendor.paidTotal > 0 ? "text-leaf" : "text-muted-foreground"}
      >
        {formatRupiah(vendor.paidTotal)}
        <PaidLine
          vendor={vendor}
          className="absolute inset-x-0 top-full mt-1.5 @max-4xl/content:hidden"
        />
      </Amount>
      <Amount label="Sisa" className={paid ? "text-leaf" : "font-semibold"}>
        {paid ? "Lunas" : vendor.remaining === null ? "–" : formatRupiah(vendor.remaining)}
        {vendor.dueOn && !paid && (
          <span
            className={cn(
              "block text-[0.8125rem] font-normal",
              late ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {late ? "Lewat" : "Sebelum"} {formatDue(vendor.dueOn)}
          </span>
        )}
      </Amount>
    </li>
  );
}

/** Vendor yang dipesan dengan harga, yang sudah dibayar, dan sisanya; jumlahnya di baris akhir. */
function BookedPanel({
  vendors,
  summary,
  categoryName,
  actions,
}: {
  vendors: Vendor[];
  summary: VendorOverview["summary"];
  categoryName: Map<string, string>;
  actions: RowActions;
}) {
  const rows = [...vendors].sort((a, b) => bookedOrder(a).localeCompare(bookedOrder(b)));
  return (
    <section aria-labelledby="vendor-dipesan" className={SHEET}>
      <div className={cn("row-line min-h-12.5 items-center", VENDOR_GRID)}>
        <h2 id="vendor-dipesan" className="col-span-3 text-base font-bold @4xl/content:col-span-1">
          Sudah dipesan
          <span className="ms-2 font-normal text-muted-foreground tabular-nums">
            {vendors.length}
          </span>
        </h2>
        {["Harga", "Dibayar", "Sisa"].map((label) => (
          <span
            key={label}
            aria-hidden
            className="text-end text-sm text-muted-foreground @max-4xl/content:hidden"
          >
            {label}
          </span>
        ))}
      </div>
      <ul>
        {rows.map((vendor) => (
          <BookedRow
            key={vendor.id}
            vendor={vendor}
            category={categoryName.get(vendor.categoryId) ?? ""}
            actions={actions}
          />
        ))}
        {rows.length > 1 && (
          <li className={cn("items-center py-3 font-semibold @4xl/content:min-h-14", VENDOR_GRID)}>
            <span className="col-span-3 text-[0.9375rem] max-md:mb-1 md:text-base @4xl/content:col-span-1">
              Jumlah
            </span>
            <Amount label="Harga">{formatRupiah(summary.contractTotal)}</Amount>
            <Amount label="Dibayar" className="text-leaf">
              {formatRupiah(summary.paidTotal)}
            </Amount>
            <Amount label="Sisa">{formatRupiah(summary.remaining)}</Amount>
          </li>
        )}
      </ul>
    </section>
  );
}

const priceText = (vendor: Vendor) =>
  vendor.price === null ? "Harga belum diisi" : formatRupiah(vendor.price);

/** Kategori yang belum ada vendornya: kandidat dan harganya, atau tombol menambah yang pertama. */
function UnbookedPanel({
  rows,
  actions,
  onCompare,
  onAdd,
}: {
  rows: { category: VendorCategory; candidates: Vendor[] }[];
  actions: RowActions;
  onCompare: (categoryId: string) => void;
  onAdd: (categoryId?: string) => void;
}) {
  const chosen = rows.filter((row) => row.candidates.length > 0);
  const empty = rows.filter((row) => row.candidates.length === 0);
  return (
    <Panel title="Belum dipesan" count={rows.length}>
      <ul>
        {chosen.map(({ category, candidates }) => (
          <li key={category.id} className="row-line grid gap-2 px-4 py-3.5 md:px-5">
            <p className="text-[0.9375rem] font-semibold md:text-base">{category.name}</p>
            <ul>
              {candidates.map((vendor) => (
                <li key={vendor.id}>
                  <button
                    type="button"
                    onClick={() => actions.onDetail(vendor)}
                    className="flex min-h-9 w-full items-center justify-between gap-3 text-start text-[0.9375rem] underline-offset-4 outline-none hover:underline focus-visible:underline max-md:min-h-11"
                  >
                    <span className="min-w-0 break-words">{vendor.name}</span>
                    <span
                      className={cn(
                        "shrink-0 tabular-nums",
                        vendor.price === null && "text-muted-foreground",
                      )}
                    >
                      {priceText(vendor)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              aria-label={`${candidates.length > 1 ? "Bandingkan" : "Pilih"} vendor ${category.name}`}
              onClick={() => onCompare(category.id)}
              className="justify-self-start"
            >
              {candidates.length > 1 ? "Bandingkan" : "Pilih"}
            </Button>
          </li>
        ))}
        {empty.map(({ category }) => (
          <FlatRow
            key={category.id}
            title={category.name}
            className={cn(empty.length > 2 && "@max-5xl/content:hidden")}
            action={
              <Button
                variant="outline"
                aria-label={`Tambah vendor ${category.name}`}
                onClick={() => onAdd(category.id)}
              >
                Tambah
              </Button>
            }
          />
        ))}
        {/* HP: kategori kosong cukup satu baris, supaya vendor yang dipesan tidak jauh di bawah. */}
        {empty.length > 2 && (
          <FlatRow
            title={`${empty.length} kategori${chosen.length > 0 ? " lagi" : ""}`}
            note={empty.map((row) => row.category.name).join(", ")}
            className="@5xl/content:hidden"
            action={
              <Button variant="outline" aria-label="Tambah vendor" onClick={() => onAdd()}>
                Tambah
              </Button>
            }
          />
        )}
      </ul>
    </Panel>
  );
}

/** Dua lembar: yang sudah dipesan dengan pembayarannya, dan kategori yang belum ada vendornya. */
function VendorList({
  categories,
  vendors,
  summary,
  actions,
  onCompare,
  onAdd,
}: {
  categories: VendorCategory[];
  vendors: Vendor[];
  summary: VendorOverview["summary"];
  actions: RowActions;
  onCompare: (categoryId: string) => void;
  onAdd: (categoryId?: string) => void;
}) {
  const booked = vendors.filter((v) => v.isSelected);
  const bookedCategories = new Set(booked.map((v) => v.categoryId));
  const unbooked = categories
    .filter((category) => !bookedCategories.has(category.id))
    .map((category) => ({
      category,
      candidates: vendors.filter((v) => v.categoryId === category.id),
    }));
  const both = booked.length > 0 && unbooked.length > 0;
  return (
    <div
      className={cn(
        "grid items-start gap-4",
        both && "@5xl/content:grid-cols-[minmax(0,1fr)_21.625rem]",
      )}
    >
      {unbooked.length > 0 && (
        <div className={cn("min-w-0", both && "@5xl/content:order-last")}>
          <UnbookedPanel rows={unbooked} actions={actions} onCompare={onCompare} onAdd={onAdd} />
        </div>
      )}
      {booked.length > 0 && (
        <BookedPanel
          vendors={booked}
          summary={summary}
          categoryName={new Map(categories.map((c) => [c.id, c.name]))}
          actions={actions}
        />
      )}
    </div>
  );
}

/** Kandidat satu kategori berdampingan: yang dipesan dulu, lalu dari harga termurah. */
function CompareList({
  vendors,
  actions,
  onAdd,
}: {
  vendors: Vendor[];
  actions: RowActions;
  onAdd: () => void;
}) {
  const prices = vendors.flatMap((v) => (v.price === null ? [] : [v.price]));
  const cheapest = prices.length > 1 ? Math.min(...prices) : null;

  return (
    <div className="flex flex-col gap-4">
      {vendors.length === 0 ? (
        <p className="text-muted-foreground">Belum ada kandidat.</p>
      ) : (
        <ul className="divide-y">
          {vendors.map((vendor) => (
            <li key={vendor.id} className="flex items-center gap-3 py-3">
              <button
                type="button"
                onClick={() => actions.onDetail(vendor)}
                className="min-w-0 flex-1 text-start"
              >
                <span className="block font-semibold break-words underline-offset-4 hover:underline">
                  {vendor.name}
                </span>
                <span className="block text-sm tabular-nums text-muted-foreground">
                  {[
                    vendor.price !== null ? formatRupiah(vendor.price) : "Harga belum diisi",
                    cheapest !== null && vendor.price === cheapest && "termurah",
                    vendor.isSelected && "dipesan",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </button>
              {vendor.isSelected ? (
                <Button variant="outline" onClick={() => actions.onPay(vendor)}>
                  Bayar
                </Button>
              ) : (
                <Button disabled={actions.busy} onClick={() => actions.onSelect(vendor, true)}>
                  Pilih
                </Button>
              )}
              <DataTableRowActions
                actions={[
                  {
                    label: "Lihat detail",
                    icon: <Eye />,
                    onSelect: () => actions.onDetail(vendor),
                  },
                  { label: "Ubah", icon: <Pencil />, onSelect: () => actions.onEdit(vendor) },
                  ...(vendor.isSelected
                    ? [
                        {
                          label: "Batalkan pilihan",
                          icon: <Check />,
                          onSelect: () => actions.onSelect(vendor, false),
                        },
                      ]
                    : []),
                  "separator" as const,
                  {
                    label: "Hapus",
                    icon: <Trash2 />,
                    destructive: true,
                    onSelect: () => actions.onDelete(vendor),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" onClick={onAdd} className="self-start">
        Tambah kandidat
      </Button>
    </div>
  );
}

function EmptyCategories() {
  const refresh = useRefresh();
  const add = useMutation({
    mutationFn: () => adminApi.vendors.addCommonCategories(),
    meta: { toast: "Kategori ditambahkan" },
    onSuccess: () => refresh("vendors"),
  });
  return (
    <div className="flex max-w-prose flex-col items-start gap-3">
      <p>
        Belum ada kategori. Mulai dengan kategori yang umum untuk pernikahan (katering, dekorasi,
        fotografi, dan lainnya), atau buat sendiri lewat menu ⋯ → Kategori.
      </p>
      {add.error && <Alert tone="error">{add.error.message}</Alert>}
      <Button onClick={() => add.mutate()} disabled={add.isPending}>
        Tambah kategori umum
      </Button>
    </div>
  );
}

// --- Hari-H ---------------------------------------------------------------------------------------

/** Vendor yang dipesan, urut jam datang: pegangan koordinasi di hari acara. */
function DayOfList({
  vendors,
  categoryName,
}: {
  vendors: Vendor[];
  categoryName: Map<string, string>;
}) {
  const booked = vendors
    .filter((v) => v.isSelected)
    .sort((a, b) => (a.arrivalTime ?? "99:99").localeCompare(b.arrivalTime ?? "99:99"));
  return (
    <ul className="divide-y">
      {booked.map((vendor) => {
        const phone = vendor.picPhone ?? vendor.phone;
        return (
          <li key={vendor.id} className="flex items-center gap-4 py-3">
            <p className="w-12 shrink-0 font-semibold tabular-nums">{vendor.arrivalTime ?? "–"}</p>
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">{vendor.name}</p>
              <p className="text-sm text-muted-foreground">
                {[categoryName.get(vendor.categoryId), vendor.picName ?? vendor.contactPerson]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {phone && (
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" asChild>
                  <a href={`tel:+${phone}`} aria-label={`Telepon ${vendor.name}`}>
                    <Phone aria-hidden />
                  </a>
                </Button>
                <Button size="icon" variant="ghost" asChild>
                  <a
                    href={whatsappUrl(phone, "")}
                    target="_blank"
                    rel="noopener"
                    aria-label={`WhatsApp ${vendor.name}`}
                  >
                    <MessageCircle aria-hidden />
                  </a>
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// --- Detail ---------------------------------------------------------------------------------------

/** Satu baris rincian: namanya di kiri, isinya di kanan. */
function InfoRow({
  label,
  strong,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "min-w-0 text-end break-words tabular-nums",
          strong && "text-lg font-semibold",
        )}
      >
        {children}
      </dd>
    </div>
  );
}

function VendorDetail({
  vendor,
  busy,
  onSelect,
  onEdit,
  onPay,
  onCompare,
  onDelete,
}: {
  vendor: Vendor;
  busy: boolean;
  /** Ada kandidat lain di kategori yang sama. */
  onCompare?: () => void;
  onSelect: (selected: boolean) => void;
  onEdit: () => void;
  onPay: (payment: VendorPayment | null) => void;
  onDelete: () => void;
}) {
  const refresh = useRefresh();
  const [deleting, setDeleting] = useState<VendorPayment | null>(null);
  const remove = useMutation({
    mutationFn: (paymentId: string) => adminApi.vendors.removePayment(vendor.id, paymentId),
    meta: { toast: "Pembayaran dihapus" },
    onSuccess: () => refresh("vendors"),
  });

  return (
    <div className="flex flex-col gap-5">
      {vendor.isSelected && vendor.price !== null && <PaidLine vendor={vendor} />}

      <dl className="-my-2.5 divide-y text-[0.9375rem]">
        <InfoRow label="Harga">{priceText(vendor)}</InfoRow>
        {(vendor.isSelected || vendor.paidTotal > 0) && (
          <InfoRow label="Dibayar">{formatRupiah(vendor.paidTotal)}</InfoRow>
        )}
        {vendor.isSelected && vendor.remaining !== null && (
          <InfoRow label="Sisa" strong>
            {vendor.paymentStatus === "lunas" ? (
              <span className="text-leaf">Lunas</span>
            ) : (
              formatRupiah(vendor.remaining)
            )}
          </InfoRow>
        )}
        {vendor.dueOn && (
          <InfoRow label="Batas pelunasan">
            <span className={cn(vendor.dueState === "terlambat" && "font-medium text-destructive")}>
              {formatDay(vendor.dueOn)}
            </span>
          </InfoRow>
        )}
        {vendor.instagram && (
          <InfoRow label="Instagram">
            <a
              href={instagramDmUrl(vendor.instagram)}
              target="_blank"
              rel="noopener"
              className="underline underline-offset-4 max-md:-my-3 max-md:inline-block max-md:py-3"
            >
              @{vendor.instagram}
            </a>
          </InfoRow>
        )}
        {vendor.contactPerson && <InfoRow label="Kontak">{vendor.contactPerson}</InfoRow>}
        {vendor.address && <InfoRow label="Alamat">{vendor.address}</InfoRow>}
        {vendor.arrivalTime && <InfoRow label="Datang hari-H">{vendor.arrivalTime} WIB</InfoRow>}
        {(vendor.picName || vendor.picPhone) && (
          <InfoRow label="PIC hari-H">
            {vendor.picName}
            {vendor.picName && vendor.picPhone && " · "}
            {vendor.picPhone && (
              <a
                href={whatsappUrl(vendor.picPhone, "")}
                target="_blank"
                rel="noopener"
                className="underline underline-offset-4"
              >
                {formatPhone(vendor.picPhone)}
              </a>
            )}
          </InfoRow>
        )}
        {vendor.note && (
          <InfoRow label="Catatan">
            <span className="whitespace-pre-wrap">{vendor.note}</span>
          </InfoRow>
        )}
      </dl>

      {(vendor.isSelected || vendor.payments.length > 0) && (
        <section className="grid gap-1">
          <h3 className="font-bold">Pembayaran</h3>
          {vendor.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada pembayaran.</p>
          ) : (
            <ul className="divide-y">
              {vendor.payments.map((payment) => (
                <li key={payment.id} className="flex items-center gap-3 py-3">
                  {payment.proof ? (
                    <a
                      href={payment.proof.large}
                      target="_blank"
                      rel="noopener"
                      className="size-11 shrink-0 overflow-hidden rounded-md border"
                      aria-label="Lihat bukti bayar"
                    >
                      <img src={payment.proof.thumb} alt="" className="size-full object-cover" />
                    </a>
                  ) : (
                    <ProofUpload vendorId={vendor.id} payment={payment} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium tabular-nums">{formatRupiah(payment.amount)}</p>
                    <p className="text-[0.8125rem] text-muted-foreground">
                      {VENDOR_PAYMENT_KIND_LABEL[payment.kind]} · {formatDay(payment.paidOn)}
                      {payment.note ? ` · ${payment.note}` : ""}
                    </p>
                  </div>
                  <DataTableRowActions
                    actions={[
                      { label: "Ubah", icon: <Pencil />, onSelect: () => onPay(payment) },
                      "separator",
                      {
                        label: "Hapus",
                        icon: <Trash2 />,
                        destructive: true,
                        disabled: remove.isPending,
                        onSelect: () => setDeleting(payment),
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
        </section>
      )}

      <div className="-mx-3 -my-2 flex flex-wrap max-md:grid max-md:grid-cols-2 max-md:justify-items-start">
        <Button variant="ghost" onClick={onEdit}>
          Ubah data
        </Button>
        {onCompare && (
          <Button variant="ghost" onClick={onCompare}>
            Bandingkan
          </Button>
        )}
        {vendor.isSelected && (
          <Button variant="ghost" disabled={busy} onClick={() => onSelect(false)}>
            Batalkan pilihan
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={onDelete}
          aria-label="Hapus vendor"
          className="text-destructive hover:text-destructive"
        >
          Hapus
        </Button>
      </div>

      <DialogActions>
        {vendor.phone && (
          <Button variant="outline" asChild>
            <a
              href={whatsappUrl(vendor.phone, "")}
              target="_blank"
              rel="noopener"
              aria-label={`WhatsApp ${formatPhone(vendor.phone)}`}
            >
              WhatsApp
            </a>
          </Button>
        )}
        {vendor.isSelected ? (
          <Button
            variant={vendor.paymentStatus === "lunas" ? "outline" : "default"}
            onClick={() => onPay(null)}
          >
            Bayar
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => onSelect(true)}>
            Pilih vendor ini
          </Button>
        )}
      </DialogActions>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title="Hapus pembayaran?">
        {deleting && (
          <>
            <p className="text-sm text-muted-foreground">
              {VENDOR_PAYMENT_KIND_LABEL[deleting.kind]} {formatRupiah(deleting.amount)} tanggal{" "}
              {formatDay(deleting.paidOn)} dihapus permanen, beserta foto buktinya.
            </p>
            <DialogActions>
              <Button variant="outline" onClick={() => setDeleting(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  remove.mutate(deleting.id);
                  setDeleting(null);
                }}
              >
                Hapus pembayaran
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </div>
  );
}

// --- Formulir vendor ------------------------------------------------------------------------------

function VendorForm({
  categories,
  vendor,
  defaultCategoryId,
  onDone,
}: {
  categories: VendorCategory[];
  vendor: Vendor | null;
  defaultCategoryId?: string;
  onDone: () => void;
}) {
  const refresh = useRefresh();
  const [categoryId, setCategoryId] = useState(vendor?.categoryId ?? defaultCategoryId ?? "");
  const [name, setName] = useState(vendor?.name ?? "");
  const [price, setPrice] = useState<number | null>(vendor?.price ?? null);
  const [phone, setPhone] = useState(vendor?.phone ? formatPhone(vendor.phone) : "");
  const [instagram, setInstagram] = useState(vendor?.instagram ?? "");
  const [contactPerson, setContactPerson] = useState(vendor?.contactPerson ?? "");
  const [address, setAddress] = useState(vendor?.address ?? "");
  const [dueOn, setDueOn] = useState(vendor?.dueOn ?? "");
  const [arrivalTime, setArrivalTime] = useState(vendor?.arrivalTime ?? "");
  const [picName, setPicName] = useState(vendor?.picName ?? "");
  const [picPhone, setPicPhone] = useState(vendor?.picPhone ? formatPhone(vendor.picPhone) : "");
  const [note, setNote] = useState(vendor?.note ?? "");
  const [more, setMore] = useState(
    () =>
      vendor !== null &&
      Boolean(
        vendor.contactPerson ||
          vendor.address ||
          vendor.dueOn ||
          vendor.arrivalTime ||
          vendor.picName ||
          vendor.picPhone ||
          vendor.note,
      ),
  );
  const [submitted, setSubmitted] = useState(false);

  const errors = {
    name: !name.trim() ? "Nama vendor wajib diisi" : null,
    category: !categoryId ? "Pilih kategori" : null,
  };
  const valid = !errors.name && !errors.category;
  const shown = (error: string | null) => (submitted ? error : null);

  const save = useMutation({
    mutationFn: () => {
      const input = {
        categoryId,
        name,
        price,
        phone,
        instagram,
        contactPerson,
        address,
        dueOn: dueOn || null,
        arrivalTime,
        picName,
        picPhone,
        note,
      };
      return vendor ? adminApi.vendors.update(vendor.id, input) : adminApi.vendors.create(input);
    },
    meta: { toast: vendor ? "Vendor diperbarui" : "Vendor ditambahkan" },
    onSuccess: async () => {
      await refresh("vendors");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (valid) save.mutate();
  }

  const text = (
    label: string,
    value: string,
    set: (v: string) => void,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <Field label={label}>
      {(id) => (
        <Input
          id={id}
          autoComplete="off"
          value={value}
          onChange={(e) => set(e.target.value)}
          className={INPUT}
          {...props}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Nama vendor" required error={shown(errors.name)}>
        {(id) => (
          <Input
            id={id}
            autoFocus
            autoComplete="off"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT}
          />
        )}
      </Field>
      <Field label="Kategori" required error={shown(errors.category)}>
        {(id) => (
          <Select id={id} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="" disabled>
              Pilih kategori…
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Harga">
        {(id) => <MoneyInput id={id} value={price} onValueChange={setPrice} className={INPUT} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("No. HP", phone, setPhone, {
          type: "tel",
          inputMode: "tel",
          placeholder: "08…",
          maxLength: 30,
        })}
        {text("Instagram", instagram, setInstagram, {
          placeholder: "@username",
          autoCapitalize: "none",
          spellCheck: false,
          maxLength: 100,
        })}
      </div>

      {more ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("Nama kontak", contactPerson, setContactPerson, { maxLength: 120 })}
            {text("Batas pelunasan", dueOn, setDueOn, { type: "date" })}
          </div>
          {text("Alamat", address, setAddress, { maxLength: 300 })}
          <div className="grid gap-4 sm:grid-cols-3">
            {text("Jam datang hari-H", arrivalTime, setArrivalTime, { type: "time" })}
            {text("PIC hari-H", picName, setPicName, { maxLength: 120 })}
            {text("HP PIC", picPhone, setPicPhone, {
              type: "tel",
              inputMode: "tel",
              placeholder: "08…",
              maxLength: 30,
            })}
          </div>
          <Field label="Catatan">
            {(id) => (
              <Textarea
                id={id}
                className="min-h-20 text-base md:text-sm"
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
        </>
      ) : (
        <Button variant="outline" onClick={() => setMore(true)}>
          Lainnya: batas pelunasan, hari-H, catatan
          <ChevronDown aria-hidden />
        </Button>
      )}

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

// --- Pembayaran -----------------------------------------------------------------------------------

function PaymentForm({
  vendor,
  payment,
  onDone,
}: {
  vendor: Vendor;
  payment: VendorPayment | null;
  onDone: () => void;
}) {
  const refresh = useRefresh();
  // Sisa sebelum pembayaran ini: saat mengubah, nominal lama tidak ikut mengurangi.
  const remainingBefore =
    vendor.price === null
      ? null
      : Math.max(0, vendor.price - vendor.paidTotal + (payment?.amount ?? 0));
  const [kind, setKind] = useState<VendorPaymentKind>(
    payment?.kind ?? nextPaymentKind(vendor.payments.length),
  );
  const [amount, setAmount] = useState<number | null>(payment?.amount ?? null);
  const [paidOn, setPaidOn] = useState(payment?.paidOn ?? todayWib());
  const [note, setNote] = useState(payment?.note ?? "");
  const [proof, setProof] = useState<MediaRef | null>(payment?.proof ?? null);
  const [submitted, setSubmitted] = useState(false);

  const amountError = !(amount && amount > 0) ? "Nominal wajib diisi" : null;

  function chooseKind(next: VendorPaymentKind) {
    setKind(next);
    // Pelunasan = seluruh sisa; jenis lain dibiarkan diisi sendiri.
    if (next === "pelunasan" && remainingBefore) setAmount(remainingBefore);
  }

  const save = useMutation({
    mutationFn: () => {
      const input = { kind, amount: amount ?? 0, paidOn, note, proofMediaId: proof?.id ?? null };
      return payment
        ? adminApi.vendors.updatePayment(vendor.id, payment.id, input)
        : adminApi.vendors.addPayment(vendor.id, input);
    },
    meta: { toast: payment ? "Pembayaran diperbarui" : "Pembayaran ditambahkan" },
    onSuccess: async () => {
      await refresh("vendors");
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!amountError) save.mutate();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {remainingBefore !== null && (
        <p className="text-sm text-muted-foreground">
          Harga {formatRupiah(vendor.price ?? 0)} · sisa {formatRupiah(remainingBefore)}
        </p>
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm leading-none font-medium">Jenis</legend>
        <div className="grid grid-cols-3 gap-2">
          {VENDOR_PAYMENT_KINDS.map((value) => (
            <Button
              key={value}
              variant={kind === value ? "default" : "outline"}
              aria-pressed={kind === value}
              onClick={() => chooseKind(value)}
              className="h-11 md:h-10"
            >
              {VENDOR_PAYMENT_KIND_LABEL[value]}
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nominal" required error={submitted ? amountError : null}>
          {(id) => (
            <MoneyInput
              id={id}
              autoFocus
              value={amount}
              onValueChange={setAmount}
              className={INPUT}
            />
          )}
        </Field>
        <Field label="Tanggal">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              className={INPUT}
            />
          )}
        </Field>
      </div>
      <Field label="Catatan">
        {(id) => (
          <Input
            id={id}
            autoComplete="off"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={INPUT}
          />
        )}
      </Field>
      <ImageField label="Foto bukti" value={proof} onChange={setProof} />

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

/**
 * Unggah bukti bayar langsung dari daftar pembayaran, tanpa membuka dialog Ubah. Foto diunggah
 * dulu, lalu pembayaran disimpan ulang dengan isian yang sama ditambah rujukan foto itu.
 */
function ProofUpload({ vendorId, payment }: { vendorId: string; payment: VendorPayment }) {
  const refresh = useRefresh();
  const save = useMutation({
    mutationFn: async (file: File) => {
      const { media } = await adminApi.media.upload(file);
      const { kind, amount, paidOn, note } = payment;
      return adminApi.vendors.updatePayment(vendorId, payment.id, {
        kind,
        amount,
        paidOn,
        note,
        proofMediaId: media.id,
      });
    },
    meta: { toast: "Bukti disimpan" },
    onSuccess: () => refresh("vendors"),
    onError: (error) => toast(error.message, { tone: "error" }),
  });

  function onFile(file: File) {
    const sizeError = uploadSizeError(file);
    if (sizeError) toast(sizeError, { tone: "error" });
    else save.mutate(file);
  }
  const { over, drop } = useFileDrop({
    accept: "image/jpeg,image/png,image/webp",
    disabled: save.isPending,
    onFiles: ([file]) => file && onFile(file),
    onReject: () => toast("Pilih foto JPG, PNG, atau WebP", { tone: "error" }),
  });

  return (
    <label
      {...drop}
      className={cn(
        "grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-input text-muted-foreground transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring",
        over && "border-primary bg-accent text-foreground",
        save.isPending && "pointer-events-none animate-pulse",
      )}
    >
      <span className="sr-only">Unggah bukti bayar</span>
      <Upload className="size-4" aria-hidden />
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={save.isPending}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

// --- Kategori -------------------------------------------------------------------------------------

function CategoriesPanel({ overview }: { overview: VendorOverview }) {
  const refresh = useRefresh();
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<VendorCategory | null>(null);

  const done = () => refresh("vendors");
  const create = useMutation({
    mutationFn: () => adminApi.vendors.createCategory(name),
    meta: { toast: "Kategori ditambahkan" },
    onSuccess: async () => {
      setName("");
      await done();
    },
  });
  const rename = useMutation({
    mutationFn: (v: { id: string; name: string }) => adminApi.vendors.renameCategory(v.id, v.name),
    meta: { toast: "Kategori diperbarui" },
    onSuccess: async () => {
      setRenaming(null);
      await done();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.vendors.removeCategory(id),
    meta: { toast: "Kategori dihapus" },
    onSuccess: done,
  });
  const common = useMutation({
    mutationFn: () => adminApi.vendors.addCommonCategories(),
    meta: { toast: "Kategori ditambahkan" },
    onSuccess: done,
  });

  const error = create.error ?? rename.error ?? remove.error ?? common.error;
  const count = (id: string) => overview.vendors.filter((v) => v.categoryId === id).length;

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y">
        {overview.categories.map((category) => (
          <li key={category.id} className="flex items-center gap-3 py-3">
            {renaming?.id === category.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (renaming.name.trim()) rename.mutate(renaming);
                }}
              >
                <Input
                  aria-label="Nama kategori"
                  autoFocus
                  value={renaming.name}
                  onChange={(e) => setRenaming({ id: category.id, name: e.target.value })}
                  className={INPUT}
                />
                <Button size="sm" type="submit" disabled={rename.isPending}>
                  Simpan
                </Button>
                <Button size="sm" variant="outline" onClick={() => setRenaming(null)}>
                  Batal
                </Button>
              </form>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{category.name}</p>
                  <p className="text-xs text-muted-foreground">{count(category.id)} vendor</p>
                </div>
                <DataTableRowActions
                  actions={[
                    {
                      label: "Ganti nama",
                      icon: <Pencil />,
                      onSelect: () => setRenaming({ id: category.id, name: category.name }),
                    },
                    "separator",
                    {
                      label: "Hapus",
                      icon: <Trash2 />,
                      destructive: true,
                      disabled: remove.isPending,
                      onSelect: () => setDeleting(category),
                    },
                  ]}
                />
              </>
            )}
          </li>
        ))}
        {overview.categories.length === 0 && (
          <li className="p-4 text-center text-sm text-muted-foreground">Belum ada kategori.</li>
        )}
      </ul>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <Input
          aria-label="Kategori baru"
          placeholder="Kategori baru"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={INPUT}
        />
        <Button type="submit" disabled={create.isPending} className="h-11 md:h-9">
          Tambah
        </Button>
      </form>
      <Button variant="outline" onClick={() => common.mutate()} disabled={common.isPending}>
        Tambah kategori umum
      </Button>
      {error && <Alert tone="error">{error.message}</Alert>}

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Hapus kategori ${deleting?.name ?? ""}?`}
      >
        {deleting && (
          <>
            <p className="text-sm text-muted-foreground">
              {count(deleting.id) > 0
                ? `Kategori ini masih berisi ${count(deleting.id)} vendor. Hapus atau pindahkan vendornya dulu.`
                : "Kategori dihapus dari daftar."}
            </p>
            <DialogActions>
              <Button variant="outline" onClick={() => setDeleting(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                disabled={count(deleting.id) > 0}
                onClick={() => {
                  remove.mutate(deleting.id);
                  setDeleting(null);
                }}
              >
                Hapus kategori
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </div>
  );
}

function DeleteVendorDialog({ vendor, onClose }: { vendor: Vendor | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.vendors.remove(id),
    meta: { toast: "Vendor dihapus" },
    onSuccess: async () => {
      await refresh("vendors");
      onClose();
    },
  });

  return (
    <Dialog open={vendor !== null} onClose={onClose} title={`Hapus ${vendor?.name ?? ""}?`}>
      {vendor && (
        <>
          <p className="text-sm text-muted-foreground">
            {vendor.payments.length > 0
              ? `Vendor ini punya ${vendor.payments.length} catatan pembayaran (${formatRupiah(vendor.paidTotal)}). Semuanya ikut hilang dari daftar.`
              : "Vendor dihapus dari daftar."}
          </p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(vendor.id)}
              disabled={remove.isPending}
            >
              Hapus vendor
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
