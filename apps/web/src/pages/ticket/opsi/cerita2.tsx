import { type CSSProperties, useEffect, useState } from "react";
import { CH, Head, Text } from "./cerita.js";
import { Foto, Lbl, type Opsi, Script } from "./kit.js";
import "./cerita2.css";

/** Cerita kami, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const N = CH.length;

function P11() {
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const c = CH[i] ?? CH[0];
  const p = prev == null ? null : CH[prev];
  const go = (d: number) => {
    setPrev(i);
    setI((x) => (x + d + N) % N);
  };
  if (!c) return null;
  return (
    <div className="o-cr11 o-sec o-wrap">
      <Head center />
      <div className="o-cr11-book">
        <div className="o-cr11-pg l">
          <Foto id={c.pic} className="o-cover" key={`f${i}`} />
          <span className="o-cr11-yr">{c.year}</span>
        </div>
        <div className="o-cr11-pg r">
          <Text c={c} i={i} />
          <Script className="o-cr11-q">{c.quote}</Script>
          <span className="o-lbl o-cr11-no">
            {i + 1} / {N}
          </span>
        </div>
        {p && (
          <div className="o-cr11-leaf" key={`l${i}`} aria-hidden="true">
            <div className="o-cr11-pg r">
              <Text c={p} i={prev ?? 0} />
            </div>
          </div>
        )}
      </div>
      <div className="o-cr11-nav">
        <button type="button" className="o-chip" onClick={() => go(-1)}>
          ← Sebelumnya
        </button>
        <button type="button" className="o-chip" onClick={() => go(1)}>
          Balik halaman →
        </button>
      </div>
    </div>
  );
}

function P12() {
  const [i, setI] = useState(0);
  const c = CH[i] ?? CH[0];
  if (!c) return null;
  return (
    <div className="o-cr12 o-sec o-wrap">
      <Head />
      <div className="o-cr12-route" style={st({ "--i": i, "--n": N })}>
        <span className="o-cr12-line" />
        <span className="o-cr12-train" aria-hidden="true" />
        {CH.map((x, k) => (
          <button
            key={x.year + x.title}
            type="button"
            className={`o-cr12-st ${k <= i ? "on" : ""}`}
            aria-pressed={k === i}
            onClick={() => setI(k)}
          >
            <i />
            <b>{x.year}</b>
            <span>{x.place}</span>
          </button>
        ))}
      </div>
      <div className="o-cr12-card" key={i}>
        <div className="o-cr12-ph">
          <Foto id={c.pic} className="o-cover" />
        </div>
        <Text c={c} i={i} />
      </div>
    </div>
  );
}

function P13() {
  const [i, setI] = useState(N - 1);
  return (
    <div className="o-cr13 o-sec o-wrap">
      <Head />
      <div className="o-cr13-cab">
        {CH.map((c, k) => (
          <div
            key={c.year + c.title}
            className={`o-cr13-f ${k === i ? "on" : ""}`}
            style={st({ "--k": k, "--n": N })}
          >
            <button
              type="button"
              className="o-cr13-tab"
              aria-pressed={k === i}
              onClick={() => setI(k)}
            >
              {c.year}
            </button>
            <div className="o-cr13-body" aria-hidden={k !== i}>
              <div className="o-cr13-ph">
                <Foto id={c.pic} className="o-cover" />
              </div>
              <Text c={c} i={k} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const ROT = [-3, 2.5, -1.5, 3, -2.5, 1.5];
function P14() {
  return (
    <div className="o-cr14 o-sec o-wrap">
      <Head center />
      <div className="o-cr14-book">
        {CH.map((c, i) => (
          <div
            key={c.year + c.title}
            className={`o-cr14-sp ${i % 2 ? "r" : ""}`}
            data-rv
            style={st({ "--r": `${ROT[i] ?? 0}deg` })}
          >
            <figure className="o-cr14-ph">
              <span className="o-cr14-tape" aria-hidden="true" />
              <Foto id={c.pic} className="o-cover" />
            </figure>
            <div className="o-cr14-note">
              <span className="o-cr14-yr">{c.year}</span>
              <h3>{c.title}</h3>
              <p>{c.short}</p>
              <Script className="o-cr14-q">{c.quote}</Script>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function P15() {
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: i memulai ulang pengatur waktu tiap bab
  useEffect(() => {
    if (pause) return;
    const t = setTimeout(() => setI((x) => (x + 1) % N), 5000);
    return () => clearTimeout(t);
  }, [i, pause]);
  const c = CH[i] ?? CH[0];
  if (!c) return null;
  return (
    <div className="o-cr15 o-sec o-wrap">
      <div className="o-cr15-grid">
        <div>
          <Head />
          <p className="o-p o-cr15-p">
            Ketuk sisi kanan untuk lanjut, sisi kiri untuk kembali. Tahan untuk berhenti.
          </p>
        </div>
        <div
          className="o-cr15-story"
          onPointerDown={() => setPause(true)}
          onPointerUp={() => setPause(false)}
          onPointerLeave={() => setPause(false)}
        >
          <Foto id={c.pic} className="o-cover" key={`p${i}`} />
          <div className="o-cr15-bars">
            {CH.map((x, k) => (
              <span key={x.year + x.title} className={k < i ? "done" : k === i ? "now" : ""}>
                <i key={k === i ? `n${i}` : "x"} className={pause ? "hold" : ""} />
              </span>
            ))}
          </div>
          <div className="o-cr15-top">
            <b>H &amp; R</b>
            <span>{c.year}</span>
          </div>
          <div className="o-cr15-txt" key={`t${i}`}>
            <Lbl>{c.place}</Lbl>
            <h3>{c.title}</h3>
            <p>{c.short}</p>
          </div>
          <button
            type="button"
            className="o-cr15-tap l"
            aria-label="Bab sebelumnya"
            onClick={() => setI((x) => (x - 1 + N) % N)}
          />
          <button
            type="button"
            className="o-cr15-tap r"
            aria-label="Bab berikutnya"
            onClick={() => setI((x) => (x + 1) % N)}
          />
        </div>
      </div>
    </div>
  );
}

export const CERITA2: Opsi[] = [
  { nama: "Buku dibalik halaman", ref: "21st.dev Book Page Curl, Perspective Book", C: P11 },
  { nama: "Rute stasiun", ref: "21st.dev Metro Map Gallery, Chrono Board", C: P12 },
  { nama: "Map arsip per tahun", ref: "21st.dev Interactive Folder Gallery, 3D Folder", C: P13 },
  {
    nama: "Scrapbook berselotip",
    ref: "21st.dev Footer Taped Design, Mood Board Carousel",
    C: P14,
  },
  { nama: "Cerita ala story", ref: "21st.dev Story Viewer, Story Images", C: P15 },
];
