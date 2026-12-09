import { type CSSProperties, useState } from "react";
import { CH, Head, Text } from "./cerita.js";
import { Foto, Lbl, type Opsi, Script, useScene, useStep } from "./kit.js";
import "./cerita3.css";

/** Cerita kami, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const N = CH.length;

function P16() {
  const [ref, i] = useStep<HTMLDivElement>(N);
  const c = CH[i] ?? CH[0];
  return (
    <div className="o-pin o-cr16" ref={ref} style={st({ "--len": `${N * 70 + 60}vh`, "--n": N })}>
      <div className="o-stick o-cr16-in">
        <div className="o-wrap">
          <Head />
        </div>
        <div className="o-cr16-flow" aria-hidden="true">
          {CH.map((x, k) => (
            <div key={x.year + x.title} className="o-cr16-card" style={st({ "--k": k })}>
              <Foto id={x.pic} className="o-cover" />
              <span>{x.year}</span>
            </div>
          ))}
        </div>
        {c && (
          <div className="o-wrap o-cr16-txt" key={i}>
            <Text c={c} i={i} />
          </div>
        )}
      </div>
    </div>
  );
}

const NODES = [
  { x: 90, y: 470 },
  { x: 250, y: 380 },
  { x: 420, y: 470 },
  { x: 600, y: 250 },
  { x: 760, y: 330 },
  { x: 910, y: 120 },
];
const ROUTE =
  "M90 470 C 150 420, 200 380, 250 380 S 360 480, 420 470 S 540 260, 600 250 S 720 340, 760 330 S 880 160, 910 120";
function P17() {
  const [ref, i] = useStep<HTMLDivElement>(N);
  const c = CH[i] ?? CH[0];
  return (
    <div className="o-pin o-cr17" ref={ref} style={st({ "--len": `${N * 60 + 80}vh` })}>
      <div className="o-stick o-wrap o-cr17-in">
        <Head />
        <div className="o-cr17-map">
          <svg viewBox="0 0 1000 560" aria-hidden="true">
            <path className="bg" d={ROUTE} />
            <path className="fg" pathLength={1} d={ROUTE} />
            {NODES.map((n, k) => (
              <g key={`${n.x}-${n.y}`} className={k <= i ? "on" : ""}>
                <circle cx={n.x} cy={n.y} r="11" />
                <text x={n.x} y={n.y + 40} textAnchor="middle">
                  {CH[k]?.year}
                </text>
              </g>
            ))}
          </svg>
          {c && (
            <div className="o-cr17-card" key={i}>
              <div className="o-cr17-ph">
                <Foto id={c.pic} className="o-cover" />
              </div>
              <Text c={c} i={i} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function P18() {
  const [i, setI] = useState(0);
  const c = CH[i] ?? CH[0];
  if (!c) return null;
  return (
    <div className="o-cr18 o-sec o-wrap">
      <Head />
      <div className="o-cr18-grid">
        <div className="o-cr18-deck">
          <div className="o-cr18-vinyl" aria-hidden="true">
            <div className="o-cr18-label">
              <Foto id={c.pic} className="o-cover" key={i} />
            </div>
          </div>
          <div className="o-cr18-sleeve">
            <Foto id={c.pic} className="o-cover" key={`s${i}`} />
            <span className="o-cr18-st">Hasri &amp; Ramli · 2013–2027</span>
          </div>
        </div>
        <div className="o-cr18-list">
          {[0, 1].map((side) => (
            <div key={side}>
              <Lbl>Sisi {side ? "B" : "A"}</Lbl>
              <ol>
                {CH.slice(side * 3, side * 3 + 3).map((x, k) => {
                  const n = side * 3 + k;
                  return (
                    <li key={x.year + x.title}>
                      <button type="button" aria-pressed={n === i} onClick={() => setI(n)}>
                        <span className="o-cr18-n">
                          {side ? "B" : "A"}
                          {k + 1}
                        </span>
                        <span className="o-cr18-t">{x.title}</span>
                        <span className="o-cr18-y">{x.year}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
          <p className="o-cr18-now" key={i}>
            {c.short}
          </p>
        </div>
      </div>
    </div>
  );
}

function P19() {
  return (
    <div className="o-cr19 o-sec">
      <div className="o-wrap">
        <Head />
      </div>
      <div className="o-cr19-rail">
        {CH.map((c, i) => (
          <article key={c.year + c.title} className="o-cr19-sp">
            <div className="o-cr19-l">
              <span className="o-cr19-yr">{c.year}</span>
              <Lbl>
                Bab {i + 1} · {c.place}
              </Lbl>
              <h3>{c.title}</h3>
              <p>{c.short}</p>
              <Script className="o-cr19-q">“{c.quote}”</Script>
            </div>
            <div className="o-cr19-r">
              <Foto id={c.pic} className="o-cover" />
            </div>
          </article>
        ))}
      </div>
      <div className="o-wrap">
        <Lbl>Geser ke samping</Lbl>
      </div>
    </div>
  );
}

function Flap({ t, d = 0 }: { t: string; d?: number }) {
  let n = d;
  return (
    <span className="o-cr20-f">
      <span className="o-sr">{t}</span>
      {t.split(" ").map((w, wi) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
        <span key={wi} className="w" aria-hidden="true">
          {[...w].map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan huruf tetap
            <i key={i} style={st({ "--k": n++ })}>
              {c}
            </i>
          ))}
        </span>
      ))}
    </span>
  );
}
function P20() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-cr20 o-sec o-wrap" ref={ref}>
      <Head />
      <div className="o-cr20-board" data-rv>
        <div className="o-cr20-r head">
          <span>Tahun</span>
          <span>Tujuan</span>
          <span>Keterangan</span>
        </div>
        {CH.map((c, i) => (
          <div key={c.year + c.title} className="o-cr20-r">
            <Flap t={c.year} d={i * 5} />
            <Flap t={c.place.toUpperCase()} d={i * 5 + 2} />
            <span className="o-cr20-k">{c.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const CERITA3: Opsi[] = [
  { nama: "Foto mengalir di lengkung", ref: "Codrops Thumbnail Flow (GSAP MotionPath)", C: P16 },
  { nama: "Peta perjalanan tergambar", ref: "Codrops Scroll-Driven SVG Map Animations", C: P17 },
  { nama: "Piringan hitam", ref: "21st.dev Music Player Card Stack, sampul album", C: P18 },
  {
    nama: "Halaman majalah menyamping",
    ref: "21st.dev Journal Spread Carousel, Refero Miranda",
    C: P19,
  },
  { nama: "Papan jadwal per tahun", ref: "21st.dev Train Departure Board, Chrono Board", C: P20 },
];
