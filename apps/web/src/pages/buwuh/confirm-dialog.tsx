import type { ReactNode } from "react";
import { Alert } from "@/components/kit/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

/** Konfirmasi sebelum aksi yang tidak bisa dibatalkan (hapus, lepas HP, mulai hitungan baru). */
export function ConfirmDialog({
  open,
  title,
  description,
  action,
  destructive,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  action: string;
  destructive?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <Alert tone="error">{error}</Alert>}
        <AlertDialogFooter>
          <AlertDialogCancel className="h-13 rounded-[14px] text-base">Batal</AlertDialogCancel>
          <AlertDialogAction
            className={cn(
              "h-13 rounded-[14px] text-base",
              destructive &&
                "bg-destructive text-white hover:bg-destructive/90 dark:text-[#2e2018]",
            )}
            onClick={(event) => {
              event.preventDefault();
              void onConfirm();
            }}
          >
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
