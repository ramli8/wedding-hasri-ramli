import { VOICE_MAX_MS } from "@wedding/shared";
import { ArrowUp, Check, Mic, Pause, Play } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { publicApi } from "../../../lib/public-api.js";
import { Petak } from "./kit.js";
import { tahanMusik } from "./musik.js";

type Rekaman = { blob: Blob; url: string; durationMs: number; level: number[] };
type State =
  | { kind: "idle" }
  | { kind: "recording"; startedAt: number }
  | ({ kind: "recorded" | "sending" } & Rekaman)
  | { kind: "sent"; remaining: number };

/** Format rekaman yang dipilih: Opus di WebM (Chrome/Firefox), AAC di MP4 (Safari iPhone). */
function pickMime(): string | undefined {
  for (const type of [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ]) {
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  }
  return undefined;
}

const seconds = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Selang pengambilan keras suara untuk gambar gelombang (ms). */
const SELANG = 100;
const BATANG = 34;

/**
 * Gelombang suara dari keras suara yang tercatat selama merekam, diringkas menjadi `BATANG` batang.
 * `maju` 0..1 = bagian yang sudah lewat (hijau); sisanya pudar.
 */
function Gelombang({ level, maju }: { level: number[]; maju: number }) {
  return (
    <span className="u-rs-gel" aria-hidden="true">
      {Array.from({ length: BATANG }, (_, i) => {
        const dari = Math.floor((i / BATANG) * level.length);
        const sampai = Math.max(dari + 1, Math.floor(((i + 1) / BATANG) * level.length));
        const keras = Math.max(0, ...level.slice(dari, sampai));
        return (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: batang hanya berbeda urutannya
            key={i}
            className={i / BATANG < maju ? "lewat" : ""}
            style={{ height: `${Math.round(6 + Math.min(1, keras) * 22)}px` }}
          />
        );
      })}
    </span>
  );
}

/** Pemutar rekaman tamu sendiri: tombol putar, gelombang, dan sisa waktu. */
function Pemutar({ rekaman }: { rekaman: Rekaman }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [putar, setPutar] = useState(false);
  const [ms, setMs] = useState(0);
  const Ikon = putar ? Pause : Play;
  return (
    <div className="u-rs-putar">
      {/* biome-ignore lint/a11y/useMediaCaption: rekaman suara tamu sendiri, tanpa teks */}
      <audio
        ref={audio}
        src={rekaman.url}
        onPlay={() => setPutar(true)}
        onPause={() => setPutar(false)}
        onTimeUpdate={(e) => setMs(e.currentTarget.currentTime * 1000)}
        onEnded={() => setMs(0)}
      />
      <button
        type="button"
        aria-label={putar ? "Jeda rekaman" : "Putar rekaman"}
        onClick={() => {
          const a = audio.current;
          if (!a) return;
          if (a.paused) a.play().catch(() => {});
          else a.pause();
        }}
      >
        <Ikon aria-hidden fill="currentColor" strokeWidth={0} />
      </button>
      <Gelombang level={rekaman.level} maju={ms ? ms / rekaman.durationMs : 1} />
      <span className="u-rs-lama">{seconds(ms || rekaman.durationMs)}</span>
    </div>
  );
}

/**
 * Pesan suara untuk mempelai (paling lama 1 menit), direkam langsung di kotak ucapan. Kode tamu di
 * alamat halaman menjadi kredensialnya; tamu lain tidak bisa mendengarkan. `onRekam` memberi tahu kotak
 * ucapan bahwa mikrofon sedang menyala, supaya tamu tidak berpindah tab di tengah rekaman.
 */
