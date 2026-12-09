import { type CSSProperties, useState } from "react";
import { Lbl, type Opsi, Script } from "./kit.js";
import { Form, Head, initials, Note, useLetters } from "./ucapan.js";
import "./ucapan3.css";

/** Ucapan & doa, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;

function P16() {
  const s = useLetters();
  return (
    <div className="o-uc16 o-sec o-wrap">
      <div className="o-uc16-grid">
        <div>
          <Head center={false} />
          <Form onSend={s.add} />
        </div>
        <div className="o-uc16-stream">
          {s.list.map((l, i) => (
            <div
              key={l.name + l.text}
              className="o-uc16-b"
              style={st({ "--i": i, "--n": s.list.length, "--x": `${(i * 37) % 30}%` })}
            >
              <span className="o-uc16-av">{initials(l.name)}</span>
              <p>
                <b>{l.name}</b> {l.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P17() {
  const s = useLetters();
  const [top, setTop] = useState(0);
  const n = s.list.length;
  return (
    <div className="o-uc17 o-sec o-wrap">
      <Head />
      <div className="o-uc17-fan">
        {s.list.map((l, i) => {
          const d = i - (n - 1) / 2;
          return (
            <button
              key={l.name + l.text}
              type="button"
              className={`o-uc17-card ${top === i ? "on" : ""}`}
              style={st({ "--d": d })}
              onClick={() => setTop(i)}
            >
              <Note l={l} />
            </button>
          );
        })}
      </div>
      <p className="o-lbl o-uc-c">Ketuk kartu untuk membaca</p>
      <Form onSend={s.add} compact />
    </div>
  );
}

function P18() {
  const s = useLetters();
  return (
    <div className="o-uc18 o-sec o-wrap">
      <div className="o-uc18-paper">
        <div className="o-uc18-mast">
          <span>Edisi 21.05.2027</span>
          <h2>Kabar Bahagia</h2>
          <span>Kolom ucapan &amp; doa</span>
        </div>
        <div className="o-uc18-cols">
          {s.list.map((l) => (
            <article key={l.name + l.text} className="o-uc18-ad" data-rv>
              <h3>{l.name}</h3>
              <p>{l.text}</p>
              <span>{l.when}</span>
            </article>
          ))}
        </div>
      </div>
      <div className="o-uc18-f">
        <Form onSend={s.add} />
      </div>
    </div>
  );
}

function P19() {
  const s = useLetters();
  const [open, setOpen] = useState(false);
  return (
    <div className="o-uc19 o-sec o-wrap">
      <Head />
      <div className={`o-uc19-card ${open ? "on" : ""}`}>
        <div className="o-uc19-inside">
          <Lbl>Dari para tamu</Lbl>
          <div className="o-uc19-list">
            {s.list.map((l) => (
              <p key={l.name + l.text}>
                “{l.text}” <b>— {l.name}</b>
              </p>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="o-uc19-cover"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="f">
            <Script className="o-uc19-s">Doa untuk kalian</Script>
            <span className="o-lbl">{open ? "Tutup kartu" : "Buka kartu"}</span>
          </span>
          <span className="b" />
        </button>
      </div>
      <div className="o-uc19-f">
        <Form onSend={s.add} compact />
      </div>
    </div>
  );
}

function P20() {
  const s = useLetters();
  return (
    <div className="o-uc20 o-sec o-wrap">
      <div className="o-uc20-grid">
        <div className="o-uc20-side">
          <Head center={false} />
          <Form onSend={s.add} />
        </div>
        <ol className="o-uc20-line">
          {s.list.map((l, i) => (
            <li key={l.name + l.text} data-rv style={st({ "--d": i })}>
              <span className="o-uc20-when">{l.when}</span>
              <span className="o-uc20-dot" />
              <div>
                <b>{l.name}</b>
                <p>{l.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export const UCAPAN3: Opsi[] = [
  { nama: "Gelembung melayang naik", ref: "21st.dev Floating Symbols, live chat stream", C: P16 },
  { nama: "Kipas kartu", ref: "21st.dev Card Fan, Guideline Fan", C: P17 },
  { nama: "Kolom koran", ref: "21st.dev Halftone Newspaper, Refero Miranda (broadsheet)", C: P18 },
  { nama: "Kartu ucapan dibuka", ref: "21st.dev 3D Book Carousel, Greeting Card", C: P19 },
  { nama: "Garis waktu ucapan", ref: "21st.dev Timeline, Changelog Timeline", C: P20 },
];
