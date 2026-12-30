import { useIsMutating, useMutation } from "@tanstack/react-query";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, type MediaRef } from "@wedding/shared";
import { ImagePlus } from "lucide-react";
import { useContext, useId, useRef, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { DialogDirtyContext } from "@/components/kit/dialog";
import { useFileDrop } from "@/components/kit/file-drop";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { adminApi } from "../lib/admin-api.js";

/**
 * Pesan galat bila berkas melebihi batas unggah server, supaya admin tidak menunggu unggahan besar
 * yang pasti ditolak. Ukuran foto tidak diubah di peramban (kebijakan nyaris tanpa kompresi).
 */
export function uploadSizeError(file: File): string | null {
  if (file.size <= MAX_UPLOAD_BYTES) return null;
  const mb = (file.size / (1024 * 1024)).toFixed(1).replace(".", ",");
  return `“${file.name}” berukuran ${mb} MB, melebihi batas ${MAX_UPLOAD_MB} MB. Pilih foto lain atau ekspor ulang dengan ukuran lebih kecil.`;
}

const ACCEPT = "image/jpeg,image/png,image/webp";
const UPLOAD_KEY = ["unggah-foto"];

/** Masih ada foto formulir yang diunggah: Simpan menunggu, supaya fotonya tidak tertinggal. */
export const useUploading = () => useIsMutating({ mutationKey: UPLOAD_KEY }) > 0;

/**
 * Pilih, atau jatuhkan dari komputer, lalu unggah satu foto. Berkas dikirim langsung ke server dengan resolusi asli; yang
 * disimpan di formulir hanya rujukan gambarnya. Gambar yang diunggah tetapi tidak disimpan
 * disapu server nanti, jadi membatalkan formulir tidak meninggalkan sampah.
 */
export function ImageField({
  label,
  value,
  onChange,
  recommendation,
}: {
  label: string;
  /** Saran ukuran dan rasio untuk tempat foto ini ditampilkan, mis. "Potret 4:5, 1600 × 2000 px". */
  recommendation?: string;
  value: MediaRef | null;
  onChange: (value: MediaRef | null) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const markDirty = useContext(DialogDirtyContext);
  const change = (next: MediaRef | null) => {
    markDirty();
    onChange(next);
  };

  const upload = useMutation({
    mutationKey: UPLOAD_KEY,
    mutationFn: (file: File) => adminApi.media.upload(file),
    // Foto baru terpakai setelah formulirnya disimpan, jadi jangan beri tanda "Tersimpan" di sini.
    meta: { toast: false },
    onSuccess: ({ media }) => change(media),
  });

  function onFile(file: File) {
    const sizeError = uploadSizeError(file);
    setRejected(sizeError);
    upload.reset();
    if (!sizeError) upload.mutate(file);
  }
  const { over, drop } = useFileDrop({
    accept: ACCEPT,
    disabled: upload.isPending,
    onFiles: ([file]) => file && onFile(file),
    onReject: () => setRejected("Pilih foto JPG, PNG, atau WebP."),
  });

  return (
    <div data-field data-pick-file className="grid gap-2">
      <div
        {...drop}
        className={cn(
          "-m-2 flex items-center gap-4 rounded-2xl p-2",
          over && "bg-accent ring-2 ring-primary",
        )}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => input.current?.click()}
          disabled={upload.isPending}
          className="grid h-26 w-21 shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted text-muted-foreground"
        >
          {value ? (
            <img src={value.thumb} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-6" />
          )}
        </button>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor={id}>{label}</Label>
          <input
            ref={input}
            id={id}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onFile(file);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => input.current?.click()}
              disabled={upload.isPending}
            >
              {upload.isPending ? "Mengunggah…" : value ? "Ganti foto" : "Pilih foto"}
            </Button>
            {value && !upload.isPending && (
              <Button
                variant="ghost"
                className="text-muted-foreground"
                aria-label={`Hapus ${label.toLowerCase()}`}
                onClick={() => change(null)}
              >
                Hapus
              </Button>
            )}
            {!value && !upload.isPending && (
              <span className="text-sm text-muted-foreground max-md:hidden">
                atau seret ke sini
              </span>
            )}
          </div>
          {recommendation && <p className="text-sm text-muted-foreground">{recommendation}</p>}
        </div>
      </div>
      {rejected && <Alert tone="error">{rejected}</Alert>}
      {upload.error && <Alert tone="error">{upload.error.message}</Alert>}
    </div>
  );
}
