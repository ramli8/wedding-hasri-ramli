import type { CSSProperties } from "react";
import { DrawName, Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import "./pengantar.css";

/** Pengantar: salam pembuka dan surat singkat dari mempelai. */

export const L0 = I.letter[0] ?? "";
export const L1 = I.letter[1] ?? "";
/** L0 tanpa "Dengan memohon rahmat…", karena kalimat itu sudah ada di Pembuka 1 tepat di atasnya. */
const L0_TANPA_PEMBUKA = L0.replace(/^Dengan memohon rahmat[^,]*,\s*k/, "K");
const names = `${I.bride.short} & ${I.groom.short}`;
const words = L0.split(" ");
export const AYAT =
  "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu merasa tenteram kepadanya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.";

const st = (o: Record<string, number | string>) => o as CSSProperties;

function P1() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pg1" ref={ref} style={st({ "--len": "240vh", "--n": words.length })}>
      <div className="o-stick o-wrap">
        <Lbl>Bismillahirrahmanirrahim</Lbl>
        <p className="o-pg1-txt">
          {words.map((w, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
            <span key={i} style={st({ "--i": i })}>
              {w}{" "}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

function P2() {
  return (
    <div className="o-pg2 o-sec">
      <article className="o-pg2-paper" data-rv>
        <header className="o-pg2-head">
          <Lbl>Untuk {I.guest.name}</Lbl>
          <Lbl>Jakarta, Mei 2027</Lbl>
        </header>
        <p className="o-pg2-salam">Assalamu’alaikum warahmatullahi wabarakatuh,</p>
        <p className="o-pg2-body">{L0}</p>
        <p className="o-pg2-body">{L1}</p>
        <footer className="o-pg2-sign">
          <span className="o-lbl">Dengan cinta,</span>
          <DrawName text={names} />
        </footer>
      </article>
    </div>
  );
}

function P3() {
  return (
    <div className="o-pg3 o-sec o-wrap">
      <span className="o-pg3-mark" aria-hidden="true">
        “
      </span>
      <blockquote className="o-pg3-q" data-rv>
        {AYAT}
      </blockquote>
      <Lbl className="o-pg3-src">QS. Ar-Rum : 21</Lbl>
      <span className="o-pg3-rule" />
      <p className="o-p o-pg3-body" data-rv style={st({ "--d": 2 })}>
        {L0_TANPA_PEMBUKA}
      </p>
    </div>
  );
}

function P4() {
  return (
    <div className="o-pg4 o-sec o-wrap">
      <Lbl>Bismillahirrahmanirrahim</Lbl>
      <p className="o-pg4-txt">
        Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan kami.
        Ini kisah dua orang yang{" "}
        <mark data-rv style={st({ "--d": 1 })}>
          bertemu di bangku SMP pada 2013
        </mark>
        , sempat{" "}
        <mark data-rv style={st({ "--d": 3 })}>
          terpisah ratusan kilometer
        </mark>
        , lalu memutuskan untuk{" "}
        <mark data-rv style={st({ "--d": 5 })}>
          berjalan bersama
        </mark>
        .
      </p>
    </div>
  );
}

const LINES = [
  "Dengan memohon rahmat",
  "dan ridha Allah SWT,",
  "kami bermaksud",
  "menyelenggarakan",
  "pernikahan kami.",
];
function P5() {
  return (
    <div className="o-pg5 o-sec o-wrap">
      <Lbl>Bismillah</Lbl>
      <h2 className="o-pg5-h">
        {LINES.map((l, i) => (
          <span key={l} className="o-pg5-line" data-rv style={st({ "--d": i })}>
            <span>{l}</span>
          </span>
        ))}
      </h2>
      <p className="o-p o-pg5-sub" data-rv style={st({ "--d": 5 })}>
        {L1}
      </p>
    </div>
  );
}

function P6() {
  const first = L0.charAt(0);
  return (
    <div className="o-pg6 o-sec o-wrap">
      <header className="o-pg6-head">
        <Lbl>Surat dari kami</Lbl>
        <span className="o-pg6-rule" />
        <Lbl>No. 01</Lbl>
      </header>
      <div className="o-pg6-grid">
        <div className="o-pg6-pic" data-rv>
          <Foto id={5} className="o-cover" />
        </div>
        <div className="o-pg6-cols">
          <p className="o-pg6-p">
            <span className="o-pg6-drop">{first}</span>
            {L0.slice(1)}
          </p>
          <p className="o-pg6-p">{L1}</p>
          <Script className="o-pg6-sig">{names}</Script>
        </div>
      </div>
    </div>
  );
}

function P7() {
  return (
    <div className="o-pg7 o-sec o-wrap">
      <Lbl>Bismillahirrahmanirrahim</Lbl>
      <p className="o-pg7-txt">
        {words.map((w, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
          <span key={i} data-rv style={st({ "--d": i * 0.35 })}>
            {w}{" "}
          </span>
        ))}
      </p>
    </div>
  );
}

function P8() {
  const ring = "Bismillahirrahmanirrahim · Hasri & Ramli · 21 Mei 2027 · ";
  return (
    <div className="o-pg8 o-sec o-wrap">
      <div className="o-pg8-disc">
        <div className="o-pg8-pic">
          <Foto id={4} className="o-cover" />
        </div>
        <svg className="o-pg8-ring" viewBox="0 0 400 400" aria-hidden="true">
          <defs>
            <path id="o-pg8-c" d="M200 200 m-178 0 a178 178 0 1 1 356 0 a178 178 0 1 1 -356 0" />
          </defs>
          <text>
            <textPath href="#o-pg8-c">{ring}</textPath>
          </text>
        </svg>
      </div>
      <p className="o-p o-pg8-txt" data-rv>
        {L0}
      </p>
    </div>
  );
}

function P9() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pg9" ref={ref}>
      <div className="o-pg9-bg">
        <Foto id={1} className="o-cover" />
      </div>
      <div className="o-pg9-in o-wrap">
        <Lbl>Bismillahirrahmanirrahim</Lbl>
        <p className="o-pg9-txt" data-rv>
          {L0}
        </p>
        <Script className="o-pg9-sig">{names}</Script>
      </div>
    </div>
  );
}

const FACTS = [
  { q: "Bertemu di mana?", a: "Di bangku SMP, 2013" },
  { q: "Sudah berapa lama?", a: "Empat belas tahun" },
  { q: "Jarak terjauh?", a: "Jember – Surabaya" },
];
function P10() {
  return (
    <div className="o-pg10 o-sec o-wrap">
      <div className="o-pg10-head">
        <Lbl>Bismillahirrahmanirrahim</Lbl>
        <p className="o-p">{L0}</p>
      </div>
      <div className="o-pg10-cards">
        {FACTS.map((f, i) => (
          <button
            key={f.q}
            type="button"
            className="o-pg10-card"
            data-rv
            style={st({ "--d": i })}
            onClick={(e) => e.currentTarget.classList.toggle("on")}
          >
            <span className="o-pg10-face">
              <span className="o-pg10-n">0{i + 1}</span>
              <b>{f.q}</b>
              <span className="o-lbl">Ketuk untuk jawaban</span>
            </span>
            <span className="o-pg10-face back">
              <Script className="o-pg10-a">{f.a}</Script>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export const PENGANTAR: Opsi[] = [
  { nama: "Kata menyala satu per satu", ref: "21st.dev Scroll word reveal (Motion)", C: P1 },
  {
    nama: "Surat di atas kertas",
    ref: "Refero Anna Jóna (surat di kertas), Handwriting Signature",
    C: P2,
  },
  { nama: "Ayat dan surat", ref: "21st.dev Editorial Testimonial, undangan Indonesia", C: P3 },
  { nama: "Stabilo tergores", ref: "21st.dev Text Highlight, Draw Random Underline", C: P4 },
  { nama: "Baris naik dari masker", ref: "21st.dev Vertical Cut Reveal, Split Reveal Text", C: P5 },
  { nama: "Surat kabar dengan huruf awal", ref: "Refero Miranda (broadsheet), Dries Bos", C: P6 },
  { nama: "Kata dari kabur ke jelas", ref: "21st.dev Blur Out Up, Daybreak Text Reveal", C: P7 },
  { nama: "Teks melingkar", ref: "21st.dev Curved Text Loop, Text Along Path", C: P8 },
  { nama: "Teks di atas foto", ref: "21st.dev Parallax Scrolling, Cover Bleed", C: P9 },
  {
    nama: "Kartu tanya jawab",
    ref: "Refero Daniela & Moe Wedding (fun facts), 21st.dev 3D Flip Card",
    C: P10,
  },
];
