import { useEffect, useRef, useState } from "react";

/**
 * Musik latar undangan (diunggah admin di Susunan). Mulai saat sampul dibuka, karena peramban baru
 * mengizinkan suara setelah tamu mengetuk atau menggeser. Berhenti saat halaman tidak terlihat dan
 * saat tamu merekam pesan suara. Pilihan mematikan musik diingat di peramban tamu.
 *
 * Pemutarnya satu dan berada di luar React, supaya sampul bisa memulainya tepat di dalam ketukan
 * tamu dan perekam pesan suara bisa menahannya.
 */
const KEY = "undangan:musik";
let audio: HTMLAudioElement | null = null;
let dibuka = false;
let ditahan = false;
let mati = (() => {
  try {
    return localStorage.getItem(KEY) === "mati";
  } catch {
    return false;
  }
})();

function sinkron() {
  if (!audio || audio.error) return;
  // Ditolak peramban (belum ada ketukan): dicoba lagi pada ketukan berikutnya, lihat Musik.
  if (dibuka && !mati && !ditahan && !document.hidden) audio.play().catch(() => {});
  else audio.pause();
}

/** Dipanggil sampul di dalam ketukan/geseran yang membukanya. */
export function mulaiMusik() {
  dibuka = true;
  sinkron();
}

/** Menahan musik selama tamu merekam atau memutar ulang pesan suaranya. */
export function tahanMusik(tahan: boolean) {
  ditahan = tahan;
  sinkron();
}

/** Tombol kecil di sudut untuk mematikan atau menyalakan musik; `tampil` setelah sampul terangkat. */
export function Musik({ url, tampil }: { url: string; tampil: boolean }) {
  const [bunyi, setBunyi] = useState(false);
  const [rusak, setRusak] = useState(false);
  const tombol = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const a = new Audio(url);
    a.loop = true;
    a.preload = "none";
    audio = a;
    const ubah = () => setBunyi(!a.paused);
    const gagal = () => setRusak(true);
    a.addEventListener("play", ubah);
    a.addEventListener("pause", ubah);
    a.addEventListener("error", gagal);
    // Sampul yang dibuka dengan roda tetikus tidak dihitung sebagai ketukan, jadi musik baru boleh
    // bunyi pada ketukan pertama setelahnya. Ketukan di tombolnya sendiri diurus onClick.
    const coba = (e: Event) => {
      if (a.paused && !(e.target instanceof Node && tombol.current?.contains(e.target))) sinkron();
    };
    addEventListener("pointerup", coba);
    addEventListener("keydown", coba);
    document.addEventListener("visibilitychange", sinkron);
    sinkron();
    return () => {
      removeEventListener("pointerup", coba);
      removeEventListener("keydown", coba);
      document.removeEventListener("visibilitychange", sinkron);
      a.removeEventListener("play", ubah);
      a.removeEventListener("pause", ubah);
      a.removeEventListener("error", gagal);
      a.pause();
      audio = null;
    };
  }, [url]);

  useEffect(
    () => () => {
      dibuka = false;
    },
    [],
  );

  if (!tampil || rusak) return null;
  const ganti = () => {
    mati = bunyi;
    try {
      if (mati) localStorage.setItem(KEY, "mati");
      else localStorage.removeItem(KEY);
    } catch {
      // Penyimpanan diblokir (mode privat): pilihan hanya berlaku sampai halaman ditutup.
    }
    sinkron();
  };
  return (
    <button
      ref={tombol}
      type="button"
      className={`u-kartu u-ms ${bunyi ? "bunyi" : ""}`}
      onClick={ganti}
      aria-label={bunyi ? "Matikan musik" : "Nyalakan musik"}
    >
      {/* Empat batang nada: bergerak selama musik berbunyi, rata saat diam. */}
      {[10, 18, 12, 6].map((h, i) => (
        <i key={h} style={{ height: h, animationDelay: `${i * -0.35}s` }} />
      ))}
    </button>
  );
}
