import { type CSSProperties, useState } from "react";
import { I, Lbl, type Opsi, Script } from "./kit.js";
import "./ucapan.css";

/** Ucapan & doa: daftar ucapan tamu dan formulir menulis ucapan (belum terhubung ke server). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
export type L = { name: string; when: string; text: string };
const EXTRA: L[] = [
  {
    name: "Rina & Dimas",
    when: "5 hari lalu",
    text: "Semoga menjadi keluarga yang sakinah, mawaddah, warahmah. Aamiin.",
  },
  {
    name: "Tim kantor",
    when: "seminggu lalu",
    text: "Selamat menempuh hidup baru! Jangan lupa bagi-bagi kue.",
  },
];
const BASE: L[] = [...I.letters, ...EXTRA];

export function useLetters() {
  const [list, setList] = useState<L[]>(BASE);
  return {
    list,
    add: (text: string) => setList((l) => [{ name: I.guest.name, when: "baru saja", text }, ...l]),
  };
}
export function Form({
  onSend,
  compact = false,
}: {
  onSend: (t: string) => void;
  compact?: boolean;
}) {
  const [t, setT] = useState("");
  return (
    <form
      className={`o-uc-form ${compact ? "c" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!t.trim()) return;
        onSend(t.trim());
        setT("");
      }}
    >
      <Lbl>Dari {I.guest.name}</Lbl>
      <textarea
        className="o-input"
        value={t}
        onChange={(e) => setT(e.target.value)}
        placeholder="Tulis ucapan dan doa"
        aria-label="Ucapan"
        rows={compact ? 2 : 3}
      />
      <button type="submit" className="o-btn" disabled={!t.trim()}>
        Kirim ucapan
      </button>
    </form>
  );
}
export function Head({ center = true }: { center?: boolean }) {
  return (
    <header className={`o-uc-head ${center ? "c" : ""}`}>
      <Lbl>Ucapan &amp; doa</Lbl>
      <h2 className="o-h2">
        Kata-kata <em>baik</em>
      </h2>
    </header>
  );
}
export const initials = (n: string) =>
  n
    .split(/\s|&/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export function Note({ l }: { l: L }) {
  return (
    <figure className="o-uc-note">
      <blockquote>{l.text}</blockquote>
      <figcaption>
        <b>{l.name}</b> <span>{l.when}</span>
      </figcaption>
    </figure>
  );
}

function P1() {
  const s = useLetters();
  const rowA = [...s.list, ...s.list];
  const rowB = [...s.list].reverse();
  return (
    <div className="o-uc1 o-sec">
      <div className="o-wrap">
        <Head />
      </div>
      {[rowA, [...rowB, ...rowB]].map((row, r) => (
        <div key={r === 0 ? "a" : "b"} className="o-uc1-mq">
          <div className={`o-uc1-track ${r ? "rev" : ""}`}>
            {[...row, ...row].map((l, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: daftar diulang untuk efek berjalan
              <Note key={i} l={l} />
            ))}
          </div>
        </div>
      ))}
      <div className="o-wrap o-uc1-f">
        <Form onSend={s.add} />
      </div>
    </div>
  );
}

function P2() {
  const s = useLetters();
  return (
    <div className="o-uc2 o-sec o-wrap">
      <div className="o-uc2-top">
        <Head center={false} />
        <Form onSend={s.add} compact />
      </div>
      <div className="o-uc2-wall">
        {s.list.map((l, i) => (
          <div key={`${l.name}${l.text}`} className="o-uc2-it" data-rv style={st({ "--d": i % 4 })}>
            <Note l={l} />
          </div>
        ))}
      </div>
    </div>
  );
}

function P3() {
  const s = useLetters();
  return (
    <div className="o-uc3 o-sec o-wrap">
      <Head />
      <div className="o-uc3-chat">
        {s.list.map((l, i) => (
          <div key={`${l.name}${l.text}`} className={`o-uc3-m ${i % 2 ? "r" : ""}`}>
            <span className="o-uc3-av">{initials(l.name)}</span>
            <div className="o-uc3-b">
              <b>{l.name}</b>
              <p>{l.text}</p>
              <span>{l.when}</span>
            </div>
          </div>
        ))}
        <Form onSend={s.add} compact />
      </div>
    </div>
  );
}

function P4() {
  const s = useLetters();
  const [i, setI] = useState(0);
  const n = s.list.length;
  const l = s.list[i % n];
  return (
    <div className="o-uc4 o-sec o-wrap">
      <Head />
      <div className="o-uc4-stage">
        <span className="o-uc4-mark" aria-hidden="true">
          “
        </span>
        {l && (
          <figure className="o-uc4-q" key={i}>
            <blockquote>{l.text}</blockquote>
            <figcaption>
              <Script className="o-uc4-name">{l.name}</Script>
              <Lbl>{l.when}</Lbl>
            </figcaption>
          </figure>
        )}
        <div className="o-uc4-nav">
          <button
            type="button"
            className="o-chip"
            onClick={() => setI((x) => (x - 1 + n) % n)}
            aria-label="Sebelumnya"
          >
            ←
          </button>
          <span className="o-uc4-count">
            {(i % n) + 1} / {n}
          </span>
          <button
            type="button"
            className="o-chip"
            onClick={() => setI((x) => (x + 1) % n)}
            aria-label="Berikutnya"
          >
            →
          </button>
        </div>
      </div>
      <Form
        onSend={(t) => {
          s.add(t);
          setI(0);
        }}
        compact
      />
    </div>
  );
}

function P5() {
  const s = useLetters();
  const [top, setTop] = useState(0);
  const n = s.list.length;
  return (
    <div className="o-uc5 o-sec o-wrap">
      <Head />
      <div className="o-uc5-stack">
        {s.list.map((l, i) => {
          const k = (i - top + n) % n;
          if (k > 3) return null;
          return (
            <button
              key={`${l.name}${l.text}`}
              type="button"
              className="o-uc5-card"
              style={st({ "--k": k })}
              onClick={() => setTop((t) => (t + 1) % n)}
            >
              <Note l={l} />
            </button>
          );
        })}
      </div>
      <p className="o-lbl o-uc-c">Ketuk kartu untuk ucapan berikutnya</p>
      <Form
        onSend={(t) => {
          s.add(t);
          setTop(0);
        }}
        compact
      />
    </div>
  );
}

function P6() {
  const s = useLetters();
  return (
    <div className="o-uc6 o-sec o-wrap">
      <div className="o-uc6-book">
        <div className="o-uc6-title">
          <Script className="o-uc6-s">Buku tamu</Script>
          <Lbl>Hasri &amp; Ramli · 2027</Lbl>
        </div>
        {s.list.map((l) => (
          <div key={`${l.name}${l.text}`} className="o-uc6-entry">
            <p>{l.text}</p>
            <span className="o-uc6-sig">— {l.name}</span>
          </div>
        ))}
        <div className="o-uc6-f">
          <Form onSend={s.add} compact />
        </div>
      </div>
    </div>
  );
}

function P7() {
  const s = useLetters();
  return (
    <div className="o-uc7 o-sec o-wrap">
      <div className="o-uc7-grid">
        <div className="o-uc7-side">
          <Head center={false} />
          <Form onSend={s.add} />
        </div>
        <ol className="o-uc7-list">
          {s.list.map((l, i) => (
            <li key={`${l.name}${l.text}`}>
              <span className="o-uc7-n">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <p>{l.text}</p>
                <span>
                  <b>{l.name}</b> · {l.when}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function P8() {
  const s = useLetters();
  return (
    <div className="o-uc8 o-sec o-wrap">
      <Head />
      <div className="o-uc8-cards">
        {s.list.slice(0, 4).map((l, i) => (
          <article
            key={`${l.name}${l.text}`}
            className="o-uc8-post"
            data-rv
            style={st({ "--r": `${[-1.5, 1.2, -0.8, 1.6][i] ?? 0}deg`, "--d": i })}
          >
            <div className="o-uc8-msg">
              <p>{l.text}</p>
              <Script className="o-uc8-from">{l.name}</Script>
            </div>
            <div className="o-uc8-addr">
              <span className="o-uc8-stamp">
                <b>H&amp;R</b>
                <span>2027</span>
              </span>
              <span className="o-uc8-pm">21.05.27</span>
              <span className="o-uc8-line">Kepada</span>
              <span className="o-uc8-line">Hasri &amp; Ramli</span>
              <span className="o-uc8-line" />
            </div>
          </article>
        ))}
      </div>
      <div className="o-uc8-f">
        <Form onSend={s.add} />
      </div>
    </div>
  );
}

function P9() {
  const s = useLetters();
  const a = s.list.filter((_, i) => i % 2 === 0);
  const b = s.list.filter((_, i) => i % 2 === 1);
  return (
    <div className="o-uc9 o-sec o-wrap">
      <div className="o-uc9-grid">
        <div className="o-uc9-side">
          <Head center={false} />
          <Form onSend={s.add} compact />
        </div>
        <div className="o-uc9-cols">
          {[a, b].map((col, c) => (
            <div key={c === 0 ? "a" : "b"} className="o-uc9-col">
              <div className={`o-uc9-track ${c ? "down" : ""}`}>
                {[...col, ...col, ...col].map((l, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: daftar diulang untuk efek berjalan
                  <Note key={i} l={l} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P10() {
  const s = useLetters();
  const [act, setAct] = useState(0);
  const n = s.list.length;
  const l = s.list[act];
  return (
    <div className="o-uc10 o-sec o-wrap">
      <Head />
      <div className="o-uc10-orbit">
        <div className="o-uc10-ring">
          {s.list.map((x, i) => (
            <button
              key={`${x.name}${x.text}`}
              type="button"
              className={`o-uc10-dot ${act === i ? "on" : ""}`}
              style={st({ "--a": `${(360 / n) * i}deg` })}
              onClick={() => setAct(i)}
              aria-label={x.name}
            >
              <span>{initials(x.name)}</span>
            </button>
          ))}
        </div>
        {l && (
          <figure className="o-uc10-q" key={act}>
            <blockquote>{l.text}</blockquote>
            <figcaption>
              <b>{l.name}</b>
              <span>{l.when}</span>
            </figcaption>
          </figure>
        )}
      </div>
      <Form
        onSend={(t) => {
          s.add(t);
          setAct(0);
        }}
        compact
      />
    </div>
  );
}

export const UCAPAN: Opsi[] = [
  {
    nama: "Dua baris berjalan",
    ref: "21st.dev Testimonials Marquee, Infinite Moving Cards",
    C: P1,
  },
  { nama: "Dinding kartu", ref: "21st.dev Staggered Testimonials Grid, Masonry", C: P2 },
  { nama: "Gelembung obrolan", ref: "21st.dev Chat Scroll Area, Twitter Testimonial Cards", C: P3 },
  { nama: "Satu ucapan besar", ref: "21st.dev Quote Crossfade, Single Voice Spotlight", C: P4 },
  { nama: "Tumpukan kartu", ref: "21st.dev Card Stack, Testimonial Coverflow", C: P5 },
  { nama: "Buku tamu bergaris", ref: "21st.dev 3D Journal Page, Refero Anna Jóna", C: P6 },
  { nama: "Daftar bernomor", ref: "21st.dev Editorial Testimonial, Refero Miranda", C: P7 },
  { nama: "Kartu pos", ref: "21st.dev Envelope Thank You, Refero Daniela & Moe", C: P8 },
  { nama: "Kolom berjalan vertikal", ref: "21st.dev Vertical Testimonials Marquee", C: P9 },
  { nama: "Lingkaran inisial", ref: "21st.dev Quote Orbit, Avatar Circles", C: P10 },
];
