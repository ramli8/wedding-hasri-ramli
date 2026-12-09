import { type CSSProperties, useState } from "react";
import { F, Head, SHORT } from "./info.js";
import { Lbl, type Opsi } from "./kit.js";
import "./info3.css";

/** Informasi, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const pad2 = (n: number) => String(n).padStart(2, "0");

function P16() {
  const [i, setI] = useState<number | null>(null);
  const f = i == null ? null : F[i];
  return (
    <div className="o-if16 o-sec o-wrap">
      <Head center />
      <div className="o-if16-map">
        <svg viewBox="0 0 600 400" preserveAspectRatio="none" aria-hidden="true">
          <path d="M300 200 L120 90 M300 200 L480 90 M300 200 L120 310 M300 200 L480 310" />
        </svg>
        <span className="o-if16-hub">Informasi</span>
        {F.map((x, k) => (
          <button
            key={x.q}
            type="button"
            className={`o-if16-node n${k} ${i === k ? "on" : ""}`}
            aria-pressed={i === k}
            onClick={() => setI(i === k ? null : k)}
          >
            {SHORT[k] ?? x.q}
          </button>
        ))}
      </div>
      <div className="o-if16-ans">
        {f ? (
          <div key={i} className="o-if16-a">
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ) : (
          <Lbl>Ketuk salah satu topik</Lbl>
        )}
      </div>
    </div>
  );
}

function P17() {
  return (
    <div className="o-if17 o-sec o-wrap">
      <Head />
      <div className="o-if17-row">
        {F.map((f, i) => (
          <article
            key={f.q}
            className="o-if17-rc"
            data-rv
            style={st({ "--d": i, "--r": `${[-1.5, 1, -0.5, 1.5][i] ?? 0}deg` })}
          >
            <div className="o-if17-top">
              <span>No. {pad2(i + 1)}</span>
              <span>21.05.27</span>
            </div>
            <span className="o-if17-k">{SHORT[i] ?? ""}</span>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
            <div className="o-if17-bot">
              <span>Hasri &amp; Ramli</span>
              <span>* * *</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P18() {
  const [i, setI] = useState(0);
  return (
    <div className="o-if18 o-sec">
      <div className="o-wrap">
        <Head />
      </div>
      <div
        className="o-if18-rail"
        onScroll={(e) => {
          const el = e.currentTarget;
          const w = el.firstElementChild?.getBoundingClientRect().width ?? 1;
          setI(Math.round(el.scrollLeft / (w + 16)));
        }}
      >
        {F.map((f, k) => (
          <article key={f.q} className="o-if18-c">
            <Lbl>
              {pad2(k + 1)} · {SHORT[k] ?? ""}
            </Lbl>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </article>
        ))}
      </div>
      <div className="o-wrap o-if18-dots" aria-hidden="true">
        {F.map((f, k) => (
          <i key={f.q} className={k === i ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

function P19() {
  const [i, setI] = useState(0);
  const f = F[i];
  return (
    <div className="o-if19 o-sec o-wrap">
      <Head center />
      <div className="o-if19-tabs" style={st({ "--i": i, "--n": F.length })}>
        <span className="o-if19-ind" aria-hidden="true" />
        {F.map((x, k) => (
          <button key={x.q} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
            {SHORT[k] ?? x.q}
          </button>
        ))}
      </div>
      {f && (
        <div className="o-if19-panel" key={i}>
          <h3>{f.q}</h3>
          <p>{f.a}</p>
        </div>
      )}
    </div>
  );
}

function P20() {
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [open, setOpen] = useState<number | null>(0);
  const n = Object.values(done).filter(Boolean).length;
  return (
    <div className="o-if20 o-sec o-wrap">
      <div className="o-if20-top">
        <Head />
        <span className="o-if20-count">
          {n}/{F.length} sudah dibaca
        </span>
      </div>
      <ul className="o-if20-list">
        {F.map((f, k) => (
          <li key={f.q} className={`${done[k] ? "done" : ""} ${open === k ? "open" : ""}`}>
            <div className="o-if20-row">
              <button
                type="button"
                className="o-if20-box"
                aria-pressed={!!done[k]}
                aria-label={`Tandai sudah dibaca: ${f.q}`}
                onClick={() => setDone((d) => ({ ...d, [k]: !d[k] }))}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path pathLength={1} d="M5 12.5 L10 17 L19 7" />
                </svg>
              </button>
              <button
                type="button"
                className="o-if20-q"
                aria-expanded={open === k}
                onClick={() => setOpen(open === k ? null : k)}
              >
                {f.q}
              </button>
            </div>
            {open === k && <p className="o-if20-a">{f.a}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export const INFO3: Opsi[] = [
  { nama: "Peta topik", ref: "21st.dev Radial Orbital Timeline, diagram hub", C: P16 },
  { nama: "Struk per pertanyaan", ref: "21st.dev Receipt, Ticket Card", C: P17 },
  { nama: "Kartu geser + titik", ref: "21st.dev Carousel Snap, Habit FAQ Scroller", C: P18 },
  { nama: "Tab pil", ref: "21st.dev FAQ Tabs, Morphing Pill Indicator", C: P19 },
  { nama: "Daftar periksa", ref: "21st.dev Checkbox, Onboarding Checklist", C: P20 },
];
