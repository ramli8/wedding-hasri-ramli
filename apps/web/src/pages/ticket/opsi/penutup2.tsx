import type { CSSProperties } from "react";
import { Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import { FAM, MSG } from "./penutup.js";
import "./penutup2.css";

/** Penutup, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;

function P11() {
  return (
    <div className="o-pt11 o-sec o-wrap">
      <div className="o-pt11-tix" data-rv>
        <div className="o-pt11-main">
          <Lbl>Akhir undangan</Lbl>
          <Script className="o-pt11-s">Terima kasih</Script>
          <p>{MSG}</p>
        </div>
        <div className="o-pt11-stub">
          <b>{names}</b>
          <span>21.05.2027</span>
          <Lbl>Simpan potongan ini</Lbl>
        </div>
      </div>
    </div>
  );
}

function P12() {
  return (
    <div className="o-pt12 o-sec o-wrap">
      <div className="o-pt12-letter" data-rv>
        <Lbl>Dengan hormat dan terima kasih</Lbl>
        <p className="o-pt12-p">{MSG}</p>
        <p className="o-pt12-p">Wassalamu’alaikum warahmatullahi wabarakatuh.</p>
        <Script className="o-pt12-s">{names}</Script>
        <div className="o-pt12-seal" aria-hidden="true">
          <span>H&amp;R</span>
        </div>
      </div>
    </div>
  );
}

function P13() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pt13" ref={ref} style={st({ "--len": "220vh" })}>
      <div className="o-stick">
        <svg
          className="o-pt13-trail"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            pathLength={1}
            d="M-40 520 C 200 520, 260 300, 420 330 S 620 520, 760 300 S 900 80, 1060 90"
          />
        </svg>
        <div className="o-pt13-plane" aria-hidden="true">
          <svg viewBox="0 0 64 48" aria-hidden="true">
            <path d="M2 22 L62 2 L40 46 L30 30 Z" />
            <path d="M30 30 L62 2" />
            <path d="M30 30 L28 42 L40 46" />
          </svg>
        </div>
        <div className="o-wrap o-pt13-txt">
          <Lbl>Sampai jumpa</Lbl>
          <h2 className="o-h2">
            21 Mei <em>2027</em>
          </h2>
          <p className="o-p">{MSG}</p>
          <Script className="o-pt13-s">{names}</Script>
        </div>
      </div>
    </div>
  );
}

function P14() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pt14" ref={ref} style={st({ "--len": "230vh" })}>
      <div className="o-stick">
        <Foto id={1} alt={names} className="o-cover o-pt14-ph" />
        <div className="o-pt14-end">
          <Script className="o-pt14-n">{names}</Script>
          <Lbl>21 · 05 · 2027</Lbl>
        </div>
        <div className="o-pt14-sheet">
          <div className="o-wrap o-pt14-in">
            <Lbl>Terima kasih</Lbl>
            <p className="o-pt14-msg">{MSG}</p>
            <div className="o-pt14-fam">
              {FAM.map((c) => (
                <div key={c.role}>
                  <Lbl>{c.role}</Lbl>
                  {c.names.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </div>
              ))}
            </div>
            <Lbl className="o-pt14-hint">Gulir terus</Lbl>
          </div>
        </div>
      </div>
    </div>
  );
}

function P15() {
  return (
    <div className="o-pt15 o-sec o-wrap">
      <div className="o-pt15-grid">
        <div className="o-pt15-badge" aria-hidden="true">
          <svg viewBox="0 0 300 300" aria-hidden="true">
            <defs>
              <path id="o-pt15-c" d="M150 150 m-118 0 a118 118 0 1 1 236 0 a118 118 0 1 1 -236 0" />
            </defs>
            <text>
              <textPath href="#o-pt15-c">
                TERIMA KASIH ✦ SAMPAI JUMPA ✦ TERIMA KASIH ✦ SAMPAI JUMPA ✦
              </textPath>
            </text>
          </svg>
          <span className="o-pt15-mono">
            H<i>&amp;</i>R
          </span>
        </div>
        <div className="o-pt15-txt">
          <Lbl>Penutup</Lbl>
          <p className="o-pt15-msg">{MSG}</p>
          <Script className="o-pt15-s">{names}</Script>
          <Lbl>Jumat, 21 Mei 2027 · {I.city}</Lbl>
        </div>
      </div>
    </div>
  );
}

export const PENUTUP2: Opsi[] = [
  { nama: "Potongan tiket terima kasih", ref: "21st.dev Ticket Stub Footer", C: P11 },
  { nama: "Surat bercap lilin", ref: "21st.dev Stamp Seal, Refero Daniela & Moe", C: P12 },
  { nama: "Pesawat kertas", ref: "21st.dev Paper Plane Drawer Footer", C: P13 },
  {
    nama: "Lembar terangkat, foto di bawah",
    ref: "21st.dev Meadow Rise Footer, Sticky Footer reveal",
    C: P14,
  },
  { nama: "Lencana berputar", ref: "21st.dev Starburst Thanks Footer, Curved Text Loop", C: P15 },
];
