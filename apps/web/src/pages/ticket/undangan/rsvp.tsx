import { useMutation, useQuery } from "@tanstack/react-query";
import {
  formatEventDate,
  isRsvpClosed,
  RSVP_LABEL,
  RSVP_STATUSES,
  type RsvpStatus,
  type TicketEvent,
  type TicketResponse,
} from "@wedding/shared";
import { Check, Download, LoaderCircle } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { ApiError } from "../../../lib/api.js";
import { publicApi } from "../../../lib/public-api.js";
import { Judul, useUndangan } from "./data.js";
import { Lbl, Qr, useCode } from "./kit.js";

/**
 * RSVP opsi 1 (tiga pilihan + tiket) tersambung ke server. Tanpa tombol kirim: pilihan langsung
 * tersimpan. Tiket QR selalu tampil beserta cara menyimpannya (unduh gambar atau tangkapan layar).
 * Jawaban bisa diubah sampai hari acara; besoknya pilihan diganti jawaban terakhir (baca saja).
 */

const NOTE: Record<RsvpStatus, string> = {
  hadir: "Sampai jumpa di hari bahagia kami.",
  tidak_hadir: "Terima kasih atas doanya.",
  ragu: "Kabari kami bila sudah pasti, ya.",
};

export const ticketQuery = (code: string) => ({
  queryKey: ["undangan-tiket", code],
  queryFn: () => publicApi.ticket(code),
  enabled: !!code,
  retry: (n: number, e: Error) => !(e instanceof ApiError && e.status < 500) && n < 2,
  staleTime: 60_000,
});

function Head() {
  const { texts } = useUndangan();
  return (
    <header className="u-rv-head">
      <h2 className="u-h2">
        <Judul text={texts.rsvpJudul} />
      </h2>
    </header>
  );
}

export function Rsvp() {
  const code = useCode();
  const q = useQuery(ticketQuery(code));
  const t = q.data;
  const event = t?.events.find((e) => e.hasRsvp);

  if (q.isError) {
    const missing = q.error instanceof ApiError && q.error.status === 404;
    return (
      <div className="u-rv1 u-sec u-wrap">
        <Head />
        <p className="u-p u-rv-closed" role="alert">
          {missing
            ? "Kode undangan ini tidak dikenali. Periksa lagi tautan yang Anda terima."
            : q.error.message}
        </p>
      </div>
    );
  }

  return (
    <div className="u-rv1 u-sec u-wrap">
      <Head />
      <div className="u-rv1-grid">
        {t && event ? (
          // `key`: jawaban tersimpan dari server menjadi nilai awal pilihan.
          <Answer key={event.id} code={code} event={event} rombongan={t.guest.isRombongan} />
        ) : (
          <p className="u-p">{t ? "Tunjukkan tiket ini di pintu masuk." : "Memuat…"}</p>
        )}
        <Ticket ticket={t} />
      </div>
    </div>
  );
}

type Saved = { status: RsvpStatus; pax: number };

function Answer({
  code,
  event,
  rombongan,
}: {
  code: string;
  event: TicketEvent;
  rombongan: boolean;
}) {
  const [v, setV] = useState<RsvpStatus | null>(event.rsvp?.status ?? null);
  const [pax, setPax] = useState(event.rsvp && event.rsvp.pax > 0 ? event.rsvp.pax : 1);
  const [saved, setSaved] = useState<Saved | null>(event.rsvp);
  const save = useMutation({
    mutationFn: (x: Saved) =>
      publicApi.rsvp({
        code,
        eventId: event.id,
        status: x.status,
        pax: rombongan && x.status === "hadir" ? x.pax : undefined,
      }),
    onSuccess: ({ rsvp }) => setSaved(rsvp),
    onError: () => {
      // Kembalikan pilihan ke yang terakhir tersimpan.
      setV(saved?.status ?? null);
    },
  });

  const pick = (s: RsvpStatus) => {
    if (save.isPending || (s === v && saved?.status === s)) return;
    setV(s);
    save.mutate({ status: s, pax });
  };

  // Jumlah orang (tamu rombongan) disimpan sebentar setelah berhenti mengetuk.
  const savedPax = saved?.status === "hadir" ? saved.pax : null;
  const mutate = save.mutate;
  useEffect(() => {
    if (v !== "hadir" || savedPax === null || savedPax === pax) return;
    const id = setTimeout(() => mutate({ status: "hadir", pax }), 700);
    return () => clearTimeout(id);
  }, [v, pax, savedPax, mutate]);

  const orang = (x: Saved) => (rombongan && x.status === "hadir" ? `, ${x.pax} orang` : "");
  // Spasi tak terputus: tanggal tidak terbelah dua baris di HP.
  const deadline = formatEventDate(event.startsAt).replaceAll(" ", "\u00a0");

  if (isRsvpClosed(event.startsAt)) {
    return (
      <div className="u-rv1-form">
        {saved && (
          <p className="u-rv1-final">
            <Lbl>Jawaban Anda</Lbl>
            <span>
              {RSVP_LABEL[saved.status]}
              {orang(saved)}
            </span>
          </p>
        )}
        <p className="u-p">Konfirmasi kehadiran sudah ditutup {deadline}.</p>
      </div>
    );
  }

  return (
    <div className="u-rv1-form">
      {deadline && <p className="u-p">Mohon dijawab paling lambat {deadline}.</p>}
      <div className="u-rv1-opts" role="radiogroup" aria-label={`Kehadiran di ${event.name}`}>
        {RSVP_STATUSES.map((s) => (
          // biome-ignore lint/a11y/useSemanticElements: tombol besar bergaya kartu, perilaku radio
          <button
            key={s}
            type="button"
            role="radio"
            className={`u-rv1-opt ${v === s ? "on" : ""}`}
            aria-checked={v === s}
            disabled={save.isPending && v !== s}
            onClick={() => pick(s)}
          >
            <span>{RSVP_LABEL[s]}</span>
            <i aria-hidden="true" />
          </button>
        ))}
      </div>

      {rombongan && v === "hadir" && (
        <div className="u-rv-pax">
          <Lbl>Jumlah orang</Lbl>
          <div className="u-rv-step">
            <button
              type="button"
              aria-label="Kurangi"
              disabled={pax <= 1}
              onClick={() => setPax((n) => Math.max(1, n - 1))}
            >
              −
            </button>
            <output aria-live="polite">{pax}</output>
            <button
              type="button"
              aria-label="Tambah"
              disabled={pax >= 20}
              onClick={() => setPax((n) => Math.min(20, n + 1))}
            >
              +
            </button>
          </div>
        </div>
      )}

      <p className={`u-rv-state ${save.isError ? "err" : ""}`} role="status" aria-live="polite">
        {save.isPending ? (
          <>
            <LoaderCircle className="u-spin" aria-hidden /> Menyimpan…
          </>
        ) : save.isError ? (
          // 409 = sudah ditutup (jam HP tamu tertinggal); mengetuk lagi tidak menolong.
          save.error instanceof ApiError && save.error.status === 409 ? (
            `${save.error.message}.`
          ) : (
            `Belum tersimpan: ${save.error.message}. Coba ketuk lagi.`
          )
        ) : saved && v === saved.status ? (
          <>
            <Check aria-hidden /> Tersimpan: {RSVP_LABEL[saved.status]}
            {orang(saved)}. {NOTE[saved.status]}
            {deadline && " Bisa diubah sampai hari acara."}
          </>
        ) : (
          `Pilih salah satu, jawaban langsung tersimpan dan bisa diubah ${deadline ? "sampai hari acara" : "kapan saja"}.`
        )}
      </p>
    </div>
  );
}

