import { type CSSProperties, useState } from "react";
import type { PhotoId } from "../issue/photos.js";
import { Head, Lightbox } from "./galeri.js";
import { Foto, I, Lbl, type Opsi, useScene } from "./kit.js";
import "./galeri2.css";

/** Galeri, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const G: PhotoId[] = [4, 2, 3, 5, 1];
const pad2 = (n: number) => String(n).padStart(2, "0");

function P11() {
  const [i, setI] = useState(0);
  const id = G[i] ?? 4;
  return (
    <div className="o-gl11 o-sec o-wrap">
      <div className="o-gl11-grid">
        <div className="o-gl11-side">
          <Head />
          <span className="o-gl11-n">
            {pad2(i + 1)}
            <small>/{pad2(G.length)}</small>
          </span>
          <div className="o-gl11-thumbs">
            {G.map((g, k) => (
              <button
                key={g}
                type="button"
                className={k === i ? "on" : ""}
                aria-label={`Foto ${k + 1}`}
                aria-pressed={k === i}
                onClick={() => setI(k)}
              >
                <Foto id={g} className="o-cover" />
              </button>
            ))}
          </div>
        </div>
        <div className="o-gl11-main">
          <Foto id={id} key={id} className="o-cover" />
        </div>
      </div>
    </div>
  );
}

const WALL: PhotoId[][] = [
  [4, 1, 5, 2, 3, 4],
  [2, 5, 3, 1, 4, 5],
  [1, 3, 4, 5, 2, 1],
  [5, 4, 2, 3, 1, 2],
];
function P12() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-gl12" ref={ref}>
      <div className="o-gl12-tilt" aria-hidden="true">
        {WALL.map((col, c) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: kolom tetap
          <div key={c} className={`o-gl12-col ${c % 2 ? "up" : ""}`}>
            {col.map((id, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: urutan tetap
              <Foto key={k} id={id} className="o-gl12-ph" />
            ))}
          </div>
        ))}
      </div>
      <div className="o-gl12-mid">
        <Head center />
      </div>
    </div>
  );
}

function P13() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-gl13 o-sec" ref={ref}>
      <div className="o-wrap">
        <Head />
      </div>
      <div className="o-gl13-row">
        {G.map((id, k) => (
          <div key={id} className="o-gl13-win" style={st({ "--k": k })}>
            <Foto id={id} className="o-gl13-ph" />
          </div>
        ))}
      </div>
      <div className="o-wrap">
        <Lbl>Geser ke samping</Lbl>
      </div>
    </div>
  );
}

const SHEET: PhotoId[] = [4, 2, 5, 3, 1, 4, 3, 2, 5, 1, 2, 4];
const PICK = new Set([2, 5, 9]);
function P14() {
  const [open, setOpen] = useState<PhotoId | null>(null);
  return (
    <div className="o-gl14 o-sec">
      <div className="o-wrap">
        <header className="o-gl14-hd">
          <Lbl>Lembar kontak · Rol 01</Lbl>
          <h2 className="o-h2">
            Potret <em>kami</em>
          </h2>
        </header>
        <div className="o-gl14-sheet">
          {SHEET.map((id, k) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: urutan bingkai tetap
              key={k}
              type="button"
              className="o-gl14-fr"
              data-rv
              style={st({ "--d": k % 4 })}
              onClick={() => setOpen(id)}
              aria-label={`Buka foto ${k + 1}`}
            >
              <Foto id={id} className="o-cover" />
              <span className="o-gl14-no">{k + 1}A</span>
              {PICK.has(k) && (
                <svg className="o-gl14-mark" viewBox="0 0 120 100" aria-hidden="true">
                  <path d="M60 6 C 100 4, 116 30, 112 54 C 108 84, 70 96, 40 92 C 12 88, 2 60, 8 38 C 14 16, 40 6, 70 8" />
                </svg>
              )}
            </button>
          ))}
        </div>
      </div>
      <Lightbox id={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function P15() {
  const [i, setI] = useState(0);
  const cur = I.gallery[i];
  return (
    <div className="o-gl15 o-sec o-wrap">
      <Head />
      <div className="o-gl15-grid">
        <ol className="o-gl15-list">
          {I.gallery.map((g, k) => (
            <li key={g.cap}>
              <button
                type="button"
                className={k === i ? "on" : ""}
                onMouseEnter={() => setI(k)}
                onFocus={() => setI(k)}
                onClick={() => setI(k)}
              >
                <span className="o-gl15-n">{pad2(k + 1)}</span>
                <span className="o-gl15-c">{g.cap}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="o-gl15-pv">
          {cur && <Foto id={cur.pic} key={cur.pic} className="o-cover" alt={cur.cap} />}
        </div>
      </div>
    </div>
  );
}

export const GALERI2: Opsi[] = [
  {
    nama: "Lookbook dengan gambar kecil",
    ref: "21st.dev Runway Lookbook, Thumbnail Image Viewer",
    C: P11,
  },
  { nama: "Dinding miring bergerak", ref: "21st.dev 3D Marquee, Scroll Portrait Wall", C: P12 },
  { nama: "Jendela oval", ref: "21st.dev Airplane Window Gallery, Halo Arch", C: P13 },
  { nama: "Lembar kontak film", ref: "Lembar kontak fotografer, 21st.dev Filmstrip Scrub", C: P14 },
  {
    nama: "Daftar judul + pratinjau",
    ref: "21st.dev Index List Gallery, Hover Image Preview",
    C: P15,
  },
];
