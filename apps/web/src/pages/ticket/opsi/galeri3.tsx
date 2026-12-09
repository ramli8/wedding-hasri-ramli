import { type CSSProperties, useRef, useState } from "react";
import type { PhotoId } from "../issue/photos.js";
import { Head } from "./galeri.js";
import { Foto, Lbl, type Opsi, useScene } from "./kit.js";
import "./galeri3.css";

/** Galeri, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const G: PhotoId[] = [4, 2, 3, 5, 1];
const G8: PhotoId[] = [4, 2, 5, 3, 1, 4, 3, 2];

function P16() {
  const [cur, setCur] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const open = (k: number, from: HTMLElement) => {
    const el = stage.current;
    if (!el || k === cur) return;
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    setCur(k);
    requestAnimationFrame(() => {
      const img = el.querySelector<HTMLElement>(".o-gl16-big");
      if (!img) return;
      img.style.transition = "none";
      img.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
      requestAnimationFrame(() => {
        img.style.transition = "";
        img.style.transform = "";
      });
    });
  };
  return (
    <div className="o-gl16 o-sec o-wrap">
      <Head />
      <div className="o-gl16-grid">
        <div className="o-gl16-stage" ref={stage}>
          <div className="o-gl16-big" key={cur}>
            <Foto id={G[cur] ?? 4} className="o-cover" />
          </div>
        </div>
        <div className="o-gl16-thumbs">
          {G.map((id, k) => (
            <button
              key={id}
              type="button"
              className={k === cur ? "on" : ""}
              aria-label={`Foto ${k + 1}`}
              aria-pressed={k === cur}
              onClick={(e) => open(k, e.currentTarget)}
            >
              <Foto id={id} className="o-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function P17() {
  const last = useRef({ p: 0, t: 0 });
  const timer = useRef(0);
  const ref = useScene<HTMLDivElement>("pass", (p) => {
    const now = performance.now();
    const dt = Math.max(16, now - last.current.t);
    const v = ((p - last.current.p) / dt) * 16000;
    last.current = { p, t: now };
    ref.current?.style.setProperty("--v", String(Math.max(-8, Math.min(8, v))));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => ref.current?.style.setProperty("--v", "0"), 120);
  });
  const cols: PhotoId[][] = [
    [4, 1, 3],
    [2, 5, 4],
    [3, 4, 1],
  ];
  return (
    <div className="o-gl17 o-sec" ref={ref}>
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-wrap o-gl17-cols">
        {cols.map((c, ci) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: kolom tetap
          <div key={ci} className="o-gl17-col" style={st({ "--c": ci - 1 })}>
            {c.map((id, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: urutan tetap
              <Foto key={k} id={id} className="o-gl17-ph" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

type Spot = { k: number; x: number; y: number; id: PhotoId; r: number };
function P18() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const last = useRef({ x: -999, y: -999, n: 0 });
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      className="o-gl18"
      ref={ref}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        if (Math.hypot(x - last.current.x, y - last.current.y) < 90) return;
        const n = last.current.n + 1;
        last.current = { x, y, n };
        const s: Spot = { k: n, x, y, id: G8[n % G8.length] ?? 4, r: ((n * 37) % 16) - 8 };
        setSpots((a) => [...a.slice(-7), s]);
      }}
    >
      {spots.map((s) => (
        <div
          key={s.k}
          className="o-gl18-pic"
          aria-hidden="true"
          style={st({ "--x": `${s.x}px`, "--y": `${s.y}px`, "--r": `${s.r}deg` })}
        >
          <Foto id={s.id} className="o-cover" />
        </div>
      ))}
      <div className="o-gl18-mid">
        <Lbl>Galeri</Lbl>
        <h2 className="o-h2">
          Gerakkan <em>jari</em>
        </h2>
        <Lbl>Geser atau arahkan kursor di area ini</Lbl>
      </div>
    </div>
  );
}

function P19() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-gl19" ref={ref} style={st({ "--len": "400vh", "--n": G8.length })}>
      <div className="o-stick o-gl19-in">
        <div className="o-gl19-room" aria-hidden="true">
          {G8.map((id, k) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan tetap
            <div key={k} className={`o-gl19-fr ${k % 2 ? "r" : "l"}`} style={st({ "--k": k })}>
              <Foto id={id} className="o-cover" />
            </div>
          ))}
        </div>
        <div className="o-gl19-title">
          <Head center />
        </div>
      </div>
    </div>
  );
}

function P20() {
  const [i, setI] = useState(2);
  const n = G8.length;
  return (
    <div className="o-gl20 o-sec">
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-gl20-flow">
        {G8.map((id, k) => {
          const d = k - i;
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: urutan tetap
              key={k}
              type="button"
              className={`o-gl20-it ${d === 0 ? "on" : ""}`}
              style={st({ "--d": d, "--a": Math.abs(d) })}
              aria-label={`Foto ${k + 1}`}
              onClick={() => setI(k)}
            >
              <Foto id={id} className="o-cover" />
            </button>
          );
        })}
      </div>
      <div className="o-gl20-nav">
        <button type="button" className="o-chip" onClick={() => setI((x) => Math.max(0, x - 1))}>
          ←
        </button>
        <span className="o-lbl">
          {i + 1} / {n}
        </span>
        <button
          type="button"
          className="o-chip"
          onClick={() => setI((x) => Math.min(n - 1, x + 1))}
        >
          →
        </button>
      </div>
    </div>
  );
}

export const GALERI3: Opsi[] = [
  {
    nama: "Gambar kecil membesar",
    ref: "Codrops Infinite Scroll Gallery with Flip Transitions",
    C: P16,
  },
  { nama: "Kolom elastis", ref: "21st.dev Elastic Gallery, Kinetic Scroll Gallery", C: P17 },
  { nama: "Jejak foto", ref: "21st.dev Image Trail, Codrops Gravity Mouse Trail", C: P18 },
  {
    nama: "Lorong foto",
    ref: "21st.dev Scroll Image Tunnel, Codrops 3D Gallery Camera Path",
    C: P19,
  },
  { nama: "Coverflow", ref: "21st.dev Coverflow Carousel, Focus Pull Carousel", C: P20 },
];
