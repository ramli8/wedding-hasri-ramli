import { type CSSProperties, useState } from "react";
import {
  AKAD,
  DrawName,
  Foto,
  I,
  Lbl,
  type Opsi,
  pad,
  RESEPSI,
  Script,
  useCountdown,
} from "./kit.js";
import "./acara.css";

/** Acara: hitung mundur, akad, resepsi. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
export const EVENTS = [AKAD, RESEPSI].filter((e): e is NonNullable<typeof e> => !!e);
export type Ev = (typeof EVENTS)[number];

export function MapBtn({ e, ghost = false }: { e: Ev; ghost?: boolean }) {
  return (
    <a
      className={`o-btn ${ghost ? "ghost" : ""} o-ac-map`}
      href={e.maps}
      target="_blank"
      rel="noreferrer"
    >
      Buka peta <span aria-hidden="true">↗</span>
    </a>
  );
}
export function EvInfo({ e }: { e: Ev }) {
  return (
    <div className="o-ac-ev">
      <h3 className="o-ac-name">{e.name}</h3>
      <p className="o-ac-time">{e.range}</p>
      <p className="o-ac-venue">{e.venue}</p>
      <p className="o-ac-addr">{e.address}</p>
    </div>
  );
}
export function Head({ center = true }: { center?: boolean }) {
  return (
    <header className={`o-ac-head ${center ? "c" : ""}`}>
      <Lbl>Jumat, 21 Mei 2027</Lbl>
      <h2 className="o-h2">
        Waktu &amp; <em>tempat</em>
      </h2>
    </header>
  );
}

function P1() {
  const cd = useCountdown();
  return (
    <div className="o-ac1 o-sec o-wrap">
      <Head />
      <div className="o-ac1-count">
        {cd.map((c) => (
          <div key={c.l}>
            <b>{pad(c.v)}</b>
            <Lbl>{c.l}</Lbl>
          </div>
        ))}
      </div>
      <div className="o-ac1-cards">
        {EVENTS.map((e, i) => (
          <article key={e.id} className="o-ac1-card" data-rv style={st({ "--d": i })}>
            <Lbl>0{i + 1}</Lbl>
            <EvInfo e={e} />
            <MapBtn e={e} ghost />
          </article>
        ))}
      </div>
    </div>
  );
}

function P2() {
  const [sel, setSel] = useState(false);
  // Mei 2027 dimulai hari Sabtu; kolom Senin sampai Minggu.
  const lead = 5;
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  return (
    <div className="o-ac2 o-sec o-wrap">
      <Head />
      <div className="o-ac2-cal" data-rv>
        <div className="o-ac2-top">
          <Script className="o-ac2-month">Mei</Script>
          <span className="o-ac2-year">2027</span>
        </div>
        <div className="o-ac2-grid">
          {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
            <span key={d} className="o-ac2-dow">
              {d}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: sel kosong
            <span key={`x${i}`} />
          ))}
          {days.map((d) =>
            d === 21 ? (
              <button
                key={d}
                type="button"
                className="o-ac2-day on"
                onClick={() => setSel((v) => !v)}
                aria-expanded={sel}
              >
                {d}
                <svg viewBox="0 0 60 60" aria-hidden="true">
                  <path d="M30 6c14 0 25 9 24 23-1 15-13 25-27 24C13 52 5 42 6 28 7 15 18 5 33 7" />
                </svg>
              </button>
            ) : (
              <span key={d} className="o-ac2-day">
                {d}
              </span>
            ),
          )}
        </div>
      </div>
      <div className={`o-ac2-detail ${sel ? "on" : ""}`}>
        <div>
          {EVENTS.map((e) => (
            <div key={e.id} className="o-ac2-row">
              <EvInfo e={e} />
              <MapBtn e={e} ghost />
            </div>
          ))}
        </div>
      </div>
      {!sel && <p className="o-lbl o-ac-c">Ketuk tanggal 21</p>}
    </div>
  );
}

function P3() {
  const [torn, setTorn] = useState(0);
  const pages = [
    { top: "Jumat", big: "21", sub: "Mei 2027" },
    ...EVENTS.map((e) => ({ top: e.name, big: e.time, sub: e.venue })),
  ];
  return (
    <div className="o-ac3 o-sec o-wrap">
      <Head />
      <div className="o-ac3-pad">
        <span className="o-ac3-rings" />
        {pages.map((p, i) => (
          <div
            key={p.top}
            className={`o-ac3-page ${i < torn ? "gone" : ""}`}
            style={st({ "--z": pages.length - i })}
          >
            <Lbl>{p.top}</Lbl>
            <b>{p.big}</b>
            <span>{p.sub}</span>
          </div>
        ))}
        <div className="o-ac3-page last" style={st({ "--z": 0 })}>
          <Lbl>Sampai jumpa</Lbl>
          <Script className="o-ac3-s">di hari bahagia</Script>
        </div>
      </div>
      <div className="o-ac3-ctl">
        <button
          type="button"
          className="o-btn"
          onClick={() => setTorn((t) => (t >= pages.length ? 0 : t + 1))}
        >
          {torn >= pages.length ? "Ulangi" : "Sobek halaman"}
        </button>
      </div>
      <div className="o-ac3-maps">
        {EVENTS.map((e) => (
          <a
            key={e.id}
            className="o-chip o-ac3-chip"
            href={e.maps}
            target="_blank"
            rel="noreferrer"
          >
            Peta {e.name.toLowerCase()} ↗
          </a>
        ))}
      </div>
    </div>
  );
}

function P4() {
  const steps = [
    { t: "08.00", n: "Akad nikah", d: "Masjid Al-Ikhlas, Jl. Melati, Jakarta Selatan", e: AKAD },
    { t: "10.00", n: "Akad selesai", d: "Jeda menuju gedung resepsi" },
    { t: "11.00", n: "Resepsi", d: "Gedung Graha Bunga, Jl. Mawar, Jakarta Selatan", e: RESEPSI },
    { t: "14.00", n: "Acara selesai", d: "Terima kasih telah hadir" },
  ];
  return (
    <div className="o-ac4 o-sec o-wrap">
      <Head center={false} />
      <ol className="o-ac4-list">
        {steps.map((s, i) => (
          <li key={s.t} className={s.e ? "main" : ""} data-rv style={st({ "--d": i })}>
            <span className="o-ac4-t">{s.t}</span>
            <span className="o-ac4-dot" />
            <div className="o-ac4-b">
              <b>{s.n}</b>
              <span>{s.d}</span>
              {s.e && (
                <a href={s.e.maps} target="_blank" rel="noreferrer" className="o-ac4-link">
                  Buka peta ↗
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Flip({ v }: { v: string }) {
  return (
    <span className="o-ac5-flip">
      {v.split("").map((c, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: posisi digit tetap
        <span key={`${i}-${c}`} className="o-ac5-d">
          {c}
        </span>
      ))}
    </span>
  );
}
function P5() {
  const cd = useCountdown();
  return (
    <div className="o-ac5 o-sec">
      <div className="o-wrap">
        <Head />
        <div className="o-ac5-board">
          {cd.map((c) => (
            <div key={c.l} className="o-ac5-cell">
              <Flip v={c.l === "Hari" ? String(c.v).padStart(3, "0") : pad(c.v)} />
              <Lbl>{c.l}</Lbl>
            </div>
          ))}
        </div>
        <div className="o-ac5-list">
          {EVENTS.map((e) => (
            <div key={e.id} className="o-ac5-row">
              <span className="o-ac5-time">{e.time}</span>
              <span className="o-ac5-name">{e.name}</span>
              <span className="o-ac5-venue">{e.venue}</span>
              <a href={e.maps} target="_blank" rel="noreferrer" className="o-ac4-link">
                Peta ↗
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Drum({ d }: { d: number }) {
  return (
    <span className="o-ac6-drum">
      <span style={st({ "--v": d })}>
        {"0123456789".split("").map((n) => (
          <b key={n}>{n}</b>
        ))}
      </span>
    </span>
  );
}
function P6() {
  const cd = useCountdown();
  return (
    <div className="o-ac6 o-sec o-wrap">
      <Head />
      <div className="o-ac6-row">
        {cd.map((c) => {
          const s = c.l === "Hari" ? String(c.v).padStart(3, "0") : pad(c.v);
          return (
            <div key={c.l} className="o-ac6-unit">
              <span className="o-ac6-win">
                {s.split("").map((x, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: posisi drum tetap
                  <Drum key={i} d={Number(x)} />
                ))}
              </span>
              <Lbl>{c.l}</Lbl>
            </div>
          );
        })}
      </div>
      <div className="o-ac6-evs">
        {EVENTS.map((e) => (
          <div key={e.id} className="o-ac6-ev">
            <EvInfo e={e} />
            <MapBtn e={e} ghost />
          </div>
        ))}
      </div>
    </div>
  );
}

function P7() {
  return (
    <div className="o-ac7">
      {EVENTS.map((e, i) => (
        <article key={e.id} className={`o-ac7-half ${i ? "dark" : ""}`}>
          <div className="o-ac7-pic">
            <Foto id={i ? 1 : 4} className="o-cover" />
          </div>
          <div className="o-ac7-txt">
            <Lbl>{i ? "Siang" : "Pagi"}</Lbl>
            <Script className="o-ac7-name">{e.name}</Script>
            <p className="o-ac7-time">{e.range}</p>
            <p className="o-ac-venue">{e.venue}</p>
            <p className="o-ac-addr">{e.address}</p>
            <MapBtn e={e} ghost={!i} />
          </div>
        </article>
      ))}
    </div>
  );
}

function P8() {
  const ring = "Jumat · 21 Mei 2027 · Jakarta · Hasri & Ramli · ";
  return (
    <div className="o-ac8 o-sec o-wrap">
      <div className="o-ac8-disc">
        <svg className="o-ac8-ring" viewBox="0 0 400 400" aria-hidden="true">
          <defs>
            <path id="o-ac8-c" d="M200 200 m-170 0 a170 170 0 1 1 340 0 a170 170 0 1 1 -340 0" />
          </defs>
          <text>
            <textPath href="#o-ac8-c">{ring.repeat(2)}</textPath>
          </text>
        </svg>
        <div className="o-ac8-mid">
          <Lbl>Mei</Lbl>
          <b>21</b>
          <Lbl>2027</Lbl>
        </div>
      </div>
      <div className="o-ac8-evs">
        {EVENTS.map((e) => (
          <div key={e.id} className="o-ac8-ev" data-rv>
            <EvInfo e={e} />
            <MapBtn e={e} ghost />
          </div>
        ))}
      </div>
    </div>
  );
}

function P9() {
  const cd = useCountdown();
  const max = [365, 24, 60, 60];
  return (
    <div className="o-ac9 o-sec o-wrap">
      <Head />
      <div className="o-ac9-rings">
        {cd.map((c, i) => (
          <div key={c.l} className="o-ac9-r">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" className="bg" />
              <circle
                cx="60"
                cy="60"
                r="52"
                className="fg"
                pathLength="1"
                style={st({ "--f": c.v / (max[i] ?? 60) })}
              />
            </svg>
            <div>
              <b>{pad(c.v)}</b>
              <Lbl>{c.l}</Lbl>
            </div>
          </div>
        ))}
      </div>
      <div className="o-ac1-cards">
        {EVENTS.map((e) => (
          <article key={e.id} className="o-ac1-card">
            <EvInfo e={e} />
            <MapBtn e={e} ghost />
          </article>
        ))}
      </div>
    </div>
  );
}

function P10() {
  return (
    <div className="o-ac10 o-sec o-wrap">
      <article className="o-ac10-card" data-rv>
        <div className="o-ac10-in">
          <Lbl>Dengan hormat mengundang</Lbl>
          <DrawName text={`${I.bride.short} & ${I.groom.short}`} />
          <span className="o-ac10-orn" aria-hidden="true">
            ◇
          </span>
          {EVENTS.map((e, i) => (
            <div key={e.id} className="o-ac10-ev">
              {i > 0 && <span className="o-ac10-rule" />}
              <Lbl>{e.name}</Lbl>
              <p className="o-ac10-big">{e.range}</p>
              <p className="o-ac10-v">{e.venue}</p>
              <p className="o-ac-addr">{e.address}</p>
              <a href={e.maps} target="_blank" rel="noreferrer" className="o-ac4-link">
                Buka peta ↗
              </a>
            </div>
          ))}
          <span className="o-ac10-orn" aria-hidden="true">
            ◇
          </span>
          <Lbl>Jumat, 21 Mei 2027</Lbl>
        </div>
      </article>
    </div>
  );
}

export const ACARA: Opsi[] = [
  { nama: "Hitung mundur + dua kartu", ref: "21st.dev CountDown Numbers, Stats cards", C: P1 },
  { nama: "Kalender dilingkari", ref: "21st.dev Cell-to-Card Calendar, Draw Line SVG", C: P2 },
  { nama: "Kalender sobek", ref: "21st.dev Tear-Off Calendar, ThreeD Wall Calendar", C: P3 },
  { nama: "Jadwal sehari", ref: "21st.dev Running Order Timeline, Schedule", C: P4 },
  { nama: "Papan angka flip", ref: "21st.dev FlipCountdown (split-flap)", C: P5 },
  { nama: "Odometer", ref: "21st.dev Mechanical Odometer, Sliding Number", C: P6 },
  { nama: "Belah dua pagi-siang", ref: "21st.dev Sign Up Split Panel, Refero Oura", C: P7 },
  { nama: "Tanggal dalam cincin teks", ref: "21st.dev Curved Text Loop, Halo Ring Hero", C: P8 },
  { nama: "Cincin hitung mundur", ref: "21st.dev Animated Circular Progress Bar", C: P9 },
  { nama: "Kartu undangan klasik", ref: "Refero Daniela & Moe Wedding, Miranda", C: P10 },
];
