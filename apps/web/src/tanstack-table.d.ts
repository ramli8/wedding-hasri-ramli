import "@tanstack/react-query";
import "@tanstack/react-table";

declare module "@tanstack/react-query" {
  interface Register {
    /** Pesan Toaster setelah mutasi berhasil; `false` = tanpa pesan. Bawaan "Tersimpan". */
    mutationMeta: {
      toast?: string | false;
      /** Galatnya tampil sebagai notifikasi; untuk aksi satu ketukan tanpa formulir. */
      errorToast?: boolean;
    };
  }
}

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface TableMeta<TData> {
    /** Mode memilih di HP sedang menyala: dimulai dari menu ⋯, ditutup `SelectDone`. */
    selecting?: boolean;
    setSelecting?: (selecting: boolean) => void;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    className?: string; // apply to both th and td
    tdClassName?: string;
    thClassName?: string;
    /**
     * Peran sel di mode kartu (HP, kelas `table-cards`). Bila kosong ditebak otomatis: kotak
     * centang = select, kolom pertama berjudul = title, kolom terakhir tanpa judul = actions,
     * selebihnya baris "label: nilai". `check` = kotak centang yang selalu tampil di kiri.
     */
    card?: "title" | "select" | "actions" | "field" | "hidden" | "check";
  }
}