/** Gambar tiket untuk diunduh: krem, tanggal acara, nama mempelai, nama tamu, QR besar, kode. */
async function ticketImage(code: string, guest: string, names: string, date: string) {
  const W = 1080;
  const H = 1440;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) throw new Error("Peramban tidak bisa membuat gambar");
  await document.fonts?.ready;
  const serif = '"EB Garamond Variable", "Times New Roman", serif';
  const sans = '"Albert Sans Variable", system-ui, sans-serif';
  g.fillStyle = "#f3ede3";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#faf6ef";
  g.beginPath();
  g.roundRect(90, 90, W - 180, H - 180, 48);
  g.fill();
  g.textAlign = "center";
  g.fillStyle = "#6a5d4f";
  g.font = `500 30px ${sans}`;
  g.fillText(["E-TIKET", date.toUpperCase()].filter(Boolean).join(" · "), W / 2, 200);
  g.fillStyle = "#2b2520";
  g.font = `400 84px ${serif}`;
  g.fillText(names, W / 2, 310);
  const qr = new Image();
  qr.src = await QRCode.toDataURL(code, {
    width: 640,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#2b2520", light: "#ffffff" },
  });
  await qr.decode();
  g.drawImage(qr, (W - 640) / 2, 390, 640, 640);
  g.font = `400 56px ${serif}`;
  g.fillText(guest, W / 2, 1120, W - 240);
  g.fillStyle = "#6a5d4f";
  g.font = `500 34px ${sans}`;
  g.fillText(`KODE ${code}`, W / 2, 1190);
  g.font = `400 30px ${sans}`;
  g.fillText("Tunjukkan di pintu masuk", W / 2, 1260);
  return c.toDataURL("image/png");
}

function Ticket({ ticket }: { ticket: TicketResponse | undefined }) {
  const guest = ticket?.guest;
  // Tiket dipakai di pintu, jadi tanggalnya mengikuti acara yang memakai check-in QR.
  const date = formatEventDate(
    (ticket?.events.find((e) => e.checkinEnabled) ?? ticket?.events[0])?.startsAt ?? null,
  );
  const code = useCode();
  const { names } = useUndangan();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const download = async () => {
    if (!guest) return;
    setBusy(true);
    setErr(null);
    try {
      const a = document.createElement("a");
      a.href = await ticketImage(guest.code, guest.displayName, names, date);
      a.download = `tiket-${guest.code}.png`;
      a.click();
    } catch {
      setErr("Gagal mengunduh. Silakan tangkap layar tiket ini saja.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="u-rv-ticket">
      <div className="u-rv-tt">
        <Lbl>E-tiket</Lbl>
        <Lbl>{guest?.code ?? code}</Lbl>
      </div>
      <div className="u-rv-qr">
        <Qr code={guest?.code ?? code} />
      </div>
      <b className="u-rv-guest">{guest?.displayName ?? " "}</b>
      <Lbl>Tunjukkan di pintu masuk</Lbl>
      <div className="u-rv-save">
        <p>Simpan tiket ini: unduh gambarnya atau tangkap layar (screenshot) bagian ini.</p>
        <button type="button" className="u-btn" onClick={download} disabled={!guest || busy}>
          <Download aria-hidden /> {busy ? "Menyiapkan…" : "Unduh tiket"}
        </button>
        {err && (
          <p className="u-rv-state err" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}
