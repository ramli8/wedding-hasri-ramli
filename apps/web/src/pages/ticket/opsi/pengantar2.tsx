import type { CSSProperties } from "react";
import { Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import { AYAT, L0, L1 } from "./pengantar.js";
import "./pengantar2.css";

/** Pengantar, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;

const CH = [...L0];
function P11() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pg11" ref={ref} style={st({ "--len": "260vh", "--n": CH.length })}>
      <div className="o-stick o-wrap o-pg11-in">
        <Lbl>Bismillahirrahmanirrahim</Lbl>
        <p className="o-pg11-txt">
          <span className="o-sr">{L0}</span>
          {CH.map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan huruf tetap
            <span key={i} aria-hidden="true" style={st({ "--i": i })}>
              {c}
            </span>
          ))}
          <i className="o-pg11-caret" aria-hidden="true" />
        </p>
      </div>
    </div>
  );
}

const DRAFT: { a: string; del: string; ins: string; b: string }[] = [
  { a: "Dengan", del: "hormat", ins: "memohon rahmat Allah SWT,", b: "" },
  { a: "kami", del: "memberitahukan", ins: "mengundang", b: "Anda" },
  { a: "untuk", del: "datang", ins: "menyaksikan dan mendoakan", b: "" },
  { a: "pernikahan kami,", del: "kelak", ins: "21 Mei 2027.", b: "" },
];
function P12() {
  return (
    <div className="o-pg12 o-sec o-wrap">
      <Lbl>Draf terakhir</Lbl>
      <div className="o-pg12-lines">
        {DRAFT.map((d, i) => (
          <p key={d.del} className="o-pg12-l" data-rv style={st({ "--d": i * 3 })}>
            {d.a} <del>{d.del}</del> <ins>{d.ins}</ins> {d.b}
          </p>
        ))}
      </div>
      <p className="o-p o-pg12-p">{L1}</p>
      <Script className="o-pg12-s">{names}</Script>
    </div>
  );
}

const SLIT = ["Dua orang,", "satu kisah,", "satu hari", "yang kami tunggu."];
function P13() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pg13 o-sec" ref={ref}>
      <div className="o-wrap">
        <Lbl>Pengantar</Lbl>
      </div>
      <div className="o-pg13-lines">
        <span className="o-sr">{SLIT.join(" ")}</span>
        {SLIT.map((t, i) => (
          <div key={t} className="o-pg13-l" aria-hidden="true" style={st({ "--i": i })}>
            <span className="t">{t}</span>
            <span className="b">{t}</span>
            <span className="ghost">{t}</span>
          </div>
        ))}
      </div>
      <div className="o-wrap">
        <p className="o-p o-pg13-p">{L0}</p>
      </div>
    </div>
  );
}

function P14() {
  return (
    <div className="o-pg14 o-sec o-wrap">
      <div className="o-pg14-fold" data-rv>
        <div className="o-pg14-pn l">
          <Lbl>QS Ar-Rum: 21</Lbl>
          <p className="o-pg14-ayat">“{AYAT}”</p>
        </div>
        <div className="o-pg14-pn c">
          <Foto id={4} className="o-pg14-ph" />
          <p className="o-pg14-p">{L0}</p>
        </div>
        <div className="o-pg14-pn r">
          <p className="o-pg14-p">{L1}</p>
          <Script className="o-pg14-s">{names}</Script>
        </div>
      </div>
    </div>
  );
}

function P15() {
  return (
    <div className="o-pg15 o-sec o-wrap">
      <div className="o-pg15-card" data-rv>
        <div className="o-pg15-stamp" aria-hidden="true">
          <Foto id={1} className="o-cover" />
          <span>H&amp;R 2027</span>
        </div>
        <div className="o-pg15-mark" aria-hidden="true">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <defs>
              <path id="o-pg15-c" d="M100 100 m-74 0 a74 74 0 1 1 148 0 a74 74 0 1 1 -148 0" />
            </defs>
            <circle cx="100" cy="100" r="92" />
            <circle cx="100" cy="100" r="58" />
            <text>
              <textPath href="#o-pg15-c">
                JAKARTA · HARI BAHAGIA · JAKARTA · HARI BAHAGIA ·
              </textPath>
            </text>
            <text x="100" y="96" textAnchor="middle" className="d">
              21.05
            </text>
            <text x="100" y="122" textAnchor="middle" className="d">
              2027
            </text>
          </svg>
        </div>
        <Lbl>Kepada {I.guest.name}</Lbl>
        <p className="o-pg15-p">{L0}</p>
        <p className="o-pg15-p">{L1}</p>
        <Script className="o-pg15-s">{names}</Script>
      </div>
    </div>
  );
}

export const PENGANTAR2: Opsi[] = [
  { nama: "Mesin ketik", ref: "21st.dev Typer, Type Testimonial", C: P11 },
  { nama: "Coretan draf", ref: "21st.dev Second Draft Text", C: P12 },
  { nama: "Baris terbelah", ref: "21st.dev Slit Type FAQ, Dual Wipe Reveal", C: P13 },
  { nama: "Kartu lipat tiga", ref: "21st.dev Journal Spread, kartu undangan trifold", C: P14 },
  { nama: "Surat berperangko", ref: "21st.dev Stamp Seal, Refero Cori Corinne", C: P15 },
];
