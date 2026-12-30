import type { BuwuhItem } from "@wedding/shared";
import { Check } from "lucide-react";
import { useEffect } from "react";
import { COLUMN, DEVICE_CARD, DeviceScreen } from "@/components/device/screen";
import { cn } from "@/lib/utils";
import { formatItem } from "./goods.js";

/** Sekilas saja supaya tidak menahan pemberi berikutnya; membetulkan lewat Riwayat. */
const NEXT_MS = 1_500;

export type Done = {
  kind: "barang" | "amplop";
  id: string;
  name: string;
  address: string | null;
  items: BuwuhItem[];
};

/** Kartu setelah menyimpan. Ketuk di mana saja, atau tunggu, untuk pemberi berikutnya. */
export function DoneScreen({ done, onNext }: { done: Done; onNext: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onNext, NEXT_MS);
    return () => clearTimeout(timer);
  }, [onNext]);

  const goods = done.kind === "barang";
  return (
    <DeviceScreen surface="ground" className="justify-center">
      <button type="button" aria-label="Lanjut" onClick={onNext} className="absolute inset-0" />
      <div
        className={cn(
          COLUMN,
          DEVICE_CARD,
          "pointer-events-none relative flex max-h-[calc(100%-3rem)] min-h-80 flex-col p-5 pt-14 text-center animate-in fade-in slide-in-from-bottom-4 duration-200 compact:min-h-64",
        )}
      >
        <span className="absolute inset-x-0 -top-9 mx-auto grid size-19 place-items-center rounded-full bg-ok text-white">
          <Check className="size-10" strokeWidth={3} aria-hidden />
        </span>
        <div role="status" className="flex min-h-0 flex-1 flex-col">
          <p className="shrink-0 text-xl font-semibold">
            {goods ? "Tersimpan" : "Amplop diterima"}
          </p>
          <div className="my-auto min-h-0 overflow-hidden py-5">
            <p className="text-[2.375rem] leading-[1.15] font-bold tracking-[-0.032em] text-balance wrap-anywhere compact:text-3xl">
              {done.name}
            </p>
            {done.address && (
              <p className="pt-1 text-lg font-medium text-muted-foreground">{done.address}</p>
            )}
            {goods && (
              <ul className="pt-4 text-[1.375rem] leading-[1.42] font-semibold compact:pt-2 compact:text-xl">
                {done.items.map((item) => (
                  <li key={item.name}>{formatItem(item)}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </DeviceScreen>
  );
}
