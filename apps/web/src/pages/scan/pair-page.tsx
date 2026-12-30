import { useNavigate } from "@tanstack/react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { AuthCard, AuthLink, AuthShell } from "@/components/device/auth-shell";
import { BigButton } from "@/components/device/controls";
import { PairForm } from "@/components/device/pair-form";
import { Alert } from "@/components/kit/alert";
import { useDocumentTitle } from "@/lib/document-title";
import { requestPersistentStorage } from "../../lib/booth/db.js";
import { getMeta, pendingCount, releaseDevice, repairDevice } from "../../lib/scan/db.js";
import { deviceApi } from "../../lib/scan/device-api.js";
import { syncEngine } from "../../lib/scan/sync.js";

export function PairPage() {
  useDocumentTitle("Pasang scanner");
  const navigate = useNavigate();
  const device = useLiveQuery(async () => {
    const [auth, revoked, pending] = await Promise.all([
      getMeta("auth"),
      getMeta("revoked"),
      pendingCount(),
    ]);
    return { auth, revoked: !!revoked, pending };
  }, []);
  // Perangkat yang dicabut harus tetap bisa diberi kode baru: melepasnya ditolak selama ada
  // check-in yang belum terkirim, sedangkan memasangkan ulang justru mengirimkannya.
  const auth = device?.revoked ? undefined : device?.auth;

  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function pair(code: string) {
    const result = await deviceApi.pair(code);
    // Check-in yang belum terkirim (mis. karena perangkat lama dicabut) tetap disimpan.
    await repairDevice({
      token: result.token,
      deviceId: result.deviceId,
      deviceName: result.deviceName,
    });
    // Tidak ditunggu, seperti di meja buwuh: peramban boleh bertanya dulu.
    void requestPersistentStorage();
    syncEngine.clearAuthFlags();
    await syncEngine.start();
    await syncEngine.syncNow();
    await navigate({ to: "/scan", replace: true });
  }

  async function release() {
    try {
      await releaseDevice();
      syncEngine.clearAuthFlags();
      setConfirming(false);
      setError(null);
    } catch (err) {
      setConfirming(false);
      setError(err instanceof Error ? err.message : "Gagal melepas perangkat");
    }
  }

  if (!auth) {
    const waiting =
      device && device.pending > 0
        ? ` ${device.pending} check-in yang belum terkirim tetap aman dan ikut terkirim setelah dipasangkan.`
        : "";
    return (
      <AuthShell>
        <PairForm
          title="Pasang scanner"
          notice={
            device?.revoked ? `Perangkat ini dicabut admin. Minta kode baru.${waiting}` : undefined
          }
          onPair={pair}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard className="grid gap-3">
        <div className="mb-1">
          <h1 className="text-2xl font-bold">Perangkat sudah terpasang</h1>
          <p className="text-base text-muted-foreground">{auth.deviceName}</p>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        {confirming ? (
          <>
            <p className="text-base">
              Data tamu dan riwayat di perangkat ini akan dihapus, dan perangkat harus dipasangkan
              ulang dengan kode baru.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <BigButton tone="outline" onClick={() => setConfirming(false)}>
                Batal
              </BigButton>
              <BigButton tone="danger" onClick={() => void release()}>
                Ya, lepas
              </BigButton>
            </div>
          </>
        ) : (
          <>
            <BigButton onClick={() => void navigate({ to: "/scan" })}>Buka scanner</BigButton>
            <BigButton tone="danger" onClick={() => setConfirming(true)}>
              Lepas perangkat ini
            </BigButton>
          </>
        )}
      </AuthCard>
      <AuthLink to="/admin/masuk" icon={LogIn}>
        Masuk sebagai admin
      </AuthLink>
    </AuthShell>
  );
}
