import { MAX_BUWUH_AMOUNT } from "@wedding/shared";
import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

const grouped = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/**
 * Pecahan rupiah dari yang terbesar (dua kolom, sesuai urutan yang diminta pemilik). Isi amplop di
 * desa selalu kelipatan pecahan ini, jadi tidak ada papan angka: petugas cukup mengetuk lembar demi
 * lembar. Warnanya warna utama uang TE 2022, hanya di gambar lembar kecil; tombolnya putih supaya
 * senada dengan kartu lain (tombol bergradasi warna uang ditolak pemilik).
 */
const BANKNOTES = [
  { value: 100_000, color: "#c4445a" },
  { value: 50_000, color: "#2f7bb5" },
  { value: 20_000, color: "#2f9a5c" },
  { value: 10_000, color: "#7a62b3" },
  { value: 5_000, color: "#b8763a" },
  { value: 2_000, color: "#7b8794" },
  { value: 1_000, color: "#a9a23a" },
  { value: 500, color: "#a0a6ad" },
] as const;

/** Jumlah uang dan lembar yang sudah diketuk, berurutan supaya ketukan terakhir bisa dihapus. */
export type Money = { amount: number; taps: number[] };
export const NO_MONEY: Money = { amount: 0, taps: [] };

/** Jumlah uang sejauh ini, dengan tombol hapus satu ketukan di sampingnya. */
export function MoneyTotal({
  money,
  onChange,
}: {
  money: Money;
  onChange: (money: Money) => void;
}) {
  const { amount, taps } = money;
  const last = taps.at(-1);
  const text = grouped.format(amount);
  return (
    <div className="flex h-20 shrink-0 items-center gap-2 rounded-2xl bg-card ps-4 pe-3 short:h-14 short:pe-1.5">
      <span className="text-xl font-semibold text-muted-foreground">Rp</span>
      <output
        aria-live="polite"
        aria-label="Jumlah uang"
        className={cn(
          "min-w-0 flex-1 font-bold tracking-tight whitespace-nowrap tabular-nums",
          // Puluhan juta tetap muat di samping tombol hapus pada HP selebar 360px.
          text.length <= 9 ? "text-[2.5rem] short:text-3xl" : "text-[1.75rem]",
          !amount && "text-input",
        )}
      >
        {text}
      </output>
      <button
        type="button"
        aria-label={
          last ? `Hapus ketukan terakhir, ${grouped.format(last)}` : "Hapus ketukan terakhir"
        }
        disabled={last === undefined}
        onClick={() =>
          last !== undefined && onChange({ amount: amount - last, taps: taps.slice(0, -1) })
        }
        className="press grid h-14 w-16 short:h-11 shrink-0 place-items-center rounded-[14px] border-[1.5px] border-input bg-card active:bg-accent disabled:opacity-40"
      >
        <Delete className="size-7" aria-hidden />
      </button>
    </div>
  );
}

/** Gambar kecil pecahannya: lembar uang, atau koin untuk 500. */
function NoteIcon({ value, color, big }: { value: number; color: string; big: boolean }) {
  if (value === 500) {
    return (
      <svg viewBox="0 0 36 36" className="size-7 compact:size-5" aria-hidden>
        <circle cx="18" cy="18" r="18" fill={color} />
        <circle
          cx="18"
          cy="18"
          r="13"
          fill="none"
          stroke="#fff"
          strokeOpacity=".6"
          strokeWidth="2"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 64 36"
      className={big ? "h-11 w-auto compact:h-8 short:h-5" : "h-7 w-auto compact:h-5"}
      aria-hidden
    >
      <rect width="64" height="36" rx="5" fill={color} />
      <rect
        x="4"
        y="4"
        width="56"
        height="28"
        rx="2.5"
        fill="none"
        stroke="#fff"
        strokeOpacity=".5"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="18" r="8" fill="#fff" fillOpacity=".9" />
    </svg>
  );
}

/**
 * Tombol pecahan ala kasir, memenuhi sisa layar supaya mudah diketuk. Empat pecahan yang paling
 * sering ada di amplop lebih tinggi. Pecahan yang sudah diketuk menampilkan berapa lembar, untuk
 * dicocokkan dengan isi amplop.
 */
export function MoneyPad({ money, onChange }: { money: Money; onChange: (money: Money) => void }) {
  const { amount, taps } = money;
  // Saat mengubah catatan lama, lembarannya tidak diketahui (hanya jumlahnya yang disimpan):
  // hitungan hanya ditampilkan bila benar-benar menjelaskan seluruh jumlah.
  const known = taps.reduce((sum, value) => sum + value, 0) === amount;

  return (
    <div className="grid max-h-[42rem] flex-1 grid-cols-2 grid-rows-[repeat(2,minmax(5.5rem,1.55fr))_repeat(2,minmax(4rem,1fr))] gap-2.5 short:grid-cols-4 short:grid-rows-none short:auto-rows-[minmax(4.25rem,1fr)] short:gap-2">
      {BANKNOTES.map(({ value, color }) => {
        const big = value >= 10_000;
        const count = known ? taps.filter((tap) => tap === value).length : 0;
        return (
          <button
            key={value}
            type="button"
            onClick={() => {
              if (amount + value > MAX_BUWUH_AMOUNT) return;
              onChange({ amount: amount + value, taps: [...taps, value] });
            }}
            aria-label={`Tambah ${grouped.format(value)} rupiah${count > 0 ? `, sudah ${count}` : ""}`}
            className={cn(
              "press relative flex min-w-0 flex-col items-start justify-between rounded-2xl border-2 bg-card active:bg-accent",
              big
                ? "p-3.5 compact:p-3 short:px-3 short:py-2"
                : "px-3.5 py-3 compact:px-3 compact:py-2",
              count > 0 ? "border-primary" : "border-transparent",
            )}
          >
            <NoteIcon value={value} color={color} big={big} />
            <span
              className={cn(
                "leading-none font-bold tracking-tight tabular-nums",
                big
                  ? "text-[1.875rem] compact:text-[1.625rem] short:text-2xl"
                  : "text-[1.375rem] compact:text-xl",
                "compact:leading-none",
              )}
            >
              {grouped.format(value)}
            </span>
            {count > 0 && (
              <span className="absolute top-2.5 right-2.5 grid h-8 min-w-8 place-items-center rounded-full bg-primary px-2.5 text-base font-bold text-primary-foreground compact:top-2 compact:right-2 compact:h-7">
                {count}×
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
