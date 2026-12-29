import { PAIRING_CODE_LENGTH } from "@wedding/shared";
import { Loader2, LogIn } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { cn } from "@/lib/utils";
import { AuthCard, AuthLink } from "./auth-shell";
import { BIG_INPUT, BigButton } from "./controls";

/** "k7m2 9qxa" → "K7M2-9QXA" (hanya huruf dan angka, maksimal 8 karakter). */
function formatCode(raw: string) {
  const clean = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, PAIRING_CODE_LENGTH);
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

/**
 * Kode dari tautan/QR di halaman Perangkat admin (`…/pasang?kode=XXXX-XXXX`). Dibaca dari
 * `window.location` karena rute pasang tidak punya `validateSearch`.
 */
const codeFromUrl = () => formatCode(new URLSearchParams(window.location.search).get("kode") ?? "");

/**
 * Isian kode pairing yang sama untuk scanner, meja buwuh, dan layar. `onPair` memasangkan perangkat
 * lalu berpindah halaman; galatnya ditampilkan di sini. Kode dari tautan tetap harus dikirim dengan
 * mengetuk Pasangkan.
 */
export function PairForm({
  title,
  notice,
  onPair,
}: {
  title: string;
  /** Keadaan yang perlu diketahui sebelum memasang (mis. perangkat dicabut). */
  notice?: string;
  onPair: (code: string) => Promise<void>;
}) {
  const [fromLink] = useState(codeFromUrl);
  const [code, setCode] = useState(fromLink);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onPair(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memasangkan perangkat");
      setBusy(false);
    }
  }

  return (
    <>
      <AuthCard>
        <form onSubmit={onSubmit} className="grid gap-3">
          <h1 className="text-2xl font-bold">{title}</h1>
          {notice && <Alert>{notice}</Alert>}
          <label htmlFor="kode-pairing" className="text-base font-semibold">
            Kode pairing
          </label>
          <input
            id="kode-pairing"
            required
            // biome-ignore lint/a11y/noAutofocus: satu-satunya isian; tidak dibuka bila kodenya sudah terisi dari tautan
            autoFocus={!fromLink}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="XXXX-XXXX"
            value={code}
            onChange={(e) => setCode(formatCode(e.target.value))}
            className={cn(
              BIG_INPUT,
              "h-19 px-2 text-center text-[1.75rem] font-bold tracking-[0.1em] uppercase placeholder:font-normal placeholder:opacity-50",
            )}
          />
          {error && <Alert tone="error">{error}</Alert>}
          <BigButton
            type="submit"
            className="mt-1"
            disabled={busy || code.replace("-", "").length < PAIRING_CODE_LENGTH}
          >
            {busy && <Loader2 className="size-5 animate-spin" aria-hidden />}
            {busy ? "Memasangkan…" : "Pasangkan"}
          </BigButton>
        </form>
      </AuthCard>
      <AuthLink to="/admin/masuk" icon={LogIn}>
        Masuk sebagai admin
      </AuthLink>
    </>
  );
}
