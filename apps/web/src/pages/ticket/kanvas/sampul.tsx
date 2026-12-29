import { useEffect, useRef, useState } from "react";
import { photo, photoFocus } from "../issue/photos.js";
import { longDate, useUndangan } from "../undangan/data.js";
import { setNamaTamu, useNamaTamu } from "../undangan/kit.js";
import "./sampul.css";

/**
 * Sampul undangan (layar pertama tamu), versi "Tulisan tangan" pilihan pemilik dari empat versi
 * (30 Nov 2026): foto prewedding penuh lebar di atas yang memudar ke latar, nama mempelai tergores
 * sendiri dengan huruf sambung (pola 21st.dev "Apple Hello Effect", di sini garis tepi teks SVG
 * yang lalu diisi), tanggal, sapaan tamu, dan tombol "Buka undangan" (28 Des 2026; penunjuk geser tanpa
 * teks tidak dimengerti semua tamu). Dibuka dengan tombolnya, geser ke atas (HP), gulir atau tombol panah
 * (desktop). Buka = sampul diangkat seperti lembaran bersudut bulat: ikut jari 1:1, lalu meluncur ke atas, sementara
 * halaman di bawahnya ikut naik sedikit (paralaks). Hanya `translate`, supaya mulus di HP. Warna foto
 * hanya mengikuti tone foto fotografer, bukan tata letaknya.
 */
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Jarak geser (px) yang membuka sampul; di bawahnya sampul kembali ke tempat. */
const SWIPE = 70;
/** Lama sampul meluncur ke atas saat dibuka (ms); sama dengan transisi di sampul.css. */
const LIFT = 1000;

/** Batas menunggu huruf tulisan tangan (ms); lewat dari ini nama tetap ditulis dengan huruf cadangan. */
const TUNGGU_HURUF = 5000;

/**
 * True setelah huruf Corinthia siap. Nama mempelai baru tergores saat itu, supaya di sinyal lambat ia
 * tidak sempat tampil dengan huruf cadangan yang lebih lebar dari layar HP.
 */
function useHurufSiap() {
  const [siap, setSiap] = useState(() => !document.fonts?.load);
  useEffect(() => {
    if (siap) return;
    const selesai = () => setSiap(true);
    document.fonts.load("400 64px Corinthia").then(selesai, selesai);
    const t = setTimeout(selesai, TUNGGU_HURUF);
    return () => clearTimeout(t);
  }, [siap]);
  return siap;
}

/**
 * `guest` null = pengunjung umum di halaman `/`: ditanya sekali ingin disapa siapa (boleh dikosongkan),
 * lalu disapa dengan nama itu pada kunjungan berikutnya.
 */
export function Sampul({
  onOpen,
  onGone,
  guest,
}: {
  onOpen: () => void;
  onGone: () => void;
  guest: string | null;
}) {
  const d = useUndangan();
  const [opening, setOpening] = useState<false | "tombol" | "geser">(false);
  const saved = useNamaTamu();
  const [nama, setNama] = useState("");
  const sapa = guest ?? (saved || null);
  const bride = d.bride.short;
  const groom = d.groom.short;
  // Foto sampul dari admin (ukuran penuh); bila belum ada, foto contoh 4.
  const pic = 4;

  const root = useRef<HTMLDivElement>(null);
  const hurufSiap = useHurufSiap();

  const open = (cara: "tombol" | "geser" = "tombol") => {
    if (opening) return;
    if (guest === null && !saved && nama.trim()) setNamaTamu(nama);
    setOpening(cara);
    onOpen();
    setTimeout(onGone, reduce() ? 300 : LIFT);
  };
  const openRef = useRef(open);
  openRef.current = open;

  // Geser/gulir untuk membuka. Selama jari (atau tetikus yang ditahan) bergeser, sampul ikut
  // terangkat 1:1 (--sampul-pull di <html>, dibaca juga oleh halaman di bawahnya untuk paralaks);
  // keputusan buka baru diambil saat dilepas: cukup jauh (SWIPE) atau usapan
  // cepat membuka, selain itu kembali ke tempat.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let drag: { id: number; y: number; t: number; dy: number; tm: number } | null = null;
    let wheel = 0;
    const html = document.documentElement;
    const pull = (px: number) => html.style.setProperty("--sampul-pull", `${px}`);
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || e.target instanceof HTMLInputElement) return;
      drag = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0, tm: e.timeStamp };
      el.classList.add("drag");
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dy = Math.max(0, drag.y - e.clientY);
      drag.tm = e.timeStamp;
      pull(drag.dy);
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { dy, t, tm } = drag;
      drag = null;
      el.classList.remove("drag");
      // Usapan cepat: gerakan rata-rata > 0,35 px/ms dan dilepas tanpa berhenti dulu.
      const flick = dy > 24 && dy / Math.max(1, tm - t) > 0.35 && e.timeStamp - tm < 120;
      if (e.type === "pointerup" && (dy > SWIPE || flick)) openRef.current("geser");
      else pull(0);
    };
    const onWheel = (e: WheelEvent) => {
      wheel = Math.max(0, wheel + e.deltaY);
      if (wheel > 40) openRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (["ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        openRef.current();
      }
    };
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    el.addEventListener("wheel", onWheel, { passive: true });
    addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      html.style.removeProperty("--sampul-pull");
    };
  }, []);

  return (
    <div
      ref={root}
      className={`sampul ${opening ? `out ${opening}` : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Undangan pernikahan ${bride} dan ${groom}`}
    >
      <p className="sampul-top sampul-label">{d.texts.sampulLabel}</p>

      <div className="sampul-photo">
        <img
          src={d.cover ? d.cover.large : photo(pic)}
          alt={`${bride} dan ${groom}`}
          decoding="async"
          fetchPriority="high"
          style={{ objectPosition: d.cover ? undefined : photoFocus(pic) }}
        />
      </div>

      <div className="sampul-stage">
        <h1
          className={`sampul-name ${hurufSiap ? "siap" : ""}`}
          aria-label={`${bride} dan ${groom}`}
        >
          <svg viewBox="0 0 1000 240" aria-hidden="true">
            <text x="500" y="170" textAnchor="middle">
              {bride} &amp; {groom}
            </text>
          </svg>
        </h1>
        {d.date && <p className="sampul-label">{longDate(d.date)}</p>}
      </div>

      <footer className="sampul-bottom">
        {sapa ? (
          <p>
            <span className="sampul-label">{d.texts.sampulKepada}</span>
            <b>{sapa}</b>
          </p>
        ) : (
          <form
            className="sampul-ask"
            onSubmit={(e) => {
              e.preventDefault();
              open();
            }}
          >
            <label className="sampul-label" htmlFor="sampul-nama">
              {d.texts.sampulKepada}
            </label>
            <input
              id="sampul-nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="tulis nama Anda"
              maxLength={80}
              autoComplete="name"
              enterKeyHint="go"
            />
          </form>
        )}
        <button type="button" className="sampul-buka" onClick={() => open()}>
          Buka undangan
        </button>
      </footer>
    </div>
  );
}
