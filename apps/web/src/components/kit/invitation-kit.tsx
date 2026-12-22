import { type LucideIcon, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/kit/button";
import { DialogActions } from "@/components/kit/dialog";
import { Card } from "@/components/ui/card";

/**
 * Baris atas halaman daftar: ringkasan di kiri, tombol tambah di kanan. `empty`: daftar masih
 * kosong, jadi tombolnya disembunyikan (EmptyState di bawahnya sudah punya tombol tambah sendiri).
 */
export function Toolbar({
  summary,
  addLabel,
  onAdd,
  disabled,
  empty,
  children,
}: {
  summary: ReactNode;
  addLabel: string;
  onAdd: () => void;
  disabled?: boolean;
  empty?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm font-medium">{summary}</p>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {!empty && (
          <Button onClick={onAdd} disabled={disabled}>
            {addLabel}
            <Plus aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}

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
    <Card className="items-center px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted">
        <Icon className="size-6" aria-hidden />
      </span>
      <div className="max-w-sm space-y-1">
        <p className="font-semibold">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <Button onClick={onAdd}>
        {addLabel}
        <Plus aria-hidden />
      </Button>
      {children}
    </Card>
  );
}

/**
 * Tombol Batal dan Simpan di dasar formulir dialog (bertumpuk di HP, menempel di dasar lembar).
 * Sengaja tanpa "Simpan & tambah lagi": pemilik ingin cukup satu tombol Simpan.
 */
export function FormFooter({
  onCancel,
  pending,
  disabled,
  submitLabel = "Simpan",
}: {
  onCancel: () => void;
  pending: boolean;
  disabled?: boolean;
  submitLabel?: string;
}) {
  return (
    <DialogActions>
      <Button variant="outline" onClick={onCancel}>
        Batal
      </Button>
      <Button type="submit" disabled={pending || disabled}>
        {pending ? "Menyimpan…" : submitLabel}
      </Button>
    </DialogActions>
  );
}
