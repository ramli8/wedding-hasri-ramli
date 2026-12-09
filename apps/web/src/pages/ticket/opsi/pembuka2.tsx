import type { CSSProperties } from "react";
import type { PhotoId } from "../issue/photos.js";
import { Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import "./pembuka2.css";

/** Pembuka, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;

function P11() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pb11" ref={ref} style={st({ "--len": "240vh" })}>
      <div className="o-stick">
        <Foto id={1} alt={names} className="o-cover o-pb11-bg" />
        <div className="o-pb11-mid">
          <Lbl>Jumat · 21 Mei 2027</Lbl>
        </div>
        <div className="o-pb11-door l">
          <span className="o-pb11-n">{I.bride.short}</span>
          <Lbl>Bismillah</Lbl>
        </div>
        <div className="o-pb11-door r">
          <span className="o-pb11-n">{I.groom.short}</span>
          <Lbl>Jakarta</Lbl>
        </div>
      </div>
    </div>
  );
}

function P12() {
  return (
    <div className="o-pb12 o-sec o-wrap">
      <div className="o-pb12-sheet" data-rv>
        <div className="o-pb12-top">
          <h2 className="o-pb12-h">Undangan</h2>
          <dl className="o-pb12-spec">
            <div>
              <dt>Tanggal</dt>
              <dd>2027.05.21 (Jum)</dd>
            </div>
            <div>
              <dt>Akad</dt>
              <dd>08.00 WIB</dd>
            </div>
            <div>
              <dt>Resepsi</dt>
              <dd>11.00 WIB</dd>
            </div>
            <div>
              <dt>Kota</dt>
              <dd>{I.city}</dd>
            </div>
          </dl>
        </div>
        <div className="o-pb12-photo">
          <Foto id={1} alt={names} className="o-cover" />
        </div>
        <div className="o-pb12-foot">
          <Lbl>Pernikahan</Lbl>
          <Script className="o-pb12-s">{names}</Script>
          <span className="o-pb12-v" aria-hidden="true">
            21 · 05 · 2027
          </span>
        </div>
      </div>
    </div>
  );
}

const COVERS: { id: PhotoId; k: number }[] = [
  { id: 5, k: -1 },
  { id: 4, k: 0 },
  { id: 2, k: 1 },
];
function P13() {
  return (
    <div className="o-pb13 o-sec">
      <div className="o-pb13-stage" data-rv>
        {COVERS.map((c) => (
          <figure key={c.k} className="o-pb13-cover" style={st({ "--k": c.k })}>
            <Foto id={c.id} className="o-cover" />
            <span className="o-pb13-mast">H&amp;R</span>
            <span className="o-pb13-issue">Edisi 21.05.2027</span>
            {c.k === 0 && <span className="o-pb13-line">{names}: sebuah undangan</span>}
          </figure>
        ))}
      </div>
      <div className="o-wrap o-pb13-txt">
        <Lbl>Edisi khusus</Lbl>
        <p className="o-p">Satu hari, dua keluarga, dan Anda di dalamnya.</p>
      </div>
    </div>
  );
}

const SPOTS: { id: PhotoId; x: string; y: string; r: number; s: number }[] = [
  { id: 4, x: "6%", y: "8%", r: -7, s: 1 },
  { id: 5, x: "72%", y: "4%", r: 6, s: 1.6 },
  { id: 1, x: "-2%", y: "62%", r: 5, s: 1.3 },
  { id: 2, x: "70%", y: "64%", r: -5, s: 0.8 },
  { id: 3, x: "40%", y: "80%", r: 3, s: 1.9 },
];
function P14() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pb14" ref={ref}>
      {SPOTS.map((s) => (
        <div
          key={s.id}
          className="o-pb14-pol"
          style={st({ left: s.x, top: s.y, "--r": `${s.r}deg`, "--s": s.s })}
        >
          <Foto id={s.id} className="o-cover" />
        </div>
      ))}
      <div className="o-pb14-mid">
        <Lbl>Kami menikah</Lbl>
        <Script className="o-pb14-n">{I.bride.short}</Script>
        <span className="o-pb14-amp">&amp;</span>
        <Script className="o-pb14-n">{I.groom.short}</Script>
        <Lbl>21 Mei 2027</Lbl>
      </div>
    </div>
  );
}

function P15() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pb15" ref={ref} style={st({ "--len": "220vh" })}>
      <div className="o-stick">
        <Foto id={4} alt={names} className="o-cover" />
        <Foto id={4} className="o-cover o-pb15-fog" />
        <div className="o-pb15-veil" />
        <div className="o-pb15-hint">
          <Lbl>Gulir perlahan</Lbl>
        </div>
        <div className="o-pb15-txt">
          <Script className="o-pb15-n">{names}</Script>
          <Lbl>Jumat, 21 Mei 2027</Lbl>
        </div>
      </div>
    </div>
  );
}

export const PEMBUKA2: Opsi[] = [
  { nama: "Pintu geser", ref: "21st.dev Elevator Doors Gallery, Curtain Split Hero", C: P11 },
  { nama: "Lembar spesifikasi", ref: "Awwwards Tomoro Sugawara Invitation (HM)", C: P12 },
  {
    nama: "Sampul majalah",
    ref: "Awwwards Concept Studio (Vogue covers), 21st.dev Card Fan",
    C: P13,
  },
  {
    nama: "Polaroid mengelilingi nama",
    ref: "Awwwards Lucie & Paul, 21st.dev Scattered About",
    C: P14,
  },
  { nama: "Kaca berembun", ref: "21st.dev Foggy Window Wipe, Progressive Blur", C: P15 },
];
