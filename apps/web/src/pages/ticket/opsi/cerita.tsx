import { type CSSProperties, useState } from "react";
import type { PhotoId } from "../issue/photos.js";
import { Foto, I, Lbl, type Opsi, Script, useScene, useStep } from "./kit.js";
import "./cerita.css";

/** Cerita kami: enam bab 2013–2027. Foto 2 dan 3 contoh berteks, jadi dipakai 1, 4, 5 bergantian. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const PICS: PhotoId[] = [5, 4, 1, 5, 4, 1];
export const CH = I.story.map((s, i) => ({ ...s, pic: PICS[i] ?? 4 }));
export type Ch = (typeof CH)[number];

export function Text({ c, i }: { c: Ch; i: number }) {
  return (
    <div className="o-ct">
      <Lbl>
        {String(i + 1).padStart(2, "0")} · {c.place}
      </Lbl>
      <h3 className="o-ct-title">{c.title}</h3>
      <p className="o-ct-p">{c.short}</p>
    </div>
  );
}

export function Head({ center = false }: { center?: boolean }) {
  return (
    <header className={`o-cr-head ${center ? "c" : ""}`}>
      <Lbl>2013 — 2027</Lbl>
      <h2 className="o-h2">
        Cerita <em>kami</em>
      </h2>
    </header>
  );
}

function P1() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-cr1 o-sec o-wrap" ref={ref}>
      <Head center />
      <div className="o-cr1-line">
        <span className="o-cr1-fill" />
        {CH.map((c, i) => (
          <article key={c.year + c.title} className={`o-cr1-item ${i % 2 ? "r" : ""}`} data-rv>
            <span className="o-cr1-dot" />
            <span className="o-cr1-year">{c.year}</span>
            <div className="o-cr1-pic">
              <Foto id={c.pic} className="o-cover" />
            </div>
            <Text c={c} i={i} />
          </article>
        ))}
      </div>
    </div>
  );
}

function P2() {
  const [ref, i] = useStep<HTMLDivElement>(CH.length);
  const c = CH[i] ?? CH[0];
  if (!c) return null;
  return (
    <div className="o-pin o-cr2" ref={ref} style={st({ "--len": `${CH.length * 70 + 60}vh` })}>
      <div className="o-stick o-cr2-in">
        <div className="o-cr2-pics">
          {CH.map((x, k) => (
            <div
              key={x.year + x.title}
              className={`o-cr2-pic ${k === i ? "on" : k < i ? "past" : ""}`}
            >
              <Foto id={x.pic} className="o-cover" />
            </div>
          ))}
        </div>
        <div className="o-cr2-side">
          <div className="o-cr2-year" role="img" aria-label={c.year}>
            {[0, 1, 2, 3].map((d) => (
              <span key={d} className="o-cr2-drum">
                <span style={st({ "--v": Number(c.year[d]) })}>
                  {"0123456789".split("").map((n) => (
                    <b key={n}>{n}</b>
                  ))}
                </span>
              </span>
            ))}
          </div>
          <div className="o-cr2-txt" key={i}>
            <Text c={c} i={i} />
          </div>
          <div className="o-cr2-ticks">
            {CH.map((x, k) => (
              <span key={x.year + x.title} className={k <= i ? "on" : ""} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function P3() {
  return (
    <div className="o-cr3 o-sec o-wrap">
      <Head />
      <div className="o-cr3-stack">
        {CH.map((c, i) => (
          <article key={c.year + c.title} className="o-cr3-card" style={st({ "--i": i })}>
            <div className="o-cr3-pic">
              <Foto id={c.pic} className="o-cover" />
            </div>
            <div className="o-cr3-body">
              <span className="o-cr3-year">{c.year}</span>
              <Text c={c} i={i} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P4() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-cr4" ref={ref} style={st({ "--len": "420vh", "--n": CH.length })}>
      <div className="o-stick o-cr4-in">
        <div className="o-cr4-top o-wrap">
          <Lbl>Cerita kami</Lbl>
          <span className="o-cr4-bar">
            <span />
          </span>
        </div>
        <div className="o-cr4-track">
          {CH.map((c, i) => (
            <article key={c.year + c.title} className="o-cr4-card">
              <div className="o-cr4-pic">
                <Foto id={c.pic} className="o-cover" />
                <span className="o-cr4-year">{c.year}</span>
              </div>
              <Text c={c} i={i} />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

function P5() {
  const [act, setAct] = useState(0);
  return (
    <div className="o-cr5 o-sec o-wrap">
      <Head />
      <div className="o-cr5-grid">
        <ol className="o-cr5-list">
          {CH.map((c, i) => (
            <li key={c.year + c.title} className={act === i ? "on" : ""}>
              <button
                type="button"
                onClick={() => setAct(i)}
                onMouseEnter={() => setAct(i)}
                aria-expanded={act === i}
              >
                <span className="o-cr5-year">{c.year}</span>
                <span className="o-cr5-title">{c.title}</span>
              </button>
              <div className="o-cr5-body">
                <div>
                  <p>{c.short}</p>
                  <div className="o-cr5-mpic">
                    <Foto id={c.pic} className="o-cover" />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="o-cr5-pics">
          {CH.map((c, i) => (
            <div key={c.year + c.title} className={`o-cr5-pic ${act === i ? "on" : ""}`}>
              <Foto id={c.pic} className="o-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P6() {
  return (
    <div className="o-cr6 o-sec">
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-cr6-book o-wrap">
        {CH.map((c, i) => (
          <article
            key={c.year + c.title}
            className="o-cr6-page"
            data-rv
            style={st({ "--r": `${i % 2 ? 1.2 : -1.4}deg` })}
          >
            <div className="o-cr6-photo" style={st({ "--t": `${i % 2 ? -4 : 3}deg` })}>
              <span className="o-cr6-tape" />
              <Foto id={c.pic} className="o-cover" />
            </div>
            <div className="o-cr6-txt">
              <Script className="o-cr6-year">{c.year}</Script>
              <h3>{c.title}</h3>
              <p>{c.short}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

const SPOTS = [
  { x: 8, y: 6, r: -8 },
  { x: 52, y: 2, r: 6 },
  { x: 24, y: 30, r: 4 },
  { x: 60, y: 34, r: -5 },
  { x: 6, y: 58, r: 7 },
  { x: 50, y: 64, r: -3 },
];
function P7() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-cr7" ref={ref} style={st({ "--len": "280vh" })}>
      <div className="o-stick o-cr7-in">
        <div className="o-cr7-title">
          <Lbl>2013 — 2027</Lbl>
          <Script className="o-cr7-s">Cerita kami</Script>
        </div>
        <div className="o-cr7-board">
          {CH.map((c, i) => {
            const s = SPOTS[i] ?? { x: 0, y: 0, r: 0 };
            return (
              <figure
                key={c.year + c.title}
                className="o-cr7-pol"
                style={st({
                  "--x": s.x,
                  "--y": s.y,
                  "--r": s.r,
                  "--gx": (i % 3) * 33.4,
                  "--gy": Math.floor(i / 3) * 50,
                })}
              >
                <div className="o-cr7-img">
                  <Foto id={c.pic} className="o-cover" />
                </div>
                <figcaption>
                  <b>{c.year}</b> {c.title}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function P8() {
  const [act, setAct] = useState(0);
  const c = CH[act] ?? CH[0];
  if (!c) return null;
  return (
    <div className="o-cr8 o-sec o-wrap">
      <Head />
      <div className="o-cr8-view">
        {CH.map((x, k) => (
          <div key={x.year + x.title} className={`o-cr8-big ${k === act ? "on" : ""}`}>
            <Foto id={x.pic} className="o-cover" />
          </div>
        ))}
        <span className="o-cr8-code">
          {c.year} · {String(act + 1).padStart(2, "0")}/{String(CH.length).padStart(2, "0")}
        </span>
      </div>
      <div className="o-cr8-strip" role="tablist" aria-label="Tahun">
        {CH.map((x, k) => (
          <button
            key={x.year + x.title}
            type="button"
            role="tab"
            aria-selected={k === act}
            className={`o-cr8-thumb ${k === act ? "on" : ""}`}
            onClick={() => setAct(k)}
          >
            <Foto id={x.pic} className="o-cover" />
            <span>{x.year}</span>
          </button>
        ))}
      </div>
      <div className="o-cr8-txt" key={act}>
        <Text c={c} i={act} />
      </div>
    </div>
  );
}

function P9() {
  const [open, setOpen] = useState(0);
  return (
    <div className="o-cr9 o-sec o-wrap">
      <Head />
      <div className="o-cr9-list">
        {CH.map((c, i) => (
          <article key={c.year + c.title} className={`o-cr9-row ${open === i ? "on" : ""}`}>
            <button type="button" onClick={() => setOpen(i)} aria-expanded={open === i}>
              <span className="o-cr9-year">{c.year}</span>
              <span className="o-cr9-title">{c.title}</span>
              <span className="o-cr9-place o-lbl">{c.place}</span>
            </button>
            <div className="o-cr9-body">
              <div>
                <div className="o-cr9-pic">
                  <Foto id={c.pic} className="o-cover" />
                </div>
                <p className="o-p">{c.short}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P10() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-cr10 o-sec o-wrap" ref={ref}>
      <Head center />
      <div className="o-cr10-road">
        <svg
          className="o-cr10-svg"
          viewBox="0 0 400 1200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="o-cr10-bg"
            d="M200 0 C 380 100, 380 200, 200 300 S 20 500, 200 600 S 380 800, 200 900 S 20 1100, 200 1200"
          />
          <path
            className="o-cr10-fg"
            pathLength="1"
            d="M200 0 C 380 100, 380 200, 200 300 S 20 500, 200 600 S 380 800, 200 900 S 20 1100, 200 1200"
          />
        </svg>
        {CH.map((c, i) => (
          <article key={c.year + c.title} className={`o-cr10-stop ${i % 2 ? "r" : ""}`} data-rv>
            <div className="o-cr10-pic">
              <Foto id={c.pic} className="o-cover" />
            </div>
            <div>
              <Script className="o-cr10-year">{c.year}</Script>
              <h3>{c.title}</h3>
              <p>{c.short}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export const CERITA: Opsi[] = [
  { nama: "Garis waktu terisi", ref: "21st.dev Scroll animated timeline, Timeline Rail", C: P1 },
  {
    nama: "Tahun berputar (odometer)",
    ref: "21st.dev Mechanical Odometer, Scroll Reveal Content",
    C: P2,
  },
  {
    nama: "Kartu bertumpuk",
    ref: "21st.dev Scroll Stacking Cards (tilt), Stacked Deck Scroll Reveal",
    C: P3,
  },
  { nama: "Geser menyamping", ref: "21st.dev Scroll Horizontal Gallery (Motion)", C: P4 },
  { nama: "Daftar tahun + foto", ref: "21st.dev Index List Image Gallery", C: P5 },
  {
    nama: "Buku harian",
    ref: "21st.dev 3D Journal Page Carousel, Refero Typewolf (kertas)",
    C: P6,
  },
  { nama: "Polaroid tersusun", ref: "21st.dev Scattered About, Photo Deck", C: P7 },
  { nama: "Pita film", ref: "21st.dev Filmstrip Scrub, Timeline Scrubber", C: P8 },
  {
    nama: "Bab yang membuka",
    ref: "21st.dev Interactive Image Accordion, Editorial service list",
    C: P9,
  },
  { nama: "Jalan berkelok", ref: "21st.dev Path Drawing Portfolio Hero, Line Draw SVG", C: P10 },
];
