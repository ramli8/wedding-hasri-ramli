import { useMutation, useQuery } from "@tanstack/react-query";
import {
  formatEventDate,
  isRsvpClosed,
  RSVP_LABEL,
  RSVP_STATUSES,
  type RsvpStatus,
  rsvpLastDay,
  type TicketEvent,
  type TicketResponse,
} from "@wedding/shared";
import {
  CircleCheck,
  CircleQuestionMark,
  CircleX,
  Download,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import grompol from "../../../assets/batik/grompol.svg";
import { ApiError } from "../../../lib/api.js";
import { publicApi } from "../../../lib/public-api.js";
import { useUndangan } from "./data.js";
import { Kepala, Lbl, Ornamen, Qr, useCode } from "./kit.js";
import { WARNA } from "./warna.js";

/**
 * Konfirmasi kehadiran: tiga pilihan sebaris, lalu tiket. Tanpa tombol kirim: pilihan langsung
 * tersimpan. Tiket QR selalu tampil beserta cara menyimpannya (unduh gambar atau tangkapan layar).
 * Jawaban bisa diubah sampai sehari sebelum acara; setelah itu yang tampil jawaban terakhir (baca saja).
 */

const NOTE: Record<RsvpStatus, string> = {
  hadir: "Sampai jumpa di hari bahagia kami.",
  tidak_hadir: "Terima kasih atas doanya.",
  ragu: "Kabari kami bila sudah pasti.",
};

const IKON: Record<RsvpStatus, LucideIcon> = {
  hadir: CircleCheck,
  tidak_hadir: CircleX,
  ragu: CircleQuestionMark,
};

export const ticketQuery = (code: string) => ({
  queryKey: ["undangan-tiket", code],
  queryFn: () => publicApi.ticket(code),
  enabled: !!code,
  retry: (n: number, e: Error) => !(e instanceof ApiError && e.status < 500) && n < 2,
  staleTime: 60_000,
});

/** Hari terakhir RSVP. Spasi tak terputus: tanggal tidak terbelah dua baris di HP. */
const tenggat = (startsAt: string | null) =>
  formatEventDate(rsvpLastDay(startsAt)).replaceAll(" ", "\u00a0");

function Head({ batas }: { batas?: string }) {
  const { texts } = useUndangan();
  return (
    <Kepala judul={texts.rsvpJudul}>
      {batas && (
        <p className="u-p">
          Mohon dijawab paling{"\u00a0"}lambat {batas}.
        </p>
      )}
    </Kepala>
  );
}

export function Rsvp() {
  const code = useCode();
  const q = useQuery(ticketQuery(code));
  const t = q.data;
  const event = t?.events.find((e) => e.hasRsvp);

  // QR yang sudah tampil tetap tampil walau penyegarannya gagal: tamu memerlukannya di pintu.
  if (q.isError && !q.data) {
    return (
      <div className="u-sec u-wrap">
        <Head />
        <p className="u-p u-rv-closed" role="alert">
          {q.error.message}
        </p>
      </div>
    );
  }

  return (
    <div className="u-sec u-wrap">
      <Head batas={event && !isRsvpClosed(event.startsAt) ? tenggat(event.startsAt) : undefined} />
      <div className="u-rv">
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
  const deadline = tenggat(event.startsAt);

  if (isRsvpClosed(event.startsAt)) {
    return (
      <div className="u-rv-form">
        {saved && (
          <p className="u-kartu u-rv-final">
            <Lbl>Jawaban Anda</Lbl>
            <b>
              {RSVP_LABEL[saved.status]}
              {orang(saved)}
            </b>
          </p>
        )}
        <p className="u-p">Konfirmasi kehadiran sudah ditutup {deadline}.</p>
      </div>
    );
  }

  return (
    <div className="u-rv-form">
      <div
        className="u-kartu u-rv-opts"
        role="radiogroup"
        aria-label={`Kehadiran di ${event.name}`}
      >
        {RSVP_STATUSES.map((s) => {
          const Ikon = IKON[s];
          return (
            // biome-ignore lint/a11y/useSemanticElements: tombol besar berikon, perilaku radio
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={v === s}
              disabled={save.isPending && v !== s}
              onClick={() => pick(s)}
            >
              <Ikon aria-hidden strokeWidth={1.8} />
              {RSVP_LABEL[s]}
            </button>
          );
        })}
      </div>

      {rombongan && v === "hadir" && (
        <div className="u-rv-pax">
          <span>Jumlah orang</span>
          <div className="u-kartu u-rv-step">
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

      <div className="u-rv-state" role="status" aria-live="polite">
        {save.isPending ? (
          <b>
            <LoaderCircle className="u-spin" aria-hidden /> Menyimpan…
          </b>
        ) : save.isError ? (
          <p className="err">
            {/* 409 = sudah ditutup (jam HP tamu tertinggal); mengetuk lagi tidak menolong. */}
            {save.error instanceof ApiError && save.error.status === 409
              ? `${save.error.message}.`
              : `Belum tersimpan: ${save.error.message}. Coba ketuk lagi.`}
          </p>
        ) : saved && v === saved.status ? (
          <>
            <b>
              <CircleCheck aria-hidden /> Tersimpan
            </b>
            <p>
              {rombongan && saved.status === "hadir" ? `${RSVP_LABEL.hadir}${orang(saved)}. ` : ""}
              {NOTE[saved.status]}
              {deadline && <span>Bisa diubah sampai {deadline}.</span>}
            </p>
          </>
        ) : (
          <p>Pilih salah satu. Jawaban langsung tersimpan dan bisa diubah.</p>
        )}
      </div>
    </div>
  );
}

/** Pita batik grompol di tepi atas gambar tiket. Hanya hiasan: bila gagal dimuat, tiket tetap jadi. */
async function pitaGrompol(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const ubin = 100;
  const motif = new Image();
  motif.src = grompol;
  try {
    await motif.decode();
  } catch {
    return;
  }
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, ubin, [48, 48, 0, 0]);
  g.clip();
  g.fillStyle = WARNA.bg;
  g.fillRect(x, y, w, ubin);
  g.globalAlpha = 0.7;
  for (let i = 0; i < w; i += ubin) g.drawImage(motif, x + i, y, ubin, ubin);
  g.restore();
}

/** Gambar tiket untuk diunduh: kartu putih di latar cokelat, pita grompol, tanggal acara, nama mempelai, nama tamu, QR besar, kode. */
async function ticketImage(code: string, guest: string, names: string, date: string) {
  const W = 1080;
  const H = 1440;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) throw new Error("Peramban tidak bisa membuat gambar");
  await document.fonts?.ready;
  const serif = '"Marcellus", "Times New Roman", serif';
  const sans = '"Albert Sans Variable", system-ui, sans-serif';
  g.fillStyle = WARNA.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = WARNA.paper;
  g.beginPath();
  g.roundRect(90, 90, W - 180, H - 180, 48);
  g.fill();
  await pitaGrompol(g, 92, 92, W - 184);
  g.textAlign = "center";
  g.fillStyle = WARNA.mute;
  g.font = `500 30px ${sans}`;
  g.fillText(["E-tiket", date].filter(Boolean).join(" · "), W / 2, 266);
  g.fillStyle = WARNA.ink;
  g.font = `400 84px ${serif}`;
  g.fillText(names, W / 2, 370);
  const qr = new Image();
  qr.src = await QRCode.toDataURL(code, {
    width: 640,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: WARNA.ink, light: WARNA.paper },
  });
  await qr.decode();
  g.drawImage(qr, (W - 640) / 2, 420, 640, 640);
  g.font = `400 56px ${serif}`;
  g.fillText(guest, W / 2, 1140, W - 240);
  g.fillStyle = WARNA.mute;
  g.font = `500 34px ${sans}`;
  g.fillText(`Kode ${code}`, W / 2, 1208);
  g.font = `400 30px ${sans}`;
  g.fillText("Tunjukkan tiket ini di pintu masuk", W / 2, 1276);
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
    <div className="u-kartu u-tk">
      <Ornamen nama="grompol" />
      <Lbl className="u-tk-lbl">E-tiket</Lbl>
      {/* Kode dibacakan ke penerima tamu bila QR tidak terbaca. */}
      <b className="u-tk-kode">{guest?.code ?? code}</b>
      <div className="u-tk-qr">
        <Qr code={guest?.code ?? code} />
      </div>
      <p className="u-tk-tamu">
        <b className={(guest?.displayName.length ?? 0) > 30 ? "panjang" : undefined}>
          {guest?.displayName ?? " "}
        </b>
        <span>Tunjukkan tiket ini di pintu masuk</span>
      </p>
      <div className="u-tk-simpan">
        <p>Unduh tiket ini, atau simpan dengan tangkapan layar (screenshot).</p>
        <button type="button" className="u-btn" onClick={download} disabled={!guest || busy}>
          <Download aria-hidden /> {busy ? "Menyiapkan…" : "Unduh tiket"}
        </button>
        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}
