import { type CSSProperties, useState } from "react";
import { F, Head, SHORT } from "./info.js";
import { Lbl, type Opsi, useStep } from "./kit.js";
import "./info2.css";

/** Informasi, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const pad2 = (n: number) => String(n).padStart(2, "0");

function P11() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const list = F.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="o-if11 o-sec o-wrap">
      <Head />
      <input
        className="o-input o-if11-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Cari: parkir, pakaian, anak"
        aria-label="Cari pertanyaan"
      />
      <ol className="o-if11-list">
        {list.map((f) => {
          const n = F.indexOf(f) + 1;
          const on = open === f.q;
          return (
            <li key={f.q} className={on ? "on" : ""}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : f.q)}>
                <span className="o-if11-n">{pad2(n)}</span>
                <span className="o-if11-q">{f.q}</span>
                <i aria-hidden="true">{on ? "−" : "+"}</i>
              </button>
              {on && <p className="o-if11-a">{f.a}</p>}
            </li>
          );
        })}
        {list.length === 0 && <li className="o-if11-none">Belum ada jawaban untuk itu.</li>}
      </ol>
    </div>
  );
}

function P12() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="o-if12 o-sec o-wrap">
      <div className="o-if12-grid">
        <Head />
        <div>
          {F.map((f, i) => (
            <div key={f.q} className={`o-if12-row ${open === i ? "on" : ""}`}>
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span>{f.q}</span>
                <i aria-hidden="true" />
              </button>
              {open === i && (
                <p className="o-if12-a">
                  {f.a.split(" ").map((w, k) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
                    <span key={k} style={st({ "--i": k })}>
                      {w}{" "}
                    </span>
                  ))}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P13() {
  const [i, setI] = useState(0);
  const f = F[i];
  return (
    <div className="o-if13 o-sec o-wrap">
      <Head />
      <div className="o-if13-shelf">
        <div className="o-if13-spines">
          {F.map((x, k) => (
            <button
              key={x.q}
              type="button"
              className={`o-if13-sp ${k === i ? "on" : ""}`}
              aria-pressed={k === i}
              onClick={() => setI(k)}
              style={st({ "--k": k })}
            >
              <span>{SHORT[k] ?? x.q}</span>
              <b>{pad2(k + 1)}</b>
            </button>
          ))}
        </div>
        {f && (
          <div className="o-if13-page" key={i}>
            <Lbl>Bab {pad2(i + 1)}</Lbl>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function P14() {
  return (
    <div className="o-if14 o-sec o-wrap">
      <Head />
      <div className="o-if14-grid">
        {F.map((f, i) => (
          <article key={f.q} className="o-if14-c" data-rv style={st({ "--d": i })}>
            <span className="o-if14-n">{i + 1}</span>
            <Lbl>{SHORT[i] ?? ""}</Lbl>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function P15() {
  const [ref, i] = useStep<HTMLDivElement>(F.length);
  return (
    <div
      className="o-pin o-if15"
      ref={ref}
      style={st({ "--len": `${F.length * 70 + 60}vh`, "--n": F.length })}
    >
      <div className="o-stick o-wrap o-if15-in">
        <div className="o-if15-side">
          <Head />
          <ol>
            {F.map((f, k) => (
              <li key={f.q} className={k === i ? "on" : k < i ? "done" : ""}>
                <span>{pad2(k + 1)}</span> {SHORT[k] ?? f.q}
              </li>
            ))}
          </ol>
        </div>
        <div className="o-if15-cards">
          {F.map((f, k) => (
            <article
              key={f.q}
              className="o-if15-c"
              style={st({ "--k": k - i })}
              aria-hidden={k !== i}
            >
              <Lbl>
                {pad2(k + 1)} / {pad2(F.length)}
              </Lbl>
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

export const INFO2: Opsi[] = [
  { nama: "Indeks dengan pencarian", ref: "21st.dev Searchable Question Index", C: P11 },
  { nama: "Jawaban muncul per kata", ref: "21st.dev Text Reveal FAQs", C: P12 },
  { nama: "Punggung buku", ref: "21st.dev Spine Accordion", C: P13 },
  {
    nama: "Kartu bernomor besar",
    ref: "Refero Daniela & Moe (fun facts), Editorial cards",
    C: P14,
  },
  {
    nama: "Daftar tetap + kartu bergulir",
    ref: "21st.dev Habit FAQ Scroller, Scroll Stacking Cards",
    C: P15,
  },
];
