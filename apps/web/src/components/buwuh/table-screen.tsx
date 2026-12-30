import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { COLUMN, DeviceScreen, RoundButton } from "@/components/device/screen";
import { cn } from "@/lib/utils";

/** Satu layar meja buwuh: judul, isi yang boleh digulir, lalu `footer` yang tetap di dasar. */
export function TableScreen({
  title,
  detail,
  onBack,
  footer,
  children,
}: {
  title: string;
  detail?: string;
  onBack: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DeviceScreen surface="ground">
      <header className={cn(COLUMN, "flex h-12 shrink-0 items-center gap-3.5")}>
        <RoundButton icon={ArrowLeft} label="Kembali" onClick={onBack} />
        <span className="grid min-w-0 flex-1">
          <h1 className="truncate text-xl leading-snug font-semibold">{title}</h1>
          {detail && (
            <span className="truncate text-base leading-snug text-muted-foreground">{detail}</span>
          )}
        </span>
      </header>
      <div className="-mx-4 mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 compact:mt-3">
        <div className={cn(COLUMN, "h-full")}>{children}</div>
      </div>
      {footer && <footer className={cn(COLUMN, "flex shrink-0 pt-3")}>{footer}</footer>}
    </DeviceScreen>
  );
}
