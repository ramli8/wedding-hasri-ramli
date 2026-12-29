import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";

/**
 * Lembar dari bawah layar untuk scanner dan meja buwuh (tamu baru, nama pemberi, jumlah barang); di
 * layar lebar menjadi kotak di tengah. Radix Dialog menjaga fokus di dalam lembar dan menutup dengan
 * Esc atau ketuk di luar. Lembarnya naik tepat di atas keyboard sehingga tombol Simpan terlihat.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const { inset, height } = useKeyboardInset();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#1e1510]/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          style={{
            bottom: inset || undefined,
            maxHeight: height ? `${Math.round(height * 0.94)}px` : undefined,
          }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92svh] w-full max-w-lg flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-3xl bg-background px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-2xl outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom md:inset-y-0 md:my-auto md:h-fit md:rounded-3xl"
        >
          <div className="flex items-center justify-between gap-3">
            <DialogPrimitive.Title className="min-w-0 text-2xl font-bold">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Tutup"
              className="press grid size-11 shrink-0 place-items-center rounded-xl bg-accent"
            >
              <X className="size-5" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
