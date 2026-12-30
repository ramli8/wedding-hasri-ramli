import { useMutation, useQuery } from "@tanstack/react-query";
import { type BuwuhCatalogItem, DEFAULT_BUWUH_CATALOG } from "@wedding/shared";
import { Plus, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { FormFooter } from "@/components/kit/invitation-kit";
import { ReorderButtons } from "@/components/kit/reorder-buttons";
import { Input } from "@/components/ui/input";
import { adminApi } from "../../lib/admin-api.js";
import { buwuhCatalogQuery, useRefresh } from "../../lib/queries.js";

/** Mengatur tombol barang di HP meja: nama, satuan bawaan, dan urutan. */
export function CatalogForm({ onDone }: { onDone: () => void }) {
  const refresh = useRefresh();
  const catalog = useQuery(buwuhCatalogQuery);
  const [rows, setRows] = useState<BuwuhCatalogItem[] | null>(null);
  const current = rows ?? catalog.data?.items ?? null;

  const save = useMutation({
    mutationFn: (items: BuwuhCatalogItem[]) => adminApi.buwuh.saveCatalog({ items }),
    meta: { toast: "Daftar barang disimpan" },
    onSuccess: async () => {
      await refresh("buwuh");
      onDone();
    },
  });

  if (!current) return <p className="text-muted-foreground">Memuat…</p>;

  const update = (index: number, patch: Partial<BuwuhCatalogItem>) =>
    setRows(current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const move = (index: number, delta: -1 | 1) => {
    const next = [...current];
    const [row] = next.splice(index, 1);
    if (row) next.splice(index + delta, 0, row);
    setRows(next);
  };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate(
      (current ?? [])
        .map((row) => ({ name: row.name.trim(), unit: row.unit.trim() }))
        .filter((row) => row.name),
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2">
        {current.map((row, index) => (
          // Urutan bisa berubah; indeks cukup karena isian tidak menyimpan keadaan sendiri.
          // biome-ignore lint/suspicious/noArrayIndexKey: baris tanpa id
          <li key={index} className="flex items-center gap-2">
            <ReorderButtons index={index} count={current.length} onMove={move} />
            <Input
              aria-label={`Nama barang ${index + 1}`}
              placeholder="Nama barang"
              maxLength={60}
              value={row.name}
              onChange={(e) => update(index, { name: e.target.value })}
              className="min-w-0 flex-1"
            />
            <Input
              aria-label={`Satuan barang ${index + 1}`}
              placeholder="Satuan"
              maxLength={20}
              value={row.unit}
              onChange={(e) => update(index, { unit: e.target.value })}
              className="w-24"
            />
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Hapus ${row.name || "baris"}`}
              onClick={() => setRows(current.filter((_, i) => i !== index))}
              className="text-muted-foreground max-md:size-11"
            >
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setRows([...current, { name: "", unit: "" }])}>
          <Plus aria-hidden />
          Tambah barang
        </Button>
        <Button
          variant="ghost"
          onClick={() => setRows([...DEFAULT_BUWUH_CATALOG])}
          className="text-muted-foreground"
        >
          Pakai daftar bawaan
        </Button>
      </div>
      {save.error && <Alert tone="error">{save.error.message}</Alert>}
      <FormFooter onCancel={onDone} pending={save.isPending} />
    </form>
  );
}
