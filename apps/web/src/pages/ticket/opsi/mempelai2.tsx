import { type CSSProperties, useState } from "react";
import { Foto, Lbl, type Opsi, PAIR, Script } from "./kit.js";
import { Ig, Info, ROLE } from "./mempelai.js";
import "./mempelai2.css";

/** Mempelai, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const [B, G] = PAIR;

function P11() {
  return (
    <div className="o-mp11 o-sec o-wrap">
      <header className="o-mp-hd">
        <Lbl>Mempelai</Lbl>
        <h2 className="o-h2">
          Dua <em>sampul</em>
        </h2>
      </header>
      <div className="o-mp11-row">
        {PAIR.map((p, i) => (
          <article key={p.short} className="o-mp11-cov" data-rv style={st({ "--d": i * 2 })}>
            <Foto id={p.pic} alt={p.full} className="o-cover" />
            <span className="o-mp11-mast">{p.short}</span>
            <span className="o-mp11-ed">{ROLE[i]}</span>
            <div className="o-mp11-lines">
              <b>{p.full}</b>
              <span>{p.parents}</span>
              <Ig p={p} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P12() {
  const [v, setV] = useState(50);
  if (!B || !G) return null;
  return (
    <div className="o-mp12 o-sec o-wrap">
      <header className="o-mp-hd c">
        <Lbl>Geser untuk berkenalan</Lbl>
        <h2 className="o-h2">
          {B.short} <em>&amp;</em> {G.short}
        </h2>
      </header>
      <div className="o-mp12-frame" style={st({ "--v": v })}>
        <Foto id={G.pic} alt={G.full} className="o-cover" />
        <div className="o-mp12-top">
          <div className="o-mp12-inner">
            <Foto id={B.pic} alt={B.full} className="o-cover" />
          </div>
        </div>
        <div className="o-mp12-bar" aria-hidden="true">
          <i>‹ ›</i>
        </div>
        <span className="o-mp12-tag l">{B.short}</span>
        <span className="o-mp12-tag r">{G.short}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={v}
          aria-label="Geser foto mempelai"
          onChange={(e) => setV(Number(e.target.value))}
        />
      </div>
      <div className="o-mp12-info">
        <Info p={B} i={0} />
        <Info p={G} i={1} />
      </div>
    </div>
  );
}

function P13() {
  const [open, setOpen] = useState(false);
  if (!B || !G) return null;
  return (
    <div className="o-mp13 o-sec o-wrap">
      <div className={`o-mp13-book ${open ? "on" : ""}`}>
        <div className="o-mp13-pg l">
          <Foto id={B.pic} alt={B.full} className="o-mp13-ph" />
          <Info p={B} i={0} />
        </div>
        <div className="o-mp13-pg r">
          <Foto id={G.pic} alt={G.full} className="o-mp13-ph" />
          <Info p={G} i={1} />
        </div>
        <button
          type="button"
          className="o-mp13-cover"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="f">
            <Lbl>Buku kecil tentang</Lbl>
            <Script className="o-mp13-s">
              {B.short} &amp; {G.short}
            </Script>
            <span className="o-lbl o-mp13-tap">Ketuk untuk membuka</span>
          </span>
          <span className="b" />
        </button>
      </div>
    </div>
  );
}

function P14() {
  if (!B || !G) return null;
  const rows: [string, string, string][] = [
    ["Nama lengkap", B.full, G.full],
    ["Panggilan", B.short, G.short],
    ["Orang tua", B.parents, G.parents],
    ["Pekerjaan", B.role, G.role],
  ];
  return (
    <div className="o-mp14 o-sec o-wrap">
      <header className="o-mp-hd">
        <Lbl>Mempelai</Lbl>
        <h2 className="o-h2">
          Data <em>diri</em>
        </h2>
      </header>
      <div className="o-mp14-tbl" data-rv>
        <div className="o-mp14-r head">
          <span />
          {PAIR.map((p, i) => (
            <div key={p.short} className="o-mp14-ph">
              <Foto id={p.pic} alt={p.full} className="o-cover" />
              <Lbl>{ROLE[i]}</Lbl>
            </div>
          ))}
        </div>
        {rows.map(([k, a, b]) => (
          <div key={k} className="o-mp14-r">
            <Lbl>{k}</Lbl>
            <span>{a}</span>
            <span>{b}</span>
          </div>
        ))}
        <div className="o-mp14-r">
          <Lbl>Instagram</Lbl>
          <Ig p={B} />
          <Ig p={G} />
        </div>
      </div>
    </div>
  );
}

function P15() {
  return (
    <div className="o-mp15 o-sec o-wrap">
      <header className="o-mp-hd c">
        <Lbl>Mempelai</Lbl>
        <h2 className="o-h2">
          Kami <em>berdua</em>
        </h2>
      </header>
      <div className="o-mp15-row">
        {PAIR.map((p, i) => (
          <div key={p.short} className="o-mp15-it" data-rv style={st({ "--d": i * 2 })}>
            <div className="o-mp15-ring">
              <svg viewBox="0 0 300 300" aria-hidden="true" className={i ? "rev" : ""}>
                <defs>
                  <path
                    id={`o-mp15-${i}`}
                    d="M150 150 m-128 0 a128 128 0 1 1 256 0 a128 128 0 1 1 -256 0"
                  />
                </defs>
                <text>
                  <textPath href={`#o-mp15-${i}`}>
                    {`${p.full} · ${ROLE[i]} · ${p.full} · ${ROLE[i]} · `.toUpperCase()}
                  </textPath>
                </text>
              </svg>
              <div className="o-mp15-ph">
                <Foto id={p.pic} alt={p.full} className="o-cover" />
              </div>
            </div>
            <Script className="o-mp15-s">{p.short}</Script>
            <span className="o-mp-par">{p.parents}</span>
            <Ig p={p} />
          </div>
        ))}
      </div>
    </div>
  );
}

export const MEMPELAI2: Opsi[] = [
  { nama: "Sampul majalah berdua", ref: "Awwwards Concept Studio (Vogue covers)", C: P11 },
  { nama: "Geser pembanding", ref: "21st.dev Split Photo Slider, Compare", C: P12 },
  { nama: "Buku dibuka", ref: "21st.dev Perspective Book, 3D Book Carousel", C: P13 },
  { nama: "Lembar data diri", ref: "Awwwards Tomoro Sugawara, Refero Miranda", C: P14 },
  { nama: "Foto bercincin teks", ref: "21st.dev Curved Text Loop, Text Path", C: P15 },
];
