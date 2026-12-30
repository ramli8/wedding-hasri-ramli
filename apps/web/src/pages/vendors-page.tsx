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
  Columns2,
  Download,
  Eye,
  MessageCircle,
  Pencil,
  Phone,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { ImageField } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import {
  DetailGroup,
  DetailPanel,
  DetailRows,
  Progress,
  useDetail,
} from "@/components/kit/detail-panel";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { FormFooter } from "@/components/kit/invitation-kit";
import { MoneyInput } from "@/components/kit/money-input";
import { Panel, SHEET } from "@/components/kit/panel";
import { Segmented } from "@/components/kit/segmented";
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
    meta: { toast: false, errorToast: true },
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
  const booked = vendors
    .filter((v) => v.isSelected)
    .sort((a, b) => bookedOrder(a).localeCompare(bookedOrder(b)));
  const {
    item: detail,
    markedId,
    close,
  } = useDetail([...booked, ...vendors.filter((v) => !v.isSelected)], (v) => v.id, {
    value: detailId,
    onChange: setDetailId,
  });
  const payingVendor = data?.vendors.find((v) => v.id === paying?.vendorId) ?? null;

  const actions: RowActions = {
    busy: select.isPending,
    onDetail: (vendor) => {
      setComparingId(null);
      setDetailId(vendor.id);
    },
    onEdit: (vendor) => setForm({ kind: "edit", vendor }),
    onSelect: (vendor, selected) => select.mutate({ id: vendor.id, selected }),
    onPay: (vendor) => setPaying({ vendorId: vendor.id, payment: null }),
    onDelete: setDeleting,
  };

  return (
    <>
      <PageHeader
        title="Vendor"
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

      {data &&
        (data.categories.length === 0 ? (
          <EmptyCategories />
        ) : (
          <VendorList
            categories={data.categories}
            vendors={vendors}
            booked={booked}
            summary={data.summary}
            markedId={markedId}
            onOpen={(vendor) => setDetailId(vendor.id)}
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
            onDone={(addedId) => {
              setForm(null);
              if (!addedId) return;
              setComparingId(null);
              setDetailId(addedId);
            }}
          />
        )}
      </Dialog>

      {detail && (
        <VendorDetail
          vendor={detail}
          category={categoryName.get(detail.categoryId) ?? ""}
          busy={select.isPending}
          onClose={close}
          onSelect={(selected) => select.mutate({ id: detail.id, selected })}
          onEdit={() => setForm({ kind: "edit", vendor: detail })}
          onPay={(payment) => setPaying({ vendorId: detail.id, payment })}
          onCompare={
            vendors.filter((v) => v.categoryId === detail.categoryId).length > 1
              ? () => setComparingId(detail.categoryId)
              : undefined
          }
          onDelete={() => setDeleting(detail)}
        />
      )}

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
        instant
      >
        {data && <CategoriesPanel overview={data} />}
      </Dialog>

      <DeleteVendorDialog vendor={deleting} onClose={() => setDeleting(null)} onDeleted={close} />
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

const paidPart = (paid: number, price: number | null) => (price ? paid / price : 0);
const priceText = (vendor: Vendor) =>
  vendor.price === null ? "Harga belum diisi" : formatRupiah(vendor.price);

/** Sisa bayar dengan batang kemajuannya, untuk semua vendor (HP) atau satu vendor (rincian). */
function Money({
  label,
  price,
  paid,
  remaining,
}: {
  label: string;
  price: number | null;
  paid: number;
  remaining: number | null;
}) {
  const done = remaining !== null && remaining <= 0;
  return (
    <div className="grid gap-3 tabular-nums">
      <div>
        <p className="text-[0.9375rem] text-muted-foreground">{label}</p>
        <p
          className={cn(
            "text-[2.25rem] leading-tight font-semibold tracking-[-0.03em]",
            done && "text-leaf",
          )}
        >
          {done ? "Lunas" : remaining === null ? "Harga belum diisi" : formatRupiah(remaining)}
        </p>
      </div>
      <Progress value={paidPart(paid, price)} />
      <p className="flex flex-wrap justify-between gap-x-4 text-[0.90625rem]">
        <span className={paid > 0 ? "font-semibold text-leaf" : "text-muted-foreground"}>
          Dibayar {formatRupiah(paid)}
        </span>
        {price !== null && (
          <span className="text-muted-foreground">Harga {formatRupiah(price)}</span>
        )}
      </p>
    </div>
  );
}

function DueText({ vendor }: { vendor: Vendor }) {
  if (!vendor.dueOn || vendor.paymentStatus === "lunas") return null;
  const late = vendor.dueState === "terlambat";
  return (
    <span
      className={cn("text-sm", late ? "font-semibold text-destructive" : "text-muted-foreground")}
    >
      {late ? "Lewat" : "Sebelum"} {formatDue(vendor.dueOn)}
    </span>
  );
}

/** Kolom nama, harga, dibayar, sisa di layar lebar; di HP tiga baris: nama, kategori, angkanya. */
const VENDOR_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 @2xl/content:grid-cols-[minmax(0,1fr)_8.5rem_8.25rem_9rem]";
const NUMBER = "text-end text-[0.9375rem] tabular-nums";
const NARROW = "@2xl/content:hidden";
const WIDE = "@max-2xl/content:hidden";

function BookedRow({
  vendor,
  category,
  marked,
  onOpen,
}: {
  vendor: Vendor;
  category: string;
  marked: boolean;
  onOpen: () => void;
}) {
  const paid = vendor.paymentStatus === "lunas";
  const paidColor = vendor.paidTotal > 0 ? "text-leaf" : "text-muted-foreground";
  const price = vendor.price === null ? "Belum diisi" : formatRupiah(vendor.price);
  return (
    <li
      className={cn(
        "relative min-h-14.5 rounded-[1.125rem] py-2 @max-2xl/content:py-3",
        VENDOR_GRID,
        marked && "bg-muted",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="min-w-0 text-start outline-none after:absolute after:inset-0 after:rounded-[1.125rem] hover:after:bg-foreground/4 active:after:bg-foreground/6 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
      >
        <span className="block text-base font-semibold break-words">{vendor.name}</span>
        <span className={cn("block text-[0.90625rem] text-muted-foreground", WIDE)}>
          {category}
        </span>
      </button>
      <span className={cn(NUMBER, WIDE)}>{price}</span>
      <span className={cn(NUMBER, WIDE, paidColor)}>{formatRupiah(vendor.paidTotal)}</span>
      <span className="grid justify-items-end text-base font-semibold tabular-nums">
        {paid ? (
          <span className="text-leaf">Lunas</span>
        ) : vendor.remaining === null ? (
          "–"
        ) : (
          formatRupiah(vendor.remaining)
        )}
        <span className={cn("leading-snug", WIDE)}>
          <DueText vendor={vendor} />
        </span>
      </span>
      <span className={cn("text-[0.90625rem] text-muted-foreground", NARROW)}>{category}</span>
      <span className={cn("text-end", NARROW)}>
        <DueText vendor={vendor} />
      </span>
      <span
        className={cn(
          "col-span-2 flex flex-wrap justify-between gap-x-3 text-[0.90625rem] tabular-nums",
          NARROW,
        )}
      >
        <span className="text-muted-foreground">Harga {price}</span>
        <span className={paidColor}>Dibayar {formatRupiah(vendor.paidTotal)}</span>
      </span>
    </li>
  );
}

/** Vendor yang dipesan dengan harga, yang sudah dibayar, dan sisanya; jumlahnya di baris akhir. */
function BookedList({
  vendors,
  summary,
  categoryName,
  markedId,
  onOpen,
}: {
  vendors: Vendor[];
  summary: VendorOverview["summary"];
  categoryName: Map<string, string>;
  markedId: string | null;
  onOpen: (vendor: Vendor) => void;
}) {
  return (
    <section aria-labelledby="vendor-dipesan" className={SHEET}>
      <div className={cn("min-h-9 @max-2xl/content:sr-only", VENDOR_GRID)}>
        <h2 id="vendor-dipesan" className="text-[0.9375rem] font-semibold">
          Sudah dipesan
        </h2>
        {["Harga", "Dibayar", "Sisa"].map((label) => (
          <span key={label} aria-hidden className="text-end text-sm text-muted-foreground">
            {label}
          </span>
        ))}
      </div>
      <ul>
        {vendors.map((vendor) => (
          <BookedRow
            key={vendor.id}
            vendor={vendor}
            category={categoryName.get(vendor.categoryId) ?? ""}
            marked={vendor.id === markedId}
            onOpen={() => onOpen(vendor)}
          />
        ))}
        {vendors.length > 1 && (
          <li
            className={cn(
              "mt-1 min-h-12 rounded-full bg-secondary font-semibold",
              VENDOR_GRID,
              // Di HP jumlahnya sudah ada di lembar "Sisa bayar vendor".
              WIDE,
            )}
          >
            <span className="text-[0.9375rem]">Jumlah</span>
            <span className={NUMBER}>{formatRupiah(summary.contractTotal)}</span>
            <span className={cn(NUMBER, "text-leaf")}>{formatRupiah(summary.paidTotal)}</span>
            <span className={cn(NUMBER, "text-base")}>
              {summary.remaining > 0 ? formatRupiah(summary.remaining) : "Lunas"}
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

/** "2 kandidat, mulai Rp 32.000.000" */
function candidatesText(candidates: Vendor[]): string {
  if (candidates.length === 0) return "Belum ada kandidat";
  const prices = candidates.flatMap((v) => (v.price === null ? [] : [v.price]));
  const from = prices.length > 0 ? `, mulai ${formatRupiah(Math.min(...prices))}` : "";
  return `${candidates.length} kandidat${from}`;
}

/** Yang dipesan dengan pembayarannya, lalu kategori yang belum ada vendornya. */
function VendorList({
  categories,
  vendors,
  booked,
  summary,
  markedId,
  onOpen,
  onCompare,
  onAdd,
}: {
  categories: VendorCategory[];
  vendors: Vendor[];
  booked: Vendor[];
  summary: VendorOverview["summary"];
  markedId: string | null;
  onOpen: (vendor: Vendor) => void;
  onCompare: (categoryId: string) => void;
  onAdd: (categoryId?: string) => void;
}) {
  const bookedCategories = new Set(booked.map((v) => v.categoryId));
  const unbooked = categories.filter((category) => !bookedCategories.has(category.id));
  return (
    <>
      {booked.length > 0 && (
        <>
          <div className={cn(SHEET, "p-5 md:hidden")}>
            <Money
              label="Sisa bayar vendor"
              price={summary.contractTotal}
              paid={summary.paidTotal}
              remaining={summary.remaining}
            />
          </div>
          <BookedList
            vendors={booked}
            summary={summary}
            categoryName={new Map(categories.map((c) => [c.id, c.name]))}
            markedId={markedId}
            onOpen={onOpen}
          />
        </>
      )}
      {unbooked.length > 0 && (
        <Panel title="Belum dipesan">
          <FlatList>
            {unbooked.map((category) => {
              const candidates = vendors.filter((v) => v.categoryId === category.id);
              return (
                <FlatRow
                  key={category.id}
                  title={category.name}
                  end={
                    <span className="font-normal text-muted-foreground">
                      {candidatesText(candidates)}
                    </span>
                  }
                  onClick={() =>
                    candidates.length > 0 ? onCompare(category.id) : onAdd(category.id)
                  }
                  className="min-h-12.5"
                />
              );
            })}
          </FlatList>
        </Panel>
      )}
    </>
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
        <ul>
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
    <ul>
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

/** Harga, pembayaran, dan data satu vendor; "Catat bayar" di dasar. */
function VendorDetail({
  vendor,
  category,
  busy,
  onClose,
  onSelect,
  onEdit,
  onPay,
  onCompare,
  onDelete,
}: {
  vendor: Vendor;
  category: string;
  busy: boolean;
  /** Ada kandidat lain di kategori yang sama. */
  onCompare?: () => void;
  onClose: () => void;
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
  const paid = vendor.paymentStatus === "lunas";
  const late = vendor.dueState === "terlambat";

  return (
    <DetailPanel
      open
      onClose={onClose}
      title={vendor.name}
      note={category}
      onEdit={onEdit}
      more={[
        onCompare !== undefined && {
          label: "Bandingkan",
          icon: <Columns2 />,
          onSelect: onCompare,
        },
        vendor.isSelected && {
          label: "Batalkan pilihan",
          icon: <X />,
          disabled: busy,
          onSelect: () => onSelect(false),
        },
        { label: "Hapus vendor", icon: <Trash2 />, onSelect: onDelete },
      ]}
      footer={
        <>
          {vendor.phone && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="xl" className="text-[0.9375rem]" asChild>
                <a
                  href={whatsappUrl(vendor.phone, "")}
                  target="_blank"
                  rel="noopener"
                  aria-label={`WhatsApp ${formatPhone(vendor.phone)}`}
                >
                  <MessageCircle aria-hidden />
                  WhatsApp
                </a>
              </Button>
              <Button variant="outline" size="xl" className="text-[0.9375rem]" asChild>
                <a href={`tel:+${vendor.phone}`}>
                  <Phone aria-hidden />
                  Telepon
                </a>
              </Button>
            </div>
          )}
          {vendor.isSelected ? (
            <Button size="xl" variant={paid ? "outline" : "default"} onClick={() => onPay(null)}>
              Catat bayar
            </Button>
          ) : (
            <Button size="xl" disabled={busy} onClick={() => onSelect(true)}>
              Pilih vendor ini
            </Button>
          )}
        </>
      }
    >
      {vendor.isSelected ? (
        <Money
          label="Sisa"
          price={vendor.price}
          paid={vendor.paidTotal}
          remaining={vendor.remaining}
        />
      ) : (
        <DetailRows
          rows={[
            ["Harga", priceText(vendor)],
            ["Dibayar", vendor.paidTotal > 0 && formatRupiah(vendor.paidTotal)],
          ]}
        />
      )}

      {(vendor.isSelected || vendor.payments.length > 0) && (
        <DetailGroup title="Pembayaran">
          <DetailRows
            rows={[
              [
                "Batas pelunasan",
                vendor.dueOn && (
                  <span className={cn(late && "font-semibold text-destructive")}>
                    {formatDay(vendor.dueOn)}
                  </span>
                ),
              ],
            ]}
          />
          {vendor.payments.length === 0 ? (
            <p className="py-1.5 text-[0.9375rem] text-muted-foreground">Belum ada pembayaran</p>
          ) : (
            <ul>
              {vendor.payments.map((payment) => (
                <li key={payment.id} className="flex min-h-14 items-center gap-3">
                  {payment.proof && (
                    <a
                      href={payment.proof.large}
                      target="_blank"
                      rel="noopener"
                      className="size-11 shrink-0 overflow-hidden rounded-[0.75rem]"
                      aria-label="Lihat bukti bayar"
                    >
                      <img src={payment.proof.thumb} alt="" className="size-full object-cover" />
                    </a>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.9375rem] font-semibold">
                      {VENDOR_PAYMENT_KIND_LABEL[payment.kind]}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {[formatDay(payment.paidOn), payment.note].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <span className="shrink-0 text-[0.9375rem] font-medium text-leaf tabular-nums">
                    {formatRupiah(payment.amount)}
                  </span>
                  <span className="-me-2.5 shrink-0">
                    <DataTableRowActions
                      actions={[
                        {
                          label: payment.proof ? "Ubah" : "Ubah, tambah bukti",
                          icon: <Pencil />,
                          onSelect: () => onPay(payment),
                        },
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
                  </span>
                </li>
              ))}
            </ul>
          )}
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
        </DetailGroup>
      )}

      {(vendor.arrivalTime || vendor.picName || vendor.picPhone) && (
        <DetailGroup title="Hari-H">
          <DetailRows
            rows={[
              ["Datang", vendor.arrivalTime && `${vendor.arrivalTime} WIB`],
              ["Penanggung jawab", vendor.picName],
              [
                "No. HP",
                vendor.picPhone && (
                  <ExternalLink href={whatsappUrl(vendor.picPhone, "")}>
                    {formatPhone(vendor.picPhone)}
                  </ExternalLink>
                ),
              ],
            ]}
          />
        </DetailGroup>
      )}

      {(vendor.contactPerson || vendor.instagram || vendor.address || vendor.note) && (
        <DetailGroup title="Kontak">
          <DetailRows
            rows={[
              ["Nama", vendor.contactPerson],
              [
                "Instagram",
                vendor.instagram && (
                  <ExternalLink href={instagramDmUrl(vendor.instagram)}>
                    @{vendor.instagram}
                  </ExternalLink>
                ),
              ],
              ["Alamat", vendor.address],
              [
                "Catatan",
                vendor.note && <span className="whitespace-pre-wrap">{vendor.note}</span>,
              ],
            ]}
          />
        </DetailGroup>
      )}

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title="Hapus pembayaran?">
        {deleting && (
          <>
            <p className="text-base text-muted-foreground">
              {VENDOR_PAYMENT_KIND_LABEL[deleting.kind]} {formatRupiah(deleting.amount)} tanggal{" "}
              {formatDay(deleting.paidOn)}
              {deleting.proof && ", beserta foto buktinya"}.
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
                Hapus
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </DetailPanel>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="underline underline-offset-4">
      {children}
    </a>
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
  /** Id vendor yang baru ditambahkan, supaya rinciannya langsung terbuka. */
  onDone: (addedId?: string) => void;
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
    onSuccess: async (result) => {
      await refresh("vendors");
      onDone(vendor ? undefined : result.vendor.id);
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
        {(id) => <MoneyInput id={id} value={price} onValueChange={setPrice} />}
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
                className="min-h-20"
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
      <FormFooter onCancel={() => onDone()} pending={save.isPending} />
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
      <Segmented
        label="Jenis"
        options={VENDOR_PAYMENT_KINDS.map((value) => ({
          value,
          label: VENDOR_PAYMENT_KIND_LABEL[value],
        }))}
        value={kind}
        onChange={chooseKind}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nominal" required error={submitted ? amountError : null}>
          {(id) => <MoneyInput id={id} autoFocus value={amount} onValueChange={setAmount} />}
        </Field>
        <Field label="Tanggal">
          {(id) => (
            <Input id={id} type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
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
          />
        )}
      </Field>
      <ImageField label="Foto bukti" value={proof} onChange={setProof} />

      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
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
      <ul>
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
                  <p className="text-[0.9375rem] text-muted-foreground">
                    {count(category.id)} vendor
                  </p>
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
        />
        <Button type="submit" disabled={create.isPending}>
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

function DeleteVendorDialog({
  vendor,
  onClose,
  onDeleted,
}: {
  vendor: Vendor | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.vendors.remove(id),
    meta: { toast: "Vendor dihapus" },
    onSuccess: async () => {
      onDeleted();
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
