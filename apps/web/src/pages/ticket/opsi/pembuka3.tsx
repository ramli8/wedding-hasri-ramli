import { type CSSProperties, useRef } from "react";
import type { PhotoId } from "../issue/photos.js";
import { AKAD, Foto, I, Lbl, type Opsi, RESEPSI, Script, useScene } from "./kit.js";
import "./pembuka3.css";

/** Pembuka, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;

const KIN = ["Kami", "akan", "menikah,", I.bride.short, "&", I.groom.short];
function P16() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pb16" ref={ref} style={st({ "--len": "300vh", "--n": KIN.length })}>
      <div className="o-stick o-wrap o-pb16-in">
        <p className="o-pb16-line">
          <span className="o-sr">{KIN.join(" ")}</span>
          {KIN.map((w, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
              key={i}
              aria-hidden="true"
              className={i >= 3 ? "nm" : ""}
              style={st({ "--i": i })}
            >
              {w}
            </span>
          ))}
        </p>
        <Lbl className="o-pb16-d">Jumat · 21 Mei 2027</Lbl>
      </div>
    </div>
  );
}

function P17() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      className="o-pb17"
      ref={ref}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el || e.pointerType === "touch") return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--x", `${e.clientX - r.left}px`);
        el.style.setProperty("--y", `${e.clientY - r.top}px`);
        el.classList.add("live");
      }}
    >
      <Foto id={5} alt={names} className="o-cover" />
      <div className="o-pb17-dark" aria-hidden="true" />
      <div className="o-pb17-txt">
        <Lbl>Arahkan cahaya</Lbl>
        <Script className="o-pb17-n">{names}</Script>
        <Lbl>21 Mei 2027</Lbl>
      </div>
    </div>
  );
}

function Flap({ t, d = 0 }: { t: string; d?: number }) {
  let n = d;
  return (
    <span className="o-pb18-f">
      <span className="o-sr">{t}</span>
      {t.split(" ").map((w, wi) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
        <span key={wi} className="w" aria-hidden="true">
          {[...w].map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan huruf tetap
            <i key={i} style={st({ "--k": n++ })}>
              {c}
            </i>
          ))}
        </span>
      ))}
    </span>
  );
}
function P18() {
  const rows = [AKAD, RESEPSI].filter((e): e is NonNullable<typeof e> => !!e);
  return (
    <div className="o-pb18 o-sec">
      <div className="o-wrap">
        <div className="o-pb18-board" data-rv>
          <div className="o-pb18-top">
            <Lbl>Keberangkatan · 21.05.2027</Lbl>
            <Lbl>{I.city}</Lbl>
          </div>
          <h2 className="o-pb18-h">
            <Flap t={`${I.bride.short.toUpperCase()} & ${I.groom.short.toUpperCase()}`} />
          </h2>
          <div className="o-pb18-head">
            <span>Jam</span>
            <span>Acara</span>
            <span>Tempat</span>
          </div>
          {rows.map((e, k) => (
            <div key={e.id} className="o-pb18-row">
              <Flap t={e.time} d={10 + k * 12} />
              <Flap t={e.name.toUpperCase()} d={14 + k * 12} />
              <span className="o-pb18-v">{e.venue}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Pic({ id, k }: { id: PhotoId; k: number }) {
  return (
    <span className="o-pb19-pic" style={st({ "--k": k })}>
      <Foto id={id} className="o-cover" />
    </span>
  );
}
function P19() {
  return (
    <div className="o-pb19 o-sec o-wrap">
      <Lbl>Undangan pernikahan</Lbl>
      <p className="o-pb19-t" data-rv>
        {I.bride.short} <Pic id={4} k={0} /> dan {I.groom.short} <Pic id={5} k={1} /> akan menikah{" "}
        <Pic id={1} k={2} /> pada <em>21 Mei 2027</em>.
      </p>
    </div>
  );
}

const RING: PhotoId[] = [4, 2, 5, 3, 1, 4, 2, 5];
function P20() {
  return (
    <div className="o-pb20">
      <div className="o-pb20-stage" aria-hidden="true">
        <div className="o-pb20-ring">
          {RING.map((id, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan foto tetap
            <div key={i} className="o-pb20-card" style={st({ "--a": `${i * 45}deg` })}>
              <Foto id={id} className="o-cover" />
            </div>
          ))}
        </div>
      </div>
      <div className="o-pb20-txt">
        <Lbl>Kami menikah</Lbl>
        <Script className="o-pb20-n">{names}</Script>
        <Lbl>21 · 05 · 2027</Lbl>
      </div>
    </div>
  );
}

export const PEMBUKA3: Opsi[] = [
  { nama: "Kalimat kinetik", ref: "Codrops Kinetic Typography on Scroll (GSAP)", C: P16 },
  { nama: "Lampu senter", ref: "21st.dev Torch Reveal, Siteinspire Aušrinė", C: P17 },
  { nama: "Papan keberangkatan", ref: "21st.dev Train Departure Board", C: P18 },
  {
    nama: "Kalimat bersisip foto",
    ref: "Awwwards OBSESD (Filip Felbar), Siteinspire Laura Waddington",
    C: P19,
  },
  { nama: "Cincin foto berputar", ref: "21st.dev Halo Reel, 3D Orbit Gallery", C: P20 },
];
