import type { CSSProperties } from "react";
import { Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import { CREDITS, MSG } from "./penutup.js";
import "./penutup3.css";

/** Penutup, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;

function P16() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pt16 o-sec" ref={ref}>
      <div className="o-pt16-word">
        <span className="o-sr">Terima kasih</span>
        {[6, 5, 4, 3, 2, 1, 0].map((k) => (
          <span key={k} aria-hidden="true" className={k ? "g" : "m"} style={st({ "--k": k })}>
            Terima kasih
          </span>
        ))}
      </div>
      <div className="o-wrap o-pt16-foot">
        <p className="o-p">{MSG}</p>
        <Script className="o-pt16-s">{names}</Script>
      </div>
    </div>
  );
}

function P17() {
  const list = [...CREDITS, ...CREDITS];
  return (
    <div className="o-pt17 o-sec o-wrap">
      <div className="o-pt17-win">
        <div className="o-pt17-roll">
          {list.map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: daftar diulang untuk efek bergulir
            <div key={i} className="o-pt17-it" aria-hidden={i >= CREDITS.length}>
              <Lbl>{c.role}</Lbl>
              {c.names.map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="o-pt17-end">
        <p className="o-p">{MSG}</p>
        <Script className="o-pt17-s">{names}</Script>
      </div>
    </div>
  );
}

function P18() {
  return (
    <div className="o-pt18 o-sec o-wrap">
      <figure className="o-pt18-pol" data-rv>
        <div className="o-pt18-ph">
          <Foto id={4} alt={names} className="o-cover" />
          <span className="o-pt18-dev" aria-hidden="true" />
        </div>
        <figcaption>
          <Script className="o-pt18-s">Sampai jumpa!</Script>
          <span>21.05.2027</span>
        </figcaption>
      </figure>
      <p className="o-p o-pt18-msg">{MSG}</p>
    </div>
  );
}

function P19() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pt19" ref={ref} style={st({ "--len": "240vh" })}>
      <div className="o-stick o-pt19-in">
        <div className="o-pt19-sky a" />
        <div className="o-pt19-sky b" />
        <div className="o-pt19-sky c" />
        <span className="o-pt19-sun" aria-hidden="true" />
        <div className="o-pt19-hill" aria-hidden="true" />
        <div className="o-wrap o-pt19-txt">
          <Lbl>Hingga senja nanti</Lbl>
          <Script className="o-pt19-n">{names}</Script>
          <p>{MSG}</p>
        </div>
      </div>
    </div>
  );
}

function P20() {
  return (
    <div className="o-pt20 o-sec o-wrap">
      <div className="o-pt20-sheet" data-rv>
        <p className="o-pt20-msg">{MSG}</p>
        <span className="o-pt20-with">Dengan cinta,</span>
        <div className="o-pt20-signs">
          {[I.bride, I.groom].map((p, i) => (
            <div key={p.short} className="o-pt20-sg">
              <svg
                viewBox="0 0 600 180"
                role="img"
                aria-label={p.short}
                className={i ? "two" : "one"}
              >
                <text x="20" y="130">
                  {p.short}
                </text>
              </svg>
              <span className="o-pt20-line" />
              <Lbl>{p.full}</Lbl>
            </div>
          ))}
        </div>
        <Lbl className="o-pt20-date">{I.city}, 21 Mei 2027</Lbl>
      </div>
    </div>
  );
}

export const PENUTUP3: Opsi[] = [
  { nama: "Jejak terima kasih", ref: "Codrops Typography That Leaves a Trace", C: P16 },
  { nama: "Nama bergulir pelan", ref: "21st.dev Scroll Reel, credits roll", C: P17 },
  {
    nama: "Polaroid yang muncul",
    ref: "21st.dev Photo Box, foto instan yang muncul pelan",
    C: P18,
  },
  { nama: "Senja", ref: "21st.dev Meadow Rise, Static Mesh Gradient Sunset", C: P19 },
  { nama: "Tanda tangan berdua", ref: "21st.dev Signature Pen Footer, Signature", C: P20 },
];
