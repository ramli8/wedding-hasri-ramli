import { useNavigate } from "@tanstack/react-router";
import { AuthShell } from "@/components/device/auth-shell";
import { PairForm } from "@/components/device/pair-form";
import { useDocumentTitle } from "@/lib/document-title";
import { requestPersistentStorage } from "../../lib/booth/db.js";
import { pairBuwuh } from "../../lib/buwuh/db.js";
import { syncBuwuh } from "../../lib/buwuh/sync.js";
import { deviceApi } from "../../lib/scan/device-api.js";

/** Memasangkan HP meja buwuh dengan kode pairing dari menu Perangkat (sekali, saat online). */
export function BuwuhPairPage() {
  useDocumentTitle("Pasang meja buwuh");
  const navigate = useNavigate();

  async function pair(code: string) {
    const result = await deviceApi.pair(code, "buwuh");
    // Catatan lama di HP ini tetap disimpan dan ikut terkirim dengan token baru.
    await pairBuwuh({
      token: result.token,
      deviceId: result.deviceId,
      deviceName: result.deviceName,
    });
    // Tidak ditunggu: Firefox meminta izin dulu, dan halaman tidak boleh tertahan karenanya.
    void requestPersistentStorage();
    await syncBuwuh();
    await navigate({ to: "/buwuh" });
  }

  return (
    <AuthShell>
      <PairForm title="Pasang meja buwuh" onPair={pair} />
    </AuthShell>
  );
}
