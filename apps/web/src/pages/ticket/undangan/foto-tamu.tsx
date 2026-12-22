import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GUEST_UPLOAD_MAX, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@wedding/shared";
import { Check, ImagePlus, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { ApiError } from "../../../lib/api.js";
import { publicApi } from "../../../lib/public-api.js";
import { Judul, useUndangan } from "./data.js";
import { useCode } from "./kit.js";

/**
 * Foto dari tamu, tampil mulai hari acara pertama. Berkas dikirim satu per satu dalam ukuran asli,
 * dan hanya mempelai yang melihatnya; di sini tamu hanya melihat foto yang ia kirim sendiri.
 */
const uploadsKey = (code: string) => ["undangan-foto", code];

type Hasil = { terkirim: number; pesan: string | null; ulang: File[] };

export function FotoTamu() {
  const code = useCode();
  const { texts } = useUndangan();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: uploadsKey(code),
    queryFn: () => publicApi.uploads(code),
    enabled: !!code,
  });
  const input = useRef<HTMLInputElement>(null);
  const [proses, setProses] = useState<{ ke: number; dari: number } | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  // Kode salah sudah dijelaskan di bagian konfirmasi kehadiran.
  if (q.isError && q.error instanceof ApiError && q.error.status === 404) return null;
  const items = q.data?.items ?? [];
  const remaining = q.data?.remaining ?? GUEST_UPLOAD_MAX;

  const kirim = async (dipilih: File[]) => {
    const files = dipilih.slice(0, remaining);
    const out: Hasil = { terkirim: 0, pesan: null, ulang: [] };
    if (files.length < dipilih.length) {
      out.pesan = `Paling banyak ${GUEST_UPLOAD_MAX} foto per undangan, jadi hanya ${files.length} foto pertama yang dikirim.`;
    }
    setHasil(null);
    for (const [i, file] of files.entries()) {
      setProses({ ke: i + 1, dari: files.length });
      if (file.size > MAX_UPLOAD_BYTES) {
        out.pesan = `“${file.name}” lebih dari ${MAX_UPLOAD_MB} MB, jadi tidak dikirim.`;
        continue;
      }
      try {
        const sent = await publicApi.sendUpload(code, file);
        out.terkirim += 1;
        qc.setQueryData<typeof q.data>(uploadsKey(code), (old) => ({
          items: [...(old?.items ?? []), sent.item],
          remaining: sent.remaining,
        }));
      } catch (err) {
        out.pesan = err instanceof Error ? err.message : "Foto gagal dikirim";
        // Koneksi putus atau server ramai layak dicoba lagi; berkas yang ditolak tidak.
        if (!(err instanceof ApiError) || err.status === 0 || err.status >= 429) {
          out.ulang.push(file);
        }
      }
    }
    setProses(null);
    setHasil(out);
  };

  const penuh = remaining === 0;
  return (
    <div className="u-ft u-sec u-wrap">
      <header className="u-sec-head c">
        <h2 className="u-h2">
          <Judul text={texts.fotoJudul} />
        </h2>
      </header>
      {texts.fotoPengantar && <p className="u-p u-ft-note">{texts.fotoPengantar}</p>}
      {items.length > 0 && (
        <ul className="u-ft-grid" aria-label="Foto yang sudah Anda kirim">
          {items.map((item, i) => (
            <li key={item.id}>
              <img src={item.thumb} alt={`Kiriman ${i + 1}`} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length > 0) void kirim(files);
        }}
      />
      {!penuh && (
        <button
          type="button"
          className="u-btn"
          disabled={!!proses || q.isPending}
          onClick={() => input.current?.click()}
        >
          <ImagePlus aria-hidden /> {items.length > 0 ? "Tambah foto" : "Pilih foto"}
        </button>
      )}
      <div className="u-ft-state" role="status" aria-live="polite">
        {proses ? (
          <p className="u-rv-state">
            <LoaderCircle className="u-spin" aria-hidden /> Mengirim {proses.ke} dari {proses.dari}.
            Biarkan halaman ini terbuka.
          </p>
        ) : (
          <>
            {hasil && hasil.terkirim > 0 && (
              <p className="u-rv-state">
                <Check aria-hidden /> {hasil.terkirim} foto terkirim. Terima kasih!
              </p>
            )}
            {hasil?.pesan && <p className="u-rv-state err">{hasil.pesan}</p>}
            {penuh && !hasil && (
              <p className="u-rv-state">
                Anda sudah mengirim {GUEST_UPLOAD_MAX} foto. Terima kasih banyak!
              </p>
            )}
          </>
        )}
      </div>
      {!proses && hasil && hasil.ulang.length > 0 && (
        <button type="button" className="u-btn ghost" onClick={() => void kirim(hasil.ulang)}>
          Kirim ulang {hasil.ulang.length} foto
        </button>
      )}
    </div>
  );
}