export function RekamSuara({
  code,
  nama,
  onRekam,
}: {
  code: string;
  nama: string;
  onRekam: (merekam: boolean) => void;
}) {
  const supported =
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia;
  const [state, setState] = useState<State>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const level = useRef<number[]>([]);
  const stopMeter = useRef<() => void>(() => {});

  const stopTracks = () => {
    stopMeter.current();
    for (const track of stream.current?.getTracks() ?? []) track.stop();
    stream.current = null;
  };

  // Hitung mundur dan berhenti sendiri di batas waktunya.
  useEffect(() => {
    if (state.kind !== "recording") return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - state.startedAt >= VOICE_MAX_MS) recorder.current?.stop();
    }, SELANG);
    return () => clearInterval(timer);
  }, [state]);

  // Bersihkan mikrofon dan URL rekaman saat halaman ditinggal.
  const url = state.kind === "recorded" || state.kind === "sending" ? state.url : null;
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  useEffect(
    () => () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
      stopMeter.current();
      for (const track of stream.current?.getTracks() ?? []) track.stop();
    },
    [],
  );

  // Musik latar diam selama merekam dan selama rekamannya bisa diputar ulang.
  const diam = state.kind !== "idle" && state.kind !== "sent";
  useEffect(() => {
    tahanMusik(diam);
    return () => tahanMusik(false);
  }, [diam]);

  const merekam = state.kind === "recording";
  useEffect(() => onRekam(merekam), [merekam, onRekam]);

  /** Mencatat keras suara tiap `SELANG` ms. Gagal di peramban lama tidak menghalangi rekamannya. */
  function startMeter(source: MediaStream) {
    level.current = [];
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(source).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const timer = setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let puncak = 0;
        for (const v of data) puncak = Math.max(puncak, Math.abs(v - 128) / 128);
        // Akar: suara bicara biasa (puncak 0,1 sampai 0,4) tetap terlihat naik turun.
        level.current.push(Math.sqrt(puncak));
      }, SELANG);
      stopMeter.current = () => {
        clearInterval(timer);
        void ctx.close().catch(() => {});
        stopMeter.current = () => {};
      };
    } catch {
      // Gelombang rata.
    }
  }

  async function start() {
    setError(null);
    tahanMusik(true);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      tahanMusik(false);
      setError(
        "Mikrofon tidak bisa dipakai. Izinkan akses mikrofon untuk halaman ini, lalu coba lagi.",
      );
      return;
    }
    startMeter(stream.current);
    const mimeType = pickMime();
    const rec = new MediaRecorder(stream.current, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 48_000,
    });
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    rec.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    rec.onstop = () => {
      stopTracks();
      const durationMs = Math.min(Date.now() - startedAt, VOICE_MAX_MS);
      const blob = new Blob(chunks, { type: rec.mimeType || mimeType || "audio/webm" });
      if (durationMs < 1_000 || blob.size === 0) {
        setError("Rekaman terlalu pendek. Tekan Rekam lalu bicara beberapa detik.");
        setState({ kind: "idle" });
        return;
      }
      setState({
        kind: "recorded",
        blob,
        url: URL.createObjectURL(blob),
        durationMs,
        level: level.current,
      });
    };
    recorder.current = rec;
    rec.start();
    setNow(startedAt);
    setState({ kind: "recording", startedAt });
  }

  async function send() {
    if (state.kind !== "recorded") return;
    setError(null);
    setState({ ...state, kind: "sending" });
    try {
      const result = await publicApi.sendVoice(code, state.blob, state.durationMs);
      setState({ kind: "sent", remaining: result.remaining });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan suara");
      setState({ ...state, kind: "recorded" });
    }
  }

  const lama = merekam ? now - state.startedAt : 0;
  const ulang = (
    <button
      type="button"
      className="u-uc-link"
      disabled={state.kind === "sending"}
      onClick={() => setState({ kind: "idle" })}
    >
      Rekam ulang
    </button>
  );
  const siapa = <b>{nama}</b>;

  let isi: ReactNode;
  let kiri: ReactNode = siapa;
  let tombol: ReactNode = null;
  switch (state.kind) {
    case "idle":
      isi = supported ? (
        <p>Paling lama 1 menit. Hanya kami berdua yang bisa mendengarnya.</p>
      ) : (
        <p>Peramban ini belum bisa merekam suara.</p>
      );
      if (supported)
        tombol = (
          <button type="button" className="u-btn kecil" onClick={() => void start()}>
            <Mic aria-hidden /> Rekam
          </button>
        );
      break;
    case "recording":
      isi = (
        <div className="u-rs-jalan">
          <span aria-live="off">
            {seconds(lama)} / {seconds(VOICE_MAX_MS)}
          </span>
          <Gelombang
            // Sisa waktu yang belum terpakai tampil sebagai batang rata.
            level={[
              ...level.current,
              ...Array<number>(Math.max(0, VOICE_MAX_MS / SELANG - level.current.length)).fill(0),
            ]}
            maju={lama / VOICE_MAX_MS}
          />
        </div>
      );
      tombol = (
        <button type="button" className="u-btn kecil" onClick={() => recorder.current?.stop()}>
          Berhenti
        </button>
      );
      break;
    case "recorded":
    case "sending":
      isi = <Pemutar rekaman={state} />;
      kiri = ulang;
      tombol = (
        <button
          type="button"
          className="u-btn kecil"
          disabled={state.kind === "sending"}
          onClick={() => void send()}
        >
          <ArrowUp aria-hidden /> {state.kind === "sending" ? "Mengirim…" : "Kirim"}
        </button>
      );
      break;
    case "sent":
      isi = (
        <div className="u-rs-terkirim" role="status">
          <Petak ikon={Check} />
          <p>Terima kasih, pesan suara Anda sudah kami terima.</p>
        </div>
      );
      if (state.remaining > 0)
        tombol = (
          <button
            type="button"
            className="u-btn kecil garis"
            onClick={() => setState({ kind: "idle" })}
          >
            Rekam lagi
          </button>
        );
      break;
  }

  return (
    <>
      <div className="u-rs">
        {isi}
        {error && (
          <p className="u-uc-err" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="u-uc-bar">
        <span className="u-uc-from">{kiri}</span>
        {tombol}
      </div>
    </>
  );
}
