import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { PhotoId } from "../issue/photos.js";
import { Foto, Lbl, type Opsi, Script, useScene } from "./kit.js";
import "./galeri.css";

/** Galeri foto prewedding. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const G: PhotoId[] = [4, 2, 3, 5, 1];
const G8: PhotoId[] = [4, 2, 5, 3, 1, 4, 3, 2];

export function Head({ center = false }: { center?: boolean }) {
  return (
    <header className={`o-gl-head ${center ? "c" : ""}`}>
      <Lbl>Galeri</Lbl>
      <h2 className="o-h2">
        Potret <em>kami</em>
      </h2>
    </header>
  );
}

/** Foto penuh layar saat diketuk. */
export function Lightbox({ id, onClose }: { id: PhotoId | null; onClose: () => void }) {
  useEffect(() => {
    if (id == null) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [id, onClose]);
  if (id == null) return null;
  return (
    <div className="o-lb" role="dialog" aria-modal="true" aria-label="Foto">
      <button type="button" className="o-lb-bg" aria-label="Tutup" onClick={onClose} />
      <Foto id={id} className="o-lb-img" />
      <button type="button" className="o-lb-x" onClick={onClose}>
        Tutup
      </button>
    </div>
  );
}

function P1() {
  const [open, setOpen] = useState<PhotoId | null>(null);
  return (
    <div className="o-gl1 o-sec o-wrap">
      <Head />
      <div className="o-gl1-grid">
        {G.map((id, i) => (
          <button
            key={id}
            type="button"
            className={`o-gl1-t o-gl1-t${i}`}
            data-rv
            style={st({ "--d": i })}
            onClick={() => setOpen(id)}
            aria-label="Buka foto"
          >
            <Foto id={id} className="o-cover" />
          </button>
        ))}
      </div>
      <Lightbox id={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function P2() {
  const ref = useScene<HTMLDivElement>("pass");
  const cols: PhotoId[][] = [
    [4, 2, 1],
    [3, 5, 4],
    [1, 2, 5],
  ];
  return (
    <div className="o-gl2 o-sec" ref={ref}>
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-gl2-grid">
        {cols.map((c, ci) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: kolom tetap
          <div key={ci} className="o-gl2-col" style={st({ "--s": [-1, 1, -1.6][ci] ?? 0 })}>
            {c.map((id, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: urutan tetap
              <div key={j} className="o-gl2-img">
                <Foto id={id} className="o-cover" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function P3() {
  const rail = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  return (
    <div className="o-gl3 o-sec">
      <div className="o-wrap o-gl3-top">
        <Head />
        <span className="o-gl3-count">
          {String(n + 1).padStart(2, "0")} / {String(G.length).padStart(2, "0")}
        </span>
      </div>
      <div
        className="o-gl3-rail"
        ref={rail}
        onScroll={(e) => {
          const el = e.currentTarget;
          const w = el.firstElementChild?.clientWidth ?? 1;
          setN(Math.round(el.scrollLeft / (w + 16)));
        }}
      >
        {G.map((id) => (
          <div key={id} className="o-gl3-slide">
            <Foto id={id} className="o-cover" />
          </div>
        ))}
      </div>
      <p className="o-wrap o-lbl o-gl3-hint">Geser ke samping</p>
    </div>
  );
}

function P4() {
  const [front, setFront] = useState(2);
  const [open, setOpen] = useState(false);
  return (
    <div className="o-gl4 o-sec o-wrap">
      <Head center />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: hover hanya membuka kipas, kartu tetap tombol */}
      <div
        className={`o-gl4-fan ${open ? "open" : ""}`}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        {G.map((id, i) => {
          const k = i - 2;
          return (
            <button
              key={id}
              type="button"
              className={`o-gl4-card ${front === i ? "front" : ""}`}
              style={st({ "--k": k })}
              onClick={() => {
                setOpen(true);
                setFront(i);
              }}
              aria-label="Tampilkan foto"
            >
              <Foto id={id} className="o-cover" />
            </button>
          );
        })}
      </div>
      <p className="o-lbl o-gl-center">Ketuk kartu</p>
    </div>
  );
}

function P5() {
  const ref = useScene<HTMLDivElement>("pin");
  const arc = [...G, ...G];
  return (
    <div className="o-pin o-gl5" ref={ref} style={st({ "--len": "260vh" })}>
      <div className="o-stick o-gl5-in">
        <div className="o-gl5-title">
          <Lbl>Galeri</Lbl>
          <Script className="o-gl5-s">Potret kami</Script>
        </div>
        <div className="o-gl5-wheel">
          {arc.map((id, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: posisi tetap di roda
            <div key={i} className="o-gl5-card" style={st({ "--i": i })}>
              <Foto id={id} className="o-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P6() {
  const [open, setOpen] = useState<PhotoId | null>(null);
  return (
    <div className="o-gl6 o-sec o-wrap">
      <Head />
      <div className="o-gl6-grid">
        {G8.map((id, i) => (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan tetap
            key={i}
            type="button"
            className="o-gl6-t"
            onClick={() => setOpen(id)}
            aria-label="Buka foto"
          >
            <Foto id={id} className="o-cover" />
          </button>
        ))}
      </div>
      <Lightbox id={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function P7() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div
      className="o-pin o-gl7"
      ref={ref}
      style={st({ "--len": `${G.length * 90}vh`, "--n": G.length })}
    >
      <div className="o-stick">
        {G.map((id, i) => (
          <div key={id} className="o-gl7-f" style={st({ "--i": i })}>
            <Foto id={id} className="o-cover" />
          </div>
        ))}
        <div className="o-gl7-cap">
          <Lbl>Galeri</Lbl>
        </div>
      </div>
    </div>
  );
}

function P8() {
  const [act, setAct] = useState(0);
  return (
    <div className="o-gl8 o-sec o-wrap">
      <Head />
      <div className="o-gl8-row">
        {G.map((id, i) => (
          <button
            key={id}
            type="button"
            className={`o-gl8-s ${act === i ? "on" : ""}`}
            onClick={() => setAct(i)}
            onMouseEnter={() => setAct(i)}
            aria-label={`Foto ${i + 1}`}
          >
            <Foto id={id} className="o-cover" />
            <span className="o-gl8-n">{String(i + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function P9() {
  const [order, setOrder] = useState<PhotoId[]>(G);
  const [drag, setDrag] = useState({ x: 0, on: false });
  const start = useRef(0);
  const next = () => setOrder((o) => [...o.slice(1), ...o.slice(0, 1)]);
  return (
    <div className="o-gl9 o-sec o-wrap">
      <Head center />
      <div className="o-gl9-stack">
        {order
          .slice(0, 4)
          .reverse()
          .map((id, ri, arr) => {
            const depth = arr.length - 1 - ri;
            const top = depth === 0;
            return (
              <div
                key={id}
                className={`o-gl9-card ${top && drag.on ? "drag" : ""}`}
                style={st({
                  "--d": depth,
                  "--x": top ? `${drag.x}px` : "0px",
                  "--r": top ? drag.x / 18 : 0,
                })}
                onPointerDown={
                  top
                    ? (e) => {
                        start.current = e.clientX;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDrag({ x: 0, on: true });
                      }
                    : undefined
                }
                onPointerMove={
                  top && drag.on
                    ? (e) => setDrag({ x: e.clientX - start.current, on: true })
                    : undefined
                }
                onPointerUp={
                  top
                    ? () => {
                        if (Math.abs(drag.x) > 70) next();
                        setDrag({ x: 0, on: false });
                      }
                    : undefined
                }
              >
                <Foto id={id} className="o-cover" />
              </div>
            );
          })}
      </div>
      <div className="o-gl9-ctl">
        <button type="button" className="o-btn ghost" onClick={next}>
          Foto berikutnya
        </button>
      </div>
    </div>
  );
}

function P10() {
  return (
    <div className="o-gl10 o-sec">
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-gl10-wall">
        <span className="o-gl10-rail" />
        {G.map((id, i) => (
          <figure
            key={id}
            className="o-gl10-frame"
            style={st({ "--h": [40, 90, 20, 70, 50][i] ?? 40, "--w": i % 2 ? 1.25 : 1 })}
          >
            <span className="o-gl10-wire" />
            <div className="o-gl10-mat">
              <Foto id={id} className="o-cover" />
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}

export const GALERI: Opsi[] = [
  { nama: "Bento + buka penuh", ref: "21st.dev Bento Gallery, Masonry Lightbox", C: P1 },
  { nama: "Tiga kolom parallax", ref: "21st.dev Parallax Grid Scroll", C: P2 },
  { nama: "Geser satu per satu", ref: "21st.dev Scroll Horizontal Gallery, Refero Oura", C: P3 },
  { nama: "Kipas kartu", ref: "21st.dev Fan Gallery, Card Fan Carousel, Fan Deck Card", C: P4 },
  { nama: "Roda melengkung", ref: "21st.dev Curved Arc Image Carousel", C: P5 },
  { nama: "Abu-abu jadi berwarna", ref: "21st.dev Grayscale Mosaic Gallery", C: P6 },
  {
    nama: "Satu foto selayar bergantian",
    ref: "21st.dev Scroll Stacking Cards, Zoom Through Transition",
    C: P7,
  },
  {
    nama: "Bilah melebar",
    ref: "21st.dev Hover Expand Gallery, Interactive Image Accordion",
    C: P8,
  },
  {
    nama: "Tumpukan foto digeser",
    ref: "21st.dev Draggable Photo Stack, Tinder Like Swipe",
    C: P9,
  },
  { nama: "Bingkai di dinding", ref: "21st.dev Picture Rail Image Gallery", C: P10 },
];
