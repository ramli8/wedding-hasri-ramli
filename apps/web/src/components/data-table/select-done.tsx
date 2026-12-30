import type { Table } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";

/**
 * Kotak centang untuk aksi massal baru muncul setelah "Pilih …" di menu ⋯ halaman ditekan, supaya
 * barisnya tetap lega. Tombol ini menutupnya lagi.
 */
export function SelectDone<TData>({ table }: { table: Table<TData> }) {
  const { selecting, setSelecting } = table.options.meta ?? {};
  if (!selecting || !setSelecting) return null;
  return (
    <Button
      variant="secondary"
      className="max-md:bg-card"
      onClick={() => {
        table.resetRowSelection();
        setSelecting(false);
      }}
    >
      Selesai memilih
    </Button>
  );
}
