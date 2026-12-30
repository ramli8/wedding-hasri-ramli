import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useUploading } from "@/components/image-field";
import { Button } from "@/components/kit/button";
import { DialogActions } from "@/components/kit/dialog";
import { SHEET } from "@/components/kit/panel";
import { cn } from "@/lib/utils";

/**
 * Keadaan kosong: ikon, judul, dan satu tombol untuk memulai. `children` (opsional) tampil
 * di bawah tombol sebagai jalan lain yang lebih kecil, mis. tautan impor.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  addLabel,
  onAdd,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  addLabel: string;
  onAdd: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={cn(SHEET, "grid justify-items-center gap-5 px-6 py-16 text-center md:my-auto")}>
      <Icon className="size-6 text-muted-foreground" aria-hidden />
      <div className="max-w-sm space-y-1">
        <p className="text-lg font-semibold">{title}</p>
        {description && <p className="text-base text-muted-foreground">{description}</p>}
      </div>
      <Button onClick={onAdd}>{addLabel}</Button>
      {children}
    </div>
  );
}

/**
 * Tombol Batal dan Simpan di dasar formulir dialog (menempel di dasar lembar di HP). `onDelete`
 * menambah tombol Hapus di kiri untuk daftar yang barisnya tidak punya menu sendiri di HP.
 * Sengaja tanpa "Simpan & tambah lagi": pemilik ingin cukup satu tombol Simpan.
 */
export function FormFooter({
  onCancel,
  pending,
  disabled,
  submitLabel = "Simpan",
  onDelete,
  deleteLabel = "Hapus",
}: {
  onCancel: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  pending: boolean;
  disabled?: boolean;
  submitLabel?: string;
}) {
  const uploading = useUploading();
  return (
    <DialogActions>
      {onDelete && (
        <Button
          variant="ghost"
          onClick={onDelete}
          className="text-destructive hover:text-destructive sm:me-auto"
        >
          {deleteLabel}
        </Button>
      )}
      <Button variant="outline" onClick={onCancel} className="max-md:hidden">
        Batal
      </Button>
      <Button type="submit" disabled={pending || uploading || disabled}>
        {pending ? "Menyimpan…" : uploading ? "Mengunggah…" : submitLabel}
      </Button>
    </DialogActions>
  );
}
