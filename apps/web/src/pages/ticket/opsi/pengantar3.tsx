import { type CSSProperties, type ReactNode, useState } from "react";
import { Foto, I, Lbl, type Opsi, Script, useScene, useStep } from "./kit.js";
import { L0, L1 } from "./pengantar.js";
import "./pengantar3.css";

/** Pengantar, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;

function P16() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pg16 o-sec o-wrap" ref={ref}>
      <div className="o-pg16-word">
        <span className="o-sr">Bismillah</span>
        {[5, 4, 3, 2, 1, 0].map((k) => (
          <span key={k} aria-hidden="true" className={k ? "g" : "m"} style={st({ "--k": k })}>
            Bismillah
          </span>
        ))}
      </div>
      <p className="o-p o-pg16-p">{L0}</p>
      <p className="o-p o-pg16-p">{L1}</p>
    </div>
  );
}

function P17() {
  const [flip, setFlip] = useState(false);
  return (
    <div className="o-pg17 o-sec o-wrap">
      <button
        type="button"
        className={`o-pg17-card ${flip ? "on" : ""}`}
        aria-label={flip ? "Lihat foto" : "Baca surat"}
        onClick={() => setFlip(!flip)}
      >
        <span className="o-pg17-f">
          <Foto id={1} className="o-cover" />
          <Script className="o-pg17-hi">Salam dari kami</Script>
          <span className="o-lbl o-pg17-tap">Ketuk untuk membalik</span>
        </span>
        <span className="o-pg17-b">
          <span className="o-pg17-msg">
            <span className="o-pg17-p">{L0}</span>
            <span className="o-pg17-p">{L1}</span>
            <Script className="o-pg17-s">{names}</Script>
          </span>
          <span className="o-pg17-addr">
            <span className="o-pg17-st">H&amp;R</span>
            <span>Kepada</span>
            <span>{I.guest.name}</span>
            <span />
          </span>
        </span>
      </button>
    </div>
  );
}

const STEPS = ["Bismillah", "Sejak 2013", "Ratusan kilometer", "Berjalan bersama"];
function P18() {
  const [ref, i] = useStep<HTMLDivElement>(STEPS.length + 1);
  return (
    <div className="o-pin o-pg18" ref={ref} style={st({ "--len": "380vh" })}>
      <div className="o-stick o-wrap o-pg18-in">
        {STEPS.map((w, k) => (
          <h2 key={w} className={`o-pg18-w ${k === i ? "on" : k < i ? "past" : ""}`}>
            {w}
          </h2>
        ))}
        <div className={`o-pg18-end ${i >= STEPS.length ? "on" : ""}`}>
          <p className="o-p">{L0}</p>
          <Script className="o-pg18-s">{names}</Script>
        </div>
        <div className="o-pg18-dots" aria-hidden="true">
          {[...STEPS, "x"].map((w, k) => (
            <i key={w} className={k <= i ? "on" : ""} />
          ))}
        </div>
      </div>
    </div>
  );
}

function P19() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pg19" ref={ref}>
      <Foto id={4} className="o-cover o-pg19-ph" />
      <div className="o-wrap o-pg19-grid">
        <div className="o-pg19-vellum">
          <Lbl>Bismillahirrahmanirrahim</Lbl>
          <p>{L0}</p>
          <p>{L1}</p>
          <Script className="o-pg19-s">{names}</Script>
        </div>
      </div>
    </div>
  );
}

function Mark({ kind, children }: { kind: "o" | "u" | "w"; children: ReactNode }) {
  return (
    <span className={`o-pg20-m ${kind}`}>
      {children}
      <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
        {kind === "o" && (
          <path
            pathLength={1}
            d="M100 4 C 170 2, 198 22, 190 38 C 180 58, 40 60, 12 44 C -6 32, 20 6, 120 8"
          />
        )}
        {kind === "u" && <path pathLength={1} d="M2 52 C 50 46, 120 58, 198 48" />}
        {kind === "w" && (
          <path
            pathLength={1}
            d="M2 50 Q 15 40, 28 50 T 54 50 T 80 50 T 106 50 T 132 50 T 158 50 T 184 50 T 198 48"
          />
        )}
      </svg>
    </span>
  );
}
function split(text: string, keys: [string, "o" | "u" | "w"][]): ReactNode[] {
  let rest = text;
  const out: ReactNode[] = [];
  for (const [k, kind] of keys) {
    const at = rest.indexOf(k);
    if (at < 0) continue;
    out.push(rest.slice(0, at));
    out.push(
      <Mark key={k} kind={kind}>
        {k}
      </Mark>,
    );
    rest = rest.slice(at + k.length);
  }
  out.push(rest);
  return out;
}
function P20() {
  return (
    <div className="o-pg20 o-sec o-wrap">
      <Lbl>Pengantar</Lbl>
      <p className="o-pg20-t" data-rv>
        {split(L0, [
          ["2013", "o"],
          ["ratusan kilometer", "w"],
          ["berjalan bersama", "u"],
        ])}
      </p>
      <p className="o-p o-pg20-p">{L1}</p>
      <Script className="o-pg20-s">{names}</Script>
    </div>
  );
}

export const PENGANTAR3: Opsi[] = [
  { nama: "Jejak kata", ref: "Codrops Scroll-Driven Ghost Trails (GSAP)", C: P16 },
  { nama: "Kartu pos dibalik", ref: "21st.dev Flip Reveal, Viewfinder Flip", C: P17 },
  {
    nama: "Satu frasa per layar",
    ref: "Codrops Kinetic Typography, 21st.dev Scroll Choreography",
    C: P18,
  },
  {
    nama: "Kertas kalkir di atas foto",
    ref: "Refero Dries Bos (vellum), Awwwards NganoYoshihiro",
    C: P19,
  },
  { nama: "Coretan pena", ref: "21st.dev Text Highlight, Rough Notation", C: P20 },
];
