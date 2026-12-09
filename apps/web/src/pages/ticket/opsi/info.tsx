import { type CSSProperties, useState } from "react";
import { Foto, I, Lbl, type Opsi, Script } from "./kit.js";
import "./info.css";

/** Informasi: tanya jawab (parkir, pakaian, anak, souvenir). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
export const F = I.faqs;
export const SHORT = ["Parkir", "Pakaian", "Anak-anak", "Souvenir"];

export function Head({ center = false }: { center?: boolean }) {
  return (
    <header className={`o-if-head ${center ? "c" : ""}`}>
      <Lbl>Informasi</Lbl>
      <h2 className="o-h2">
        Perlu <em>diketahui</em>
      </h2>
    </header>
  );
}

function P1() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="o-if1 o-sec o-wrap">
      <Head />
      {F.map((f, i) => (
        <div key={f.q} className={`o-if1-row ${open === i ? "on" : ""}`}>
          <button
            type="button"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            <span>{f.q}</span>
            <i aria-hidden="true" />
          </button>
          <div className="o-if1-a">
            <p>{f.a}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function P2() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="o-if2 o-sec o-wrap">
      <div className="o-if2-grid">
        <div className="o-if2-side">
          <Head />
          <p className="o-p">
            Ada pertanyaan lain? Hubungi keluarga kami lewat pesan yang mengantar undangan ini.
          </p>
        </div>
        <div>
          {F.map((f, i) => (
            <div key={f.q} className={`o-if2-row ${open === i ? "on" : ""}`}>
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span className="o-if2-n">0{i + 1}</span>
                <span className="o-if2-q">{f.q}</span>
                <span className="o-if2-pm" aria-hidden="true">
                  {open === i ? "−" : "+"}
                </span>
              </button>
              <div className="o-if2-a">
                <p>{f.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P3() {
  const [asked, setAsked] = useState<number[]>([]);
  const [typing, setTyping] = useState<number | null>(null);
  const ask = (i: number) => {
    if (asked.includes(i) || typing != null) return;
    setAsked((a) => [...a, i]);
    setTyping(i);
    setTimeout(() => setTyping(null), 900);
  };
  return (
    <div className="o-if3 o-sec o-wrap">
      <Head center />
      <div className="o-if3-chat">
        <div className="o-if3-msg them">
          <span className="o-if3-av">
            <Foto id={4} className="o-cover" />
          </span>
          <p>Halo, {I.guest.name}! Ada yang ingin ditanyakan sebelum datang?</p>
        </div>
        {asked.map((i) => (
          <div key={i} className="o-if3-pair">
            <div className="o-if3-msg me">
              <p>{F[i]?.q}</p>
            </div>
            <div className="o-if3-msg them">
              <span className="o-if3-av">
                <Foto id={4} className="o-cover" />
              </span>
              {typing === i ? (
                <p className="o-if3-dots" role="status" aria-label="Mengetik">
                  <span />
                  <span />
                  <span />
                </p>
              ) : (
                <p>{F[i]?.a}</p>
              )}
            </div>
          </div>
        ))}
        <div className="o-if3-sugg">
          {F.map((f, i) =>
            asked.includes(i) ? null : (
              <button key={f.q} type="button" className="o-chip" onClick={() => ask(i)}>
                {f.q}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}

function P4() {
  const [act, setAct] = useState(0);
  const pics = [1, 4, 5, 2] as const;
  return (
    <div className="o-if4 o-sec o-wrap">
      <Head />
      <div className="o-if4-grid">
        <div>
          {F.map((f, i) => (
            <div key={f.q} className={`o-if4-row ${act === i ? "on" : ""}`}>
              <button type="button" aria-expanded={act === i} onClick={() => setAct(i)}>
                {f.q}
              </button>
              <div className="o-if4-a">
                <p>{f.a}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="o-if4-pics">
          {pics.map((id, i) => (
            <div key={id} className={`o-if4-pic ${act === i ? "on" : ""}`}>
              <Foto id={id} className="o-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P5() {
  const [flip, setFlip] = useState<Record<number, boolean>>({});
  return (
    <div className="o-if5 o-sec o-wrap">
      <Head center />
      <div className="o-if5-grid">
        {F.map((f, i) => (
          <button
            key={f.q}
            type="button"
            className={`o-if5-card ${flip[i] ? "on" : ""}`}
            onClick={() => setFlip((x) => ({ ...x, [i]: !x[i] }))}
            aria-pressed={!!flip[i]}
          >
            <span className="o-if5-face">
              <span className="o-if5-n">0{i + 1}</span>
              <b>{f.q}</b>
              <span className="o-lbl">Ketuk</span>
            </span>
            <span className="o-if5-face back">
              <span>{f.a}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const NOTE_BG = ["#f6ecd9", "#e9dcc6", "#e4e2d3", "#f1e2d6"];
function P6() {
  return (
    <div className="o-if6 o-sec o-wrap">
      <Head center />
      <div className="o-if6-board">
        {F.map((f, i) => (
          <div
            key={f.q}
            className="o-if6-note"
            data-rv
            style={st({
              "--r": `${[-2.5, 1.8, -1.2, 2.4][i] ?? 0}deg`,
              "--nb": NOTE_BG[i] ?? "#f6ecd9",
              "--d": i,
            })}
          >
            <span className="o-if6-pin" />
            <b>{f.q}</b>
            <p>{f.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const DRESS = [
  { n: "Hitam", c: "#1f1b18" },
  { n: "Putih", c: "#faf8f3" },
  { n: "Abu-abu", c: "#9b968f" },
  { n: "Krem", c: "#e6d5bb" },
];
function P7() {
  const [open, setOpen] = useState<number | null>(null);
  const rest = F.filter((_, i) => i !== 1);
  return (
    <div className="o-if7 o-sec o-wrap">
      <Head />
      <div className="o-if7-dress" data-rv>
        <Lbl>Kode pakaian</Lbl>
        <div className="o-if7-sw">
          {DRESS.map((d, i) => (
            <div key={d.n} className="o-if7-chip" style={st({ "--c": d.c, "--d": i })}>
              <span />
              <b>{d.n}</b>
            </div>
          ))}
        </div>
        <p className="o-p">{F[1]?.a}</p>
      </div>
      <div className="o-if7-list">
        {rest.map((f, i) => (
          <div key={f.q} className={`o-if1-row ${open === i ? "on" : ""}`}>
            <button
              type="button"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <span>{f.q}</span>
              <i aria-hidden="true" />
            </button>
            <div className="o-if1-a">
              <p>{f.a}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function P8() {
  return (
    <div className="o-if8 o-sec o-wrap">
      <Head />
      <div className="o-if8-list">
        {F.map((f, i) => (
          <article key={f.q} className="o-if8-item" data-rv style={st({ "--d": i * 0.5 })}>
            <span className="o-if8-n">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <p className="o-if8-q">
                <span>T.</span> {f.q}
              </p>
              <p className="o-if8-a">
                <span>J.</span> {f.a}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P9() {
  const [act, setAct] = useState<number | null>(null);
  const loop = [...F, ...F, ...F];
  const cur = act == null ? null : F[act];
  return (
    <div className="o-if9 o-sec">
      <div className="o-wrap">
        <Head center />
      </div>
      <div className="o-if9-mq">
        <div className="o-if9-track">
          {loop.map((f, k) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: daftar diulang untuk efek berjalan
              key={k}
              type="button"
              className={`o-if9-pill ${act === k % F.length ? "on" : ""}`}
              tabIndex={k < F.length ? 0 : -1}
              aria-hidden={k >= F.length}
              onClick={() => setAct(k % F.length)}
            >
              {f.q}
            </button>
          ))}
        </div>
      </div>
      <div className="o-wrap o-if9-ans" key={act ?? -1}>
        {cur ? (
          <>
            <Script className="o-if9-s">{SHORT[act ?? 0]}</Script>
            <p className="o-p">{cur.a}</p>
          </>
        ) : (
          <p className="o-lbl">Ketuk pertanyaan yang berjalan</p>
        )}
      </div>
    </div>
  );
}

function P10() {
  const [act, setAct] = useState(0);
  return (
    <div className="o-if10 o-sec o-wrap">
      <Head />
      <div className="o-if10-row">
        {F.map((f, i) => (
          <button
            key={f.q}
            type="button"
            className={`o-if10-p ${act === i ? "on" : ""}`}
            onClick={() => setAct(i)}
            onMouseEnter={() => setAct(i)}
            aria-expanded={act === i}
          >
            <span className="o-if10-v">{SHORT[i]}</span>
            <span className="o-if10-body">
              <span className="o-if10-n">0{i + 1}</span>
              <b>{f.q}</b>
              <span>{f.a}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export const INFO: Opsi[] = [
  {
    nama: "Akordeon bergaris",
    ref: "21st.dev Centered Accordion FAQ, Accordion with Plus/Minus",
    C: P1,
  },
  { nama: "Dua kolom", ref: "21st.dev Two-Column FAQ, FAQ Two Column", C: P2 },
  { nama: "Obrolan", ref: "21st.dev FAQ Chat Accordion", C: P3 },
  { nama: "Pertanyaan + foto berganti", ref: "21st.dev Split Panel Image-Synced FAQ", C: P4 },
  { nama: "Kartu dibalik", ref: "21st.dev 8bit FAQ Card Grid, 3D Flip Card", C: P5 },
  { nama: "Catatan tempel", ref: "21st.dev Mood Board, Refero Daniela & Moe Wedding", C: P6 },
  { nama: "Kode pakaian berwarna", ref: "21st.dev Color swatches, Refero Websmith", C: P7 },
  {
    nama: "Tanya-jawab editorial",
    ref: "Refero Miranda (broadsheet), 21st.dev Editorial service list",
    C: P8,
  },
  { nama: "Pertanyaan berjalan", ref: "21st.dev FAQ roller, Marquee", C: P9 },
  { nama: "Panel melebar", ref: "21st.dev Collapsing Cards Accordion, Vertical accordion", C: P10 },
];
