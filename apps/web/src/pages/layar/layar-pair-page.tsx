import { useNavigate } from "@tanstack/react-router";
import { AuthShell } from "@/components/device/auth-shell";
import { PairForm } from "@/components/device/pair-form";
import { useDocumentTitle } from "@/lib/document-title";
import { setLayarAuth } from "../../lib/layar.js";
import { deviceApi } from "../../lib/scan/device-api.js";

/** Memasangkan layar sapa/dapur (laptop atau TV pintar) dengan kode pairing dari menu Perangkat. */
export function LayarPairPage() {
  useDocumentTitle("Pasang layar");
  const navigate = useNavigate();

  async function pair(code: string) {
    const result = await deviceApi.pair(code, "layar");
    setLayarAuth({
      token: result.token,
      deviceId: result.deviceId,
      deviceName: result.deviceName,
    });
    await navigate({ to: "/layar", replace: true });
  }

  return (
    <AuthShell>
      <PairForm title="Pasang layar" onPair={pair} />
    </AuthShell>
  );
}
