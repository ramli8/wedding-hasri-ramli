import { Link } from "@tanstack/react-router";
import { Alert } from "@/components/kit/alert";

/** Pesan berisi tautan undangan tidak bisa dikirim sebelum alamat situs diisi. */
export function NoSiteAlert() {
  return (
    <Alert tone="error">
      <p>
        Alamat situs belum diisi, jadi pesan ini belum punya tautan undangan.{" "}
        <Link to="/admin/pengaturan" className="font-medium underline underline-offset-4">
          Isi alamat situs
        </Link>
      </p>
    </Alert>
  );
}
