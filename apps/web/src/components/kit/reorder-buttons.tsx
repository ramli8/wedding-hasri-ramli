import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Tombol naik/turun kecil di sisi kiri kartu daftar yang bisa diurutkan. */
export function ReorderButtons({
  index,
  count,
  busy,
  onMove,
  className,
}: {
  index: number;
  count: number;
  busy?: boolean;
  onMove: (index: number, delta: -1 | 1) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-7"
        aria-label="Naikkan"
        onClick={() => onMove(index, -1)}
        disabled={index === 0 || busy}
      >
        <ArrowUp aria-hidden />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-7"
        aria-label="Turunkan"
        onClick={() => onMove(index, 1)}
        disabled={index === count - 1 || busy}
      >
        <ArrowDown aria-hidden />
      </Button>
    </div>
  );
}
