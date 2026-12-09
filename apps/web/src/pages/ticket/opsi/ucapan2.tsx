import { type CSSProperties, useEffect, useState } from "react";
import { Lbl, type Opsi, Script, useScene } from "./kit.js";
import { Form, Head, initials, Note, useLetters } from "./ucapan.js";
import "./ucapan2.css";

/** Ucapan & doa, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;

function P11() {
  const s = useLetters();
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const l = s.list[i % s.list.length];
  const full = l?.text ?? "";
  useEffect(() => {
    if (n < full.length) {
      const t = setTimeout(() => setN((x) => x + 1), 38);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setI((x) => x + 1);
      setN(0);
    }, 2600);
    return () => clearTimeout(t);
  }, [n, full]);
  return (
    <div className="o-uc11 o-sec o-wrap">
      <Head />
      <div className="o-uc11-paper">
        <p className="o-uc11-t" aria-live="off">
          {full.slice(0, n)}
          <i className="o-uc11-caret" aria-hidden="true" />
        </p>
        <span className={`o-uc11-by ${n >= full.length ? "on" : ""}`}>
          — {l?.name} <small>{l?.when}</small>
        </span>
      </div>
      <Form
        onSend={(t) => {
          s.add(t);
          setI(0);
          setN(0);
        }}
      />
    </div>
  );
}

function P12() {
  const s = useLetters();
  const run = [...s.list, ...s.list];
  return (
    <div className="o-uc12 o-sec">
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-uc12-x" aria-hidden="true">
        {[0, 1].map((r) => (
          <div key={r} className={`o-uc12-band ${r ? "b" : "a"}`}>
            <div className="o-uc12-track">
              {[...run, ...run].map((l, k) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: daftar diulang untuk efek berjalan
                <span key={k}>
                  “{l.text}” <b>{l.name}</b> <i>✦</i>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <ul className="o-uc12-sr">
        {s.list.map((l) => (
          <li key={l.name + l.text}>
            {l.name}: {l.text}
          </li>
        ))}
      </ul>
      <div className="o-wrap o-uc12-f">
        <Form onSend={s.add} />
      </div>
    </div>
  );
}

const ROT = [-3, 2, -1.5, 2.5, -2.5, 1.5, -1, 3];
const BG = ["#f6ecd9", "#efe4d1", "#f3e9e0", "#e9e2d2"];
function P13() {
  const s = useLetters();
  return (
    <div className="o-uc13 o-sec o-wrap">
      <Head />
      <div className="o-uc13-board">
        {s.list.map((l, i) => (
          <figure
            key={l.name + l.text}
            className="o-uc13-n"
            data-rv
            style={st({
              "--r": `${ROT[i % ROT.length]}deg`,
              "--bgc": BG[i % BG.length] ?? "#f6ecd9",
              "--d": i % 4,
            })}
          >
            <span className="o-uc13-tape" aria-hidden="true" />
            <blockquote>{l.text}</blockquote>
            <figcaption>
              <Script className="o-uc13-s">{l.name}</Script>
              <span>{l.when}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="o-uc13-f">
        <Form onSend={s.add} />
      </div>
    </div>
  );
}

function P14() {
  const s = useLetters();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="o-uc14 o-sec o-wrap">
      <Head />
      <div className="o-uc14-pile">
        {s.list.map((l, i) => {
          const k = l.name + l.text;
          const on = open === k;
          return (
            <div key={k} className={`o-uc14-env ${on ? "on" : ""}`} style={st({ "--d": i })}>
              <button
                type="button"
                className="o-uc14-front"
                aria-expanded={on}
                onClick={() => setOpen(on ? null : k)}
              >
                <span className="o-uc14-seal">{initials(l.name)}</span>
                <span className="o-uc14-from">
                  <Lbl>Dari</Lbl>
                  <b>{l.name}</b>
                </span>
                <Lbl>{on ? "Tutup" : "Buka"}</Lbl>
              </button>
              {on && (
                <div className="o-uc14-letter">
                  <p>{l.text}</p>
                  <span>{l.when}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Form onSend={s.add} />
    </div>
  );
}

const DEPTH = [0.6, 1.4, 0.9, 1.8, 0.5, 1.2, 1.6, 0.8];
function P15() {
  const s = useLetters();
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-uc15 o-sec" ref={ref}>
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-uc15-field o-wrap">
        {s.list.slice(0, 8).map((l, i) => (
          <div
            key={l.name + l.text}
            className={`o-uc15-it ${i % 2 ? "r" : ""}`}
            style={st({ "--z": DEPTH[i % DEPTH.length] ?? 1 })}
          >
            <Note l={l} />
          </div>
        ))}
      </div>
      <div className="o-wrap o-uc15-f">
        <Form onSend={s.add} />
      </div>
    </div>
  );
}

export const UCAPAN2: Opsi[] = [
  { nama: "Mesin ketik", ref: "21st.dev Type Testimonial, Typer", C: P11 },
  { nama: "Pita bersilang", ref: "21st.dev Diagonal Marquee Carousel", C: P12 },
  { nama: "Papan berselotip", ref: "21st.dev Footer Taped Design, Sticker Slap", C: P13 },
  { nama: "Amplop dibuka satu-satu", ref: "21st.dev Envelope Thank You, Collapsing Cards", C: P14 },
  { nama: "Kertas melayang", ref: "21st.dev Parallax Floating, Floating Card Gallery", C: P15 },
];
