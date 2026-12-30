import { Alert } from "@/components/kit/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

/** Konfirmasi sebelum aksi yang tidak bisa dibatalkan (hapus, lepas HP). */
export function ConfirmDialog({
  open,
  title,
  action,
  destructive,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  action: string;
  destructive?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent aria-describedby={undefined} className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-sans text-2xl font-semibold">{title}</AlertDialogTitle>
        </AlertDialogHeader>
        {error && <Alert tone="error">{error}</Alert>}
        <AlertDialogFooter>
          <AlertDialogCancel className="h-14 rounded-full text-lg">Batal</AlertDialogCancel>
          <AlertDialogAction
            className={cn(
              "h-14 rounded-full text-lg",
              destructive &&
                "bg-destructive text-white hover:bg-destructive/90 dark:text-result-ink",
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
