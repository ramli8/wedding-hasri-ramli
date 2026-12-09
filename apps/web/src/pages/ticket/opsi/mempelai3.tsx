import { type CSSProperties, useRef, useState } from "react";
import { Foto, Lbl, type Opsi, PAIR, Script, useScene } from "./kit.js";
import { Ig, Info, ROLE } from "./mempelai.js";
import "./mempelai3.css";

/** Mempelai, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const [B, G] = PAIR;

function P16() {
  const ref = useScene<HTMLDivElement>("pin");
  if (!B || !G) return null;
  return (
    <div className="o-pin o-mp16" ref={ref} style={st({ "--len": "260vh" })}>
      <div className="o-stick o-wrap o-mp16-in">
        <div className="o-mp16-venn">
          <div className="o-mp16-c l">
            <Foto id={B.pic} alt={B.full} className="o-cover" />
          </div>
          <div className="o-mp16-c r">
            <Foto id={G.pic} alt={G.full} className="o-cover" />
          </div>
          <span className="o-mp16-mid">21.05.2027</span>
        </div>
        <div className="o-mp16-names">
          <div>
            <Script className="o-mp16-s">{B.short}</Script>
            <span className="o-mp-par">{B.parents}</span>
            <Ig p={B} />
          </div>
          <div>
            <Script className="o-mp16-s">{G.short}</Script>
            <span className="o-mp-par">{G.parents}</span>
            <Ig p={G} />
          </div>
        </div>
      </div>
    </div>
  );
}

function P17() {
  const [on, setOn] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      className="o-mp17 o-sec o-wrap"
      ref={ref}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--x", `${e.clientX - r.left}px`);
        el.style.setProperty("--y", `${e.clientY - r.top}px`);
      }}
    >
      <Lbl>Mempelai</Lbl>
      {PAIR.map((p, i) => (
        <div key={p.short} className={`o-mp17-row ${on === i ? "on" : ""}`}>
          <button
            type="button"
            className="o-mp17-name"
            aria-expanded={on === i}
            onMouseEnter={() => setOn(i)}
            onMouseLeave={() => setOn(null)}
            onFocus={() => setOn(i)}
            onBlur={() => setOn(null)}
            onClick={() => setOn(on === i ? null : i)}
          >
            <span className="o-mp17-no">0{i + 1}</span>
            <span className="o-mp17-full">{p.full}</span>
          </button>
          <div className="o-mp17-meta">
            <Lbl>{ROLE[i]}</Lbl>
            <span className="o-mp-par">{p.parents}</span>
            <Ig p={p} />
          </div>
          <div className="o-mp17-inline">
            <Foto id={p.pic} alt={p.full} className="o-cover" />
          </div>
        </div>
      ))}
      <div className={`o-mp17-float ${on != null ? "on" : ""}`} aria-hidden="true">
        {PAIR.map((p, i) => (
          <Foto key={p.short} id={p.pic} className={`o-cover ${on === i ? "on" : ""}`} />
        ))}
      </div>
    </div>
  );
}

function P18() {
  return (
    <div className="o-mp18 o-sec o-wrap">
      <header className="o-mp3-hd">
        <Lbl>Mempelai</Lbl>
        <h2 className="o-mp18-h">Kedua mempelai</h2>
      </header>
      <div className="o-mp18-row">
        {PAIR.map((p, i) => (
          <article key={p.short} className="o-mp18-it" data-rv style={st({ "--d": i * 2 })}>
            <span className="o-mp18-v">{p.full}</span>
            <div className="o-mp18-arch">
              <Foto id={p.pic} alt={p.full} className="o-cover" />
            </div>
            <div className="o-mp18-txt">
              <Lbl>{ROLE[i]}</Lbl>
              <span className="o-mp-par">{p.parents}</span>
              <Ig p={p} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P19() {
  const ref = useScene<HTMLDivElement>("pin");
  if (!B || !G) return null;
  return (
    <div className="o-pin o-mp19" ref={ref} style={st({ "--len": "240vh" })}>
      <div className="o-stick o-mp19-in">
        <div className="o-mp19-half l">
          <div className="o-mp19-disc">
            <Foto id={B.pic} alt={B.full} className="o-cover" />
          </div>
        </div>
        <div className="o-mp19-half r">
          <div className="o-mp19-disc">
            <Foto id={G.pic} alt={G.full} className="o-cover" />
          </div>
        </div>
        <div className="o-mp19-mid">
          <Info p={B} i={0} />
          <span className="o-mp19-amp">&amp;</span>
          <Info p={G} i={1} />
        </div>
      </div>
    </div>
  );
}

function P20() {
  return (
    <div className="o-mp20 o-sec">
      {PAIR.map((p, i) => (
        <div key={p.short} className="o-mp20-mq" aria-hidden="true">
          <div className={`o-mp20-track ${i ? "rev" : ""}`}>
            {[0, 1, 2, 3].map((k) => (
              <span key={k} className="o-mp20-it">
                {p.full}
                <span className="o-mp20-ph">
                  <Foto id={p.pic} className="o-cover" />
                </span>
                <em>{ROLE[i]}</em>
                <i>✦</i>
              </span>
            ))}
          </div>
        </div>
      ))}
      <div className="o-wrap o-mp20-info">
        <Info p={PAIR[0]} i={0} />
        <Info p={PAIR[1]} i={1} />
      </div>
    </div>
  );
}

export const MEMPELAI3: Opsi[] = [
  { nama: "Dua lingkaran bertemu", ref: "21st.dev Circular Split Roll, diagram Venn", C: P16 },
  { nama: "Nama dengan foto melayang", ref: "21st.dev Hover Image Preview, Image Trail", C: P17 },
  {
    nama: "Lengkung tinggi + nama tegak",
    ref: "Siteinspire Tara Guerard Soirée, Refero mostlikely",
    C: P18,
  },
  { nama: "Lingkaran terbelah", ref: "21st.dev Circular Split Roll, Dual Wipe Reveal", C: P19 },
  { nama: "Nama lengkap berjalan", ref: "21st.dev Marquee Cards, Fashion Video Marquee", C: P20 },
];
