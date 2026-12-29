import type { Table } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";

/**
 * Kotak centang untuk aksi massal di HP baru muncul setelah "Pilih …" di menu ⋯ halaman ditekan,
 * supaya tidak memakan tempat di setiap baris. Tombol ini menutupnya lagi. Di layar lebar kotaknya selalu tampil.
 */
export function SelectDone<TData>({ table }: { table: Table<TData> }) {
  const { selecting, setSelecting } = table.options.meta ?? {};
  if (!selecting || !setSelecting) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      className="md:hidden"
      onClick={() => {
        table.resetRowSelection();
        setSelecting(false);
      }}
    >
      Selesai memilih
    </Button>
  );
}
