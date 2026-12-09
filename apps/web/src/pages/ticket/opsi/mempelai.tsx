import { type CSSProperties, useState } from "react";
import { photo } from "../issue/photos.js";
import { Foto, Lbl, type Opsi, PAIR, Script, useScene } from "./kit.js";
import "./mempelai.css";

/** Mempelai: dua profil (nama lengkap, orang tua, Instagram). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
export const ROLE = ["Mempelai wanita", "Mempelai pria"];
export type P = (typeof PAIR)[number];

export function Ig({ p }: { p: P }) {
  return (
    <a
      className="o-mp-ig"
      href={`https://instagram.com/${p.instagram}`}
      target="_blank"
      rel="noreferrer"
    >
      @{p.instagram}
    </a>
  );
}
export function Info({ p, i }: { p: P; i: number }) {
  return (
    <div className="o-mp-info">
      <Lbl>{ROLE[i]}</Lbl>
      <b className="o-mp-full">{p.full}</b>
      <span className="o-mp-par">{p.parents}</span>
      <Ig p={p} />
    </div>
  );
}

function P1() {
  return (
    <div className="o-mp1 o-sec o-wrap">
      <div className="o-mp1-grid">
        {PAIR.map((p, i) => (
          <article key={p.full} className="o-mp1-card" data-rv style={st({ "--d": i * 2 })}>
            <div className="o-mp1-arch">
              <Foto id={p.pic} alt={p.full} className="o-cover" />
            </div>
            <Script className="o-mp1-name">{p.short}</Script>
            <Info p={p} i={i} />
          </article>
        ))}
        <span className="o-mp1-amp" aria-hidden="true">
          &amp;
        </span>
      </div>
    </div>
  );
}

function P2() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-mp2" ref={ref} style={st({ "--len": "300vh" })}>
      <div className="o-stick o-mp2-in">
        <div className="o-mp2-pics">
          {PAIR.map((p, i) => (
            <div key={p.full} className={`o-mp2-pic o-mp2-pic${i}`}>
              <Foto id={p.pic} alt={p.full} className="o-cover" />
            </div>
          ))}
        </div>
        <div className="o-mp2-txts">
          {PAIR.map((p, i) => (
            <div key={p.full} className={`o-mp2-txt o-mp2-txt${i}`}>
              <span className="o-mp2-n">0{i + 1}</span>
              <h3 className="o-mp2-name">{p.short}</h3>
              <Info p={p} i={i} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P3() {
  return (
    <div className="o-mp3 o-sec">
      {PAIR.map((p, i) => (
        <article key={p.full} className="o-mp3-row o-wrap">
          <h3
            className="o-mp3-word"
            data-rv
            style={st({ backgroundImage: `url("${photo(p.pic)}")`, "--y": i ? "30%" : "35%" })}
          >
            {p.short}
          </h3>
          <Info p={p} i={i} />
          {i === 0 && <Script className="o-mp3-amp">&amp;</Script>}
        </article>
      ))}
    </div>
  );
}

function P4() {
  const [on, setOn] = useState<Record<number, boolean>>({});
  return (
    <div className="o-mp4 o-sec o-wrap">
      <Lbl className="o-mp-center">Ketuk kartu untuk mengenal kami</Lbl>
      <div className="o-mp4-grid">
        {PAIR.map((p, i) => (
          <button
            key={p.full}
            type="button"
            className={`o-mp4-card ${on[i] ? "on" : ""}`}
            aria-pressed={!!on[i]}
            onClick={() => setOn((o) => ({ ...o, [i]: !o[i] }))}
          >
            <span className="o-mp4-face">
              <Foto id={p.pic} alt={p.full} className="o-cover" />
              <Script className="o-mp4-name">{p.short}</Script>
            </span>
            <span className="o-mp4-face back">
              <Lbl>{ROLE[i]}</Lbl>
              <b className="o-mp-full">{p.full}</b>
              <span className="o-mp-par">{p.parents}</span>
              <span className="o-mp-ig">@{p.instagram}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function P5() {
  return (
    <div className="o-mp5 o-sec">
      <div className="o-mp5-rail">
        <svg
          className="o-mp5-string"
          viewBox="0 0 1000 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 10 Q500 90 1000 10" />
        </svg>
        <div className="o-mp5-row">
          {PAIR.map((p, i) => (
            <figure key={p.full} className="o-mp5-pol" style={st({ "--i": i })}>
              <span className="o-mp5-peg" />
              <div className="o-mp5-img">
                <Foto id={p.pic} alt={p.full} className="o-cover" />
              </div>
              <Script className="o-mp5-name">{p.short}</Script>
            </figure>
          ))}
        </div>
      </div>
      <div className="o-wrap o-mp5-info">
        {PAIR.map((p, i) => (
          <Info key={p.full} p={p} i={i} />
        ))}
      </div>
    </div>
  );
}

function P6() {
  const [act, setAct] = useState(0);
  return (
    <div className="o-mp6 o-sec o-wrap">
      <div className="o-mp6-grid">
        <ol className="o-mp6-list">
          {PAIR.map((p, i) => (
            <li key={p.full} className={act === i ? "on" : ""}>
              <button
                type="button"
                onClick={() => setAct(i)}
                onMouseEnter={() => setAct(i)}
                aria-expanded={act === i}
              >
                <span className="o-mp6-n">0{i + 1}</span>
                <span className="o-mp6-name">{p.full}</span>
              </button>
              <div className="o-mp6-body">
                <div>
                  <span className="o-mp-par">{p.parents}</span>
                  <Ig p={p} />
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="o-mp6-pics">
          {PAIR.map((p, i) => (
            <div key={p.full} className={`o-mp6-pic ${act === i ? "on" : ""}`}>
              <Foto id={p.pic} alt={p.full} className="o-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P7() {
  const [act, setAct] = useState(0);
  return (
    <div className="o-mp7 o-sec o-wrap">
      <div className="o-mp7-row">
        {PAIR.map((p, i) => (
          <button
            key={p.full}
            type="button"
            className={`o-mp7-panel ${act === i ? "on" : ""}`}
            onClick={() => setAct(i)}
            onMouseEnter={() => setAct(i)}
            aria-expanded={act === i}
          >
            <Foto id={p.pic} alt={p.full} className="o-cover" />
            <span className="o-mp7-v">{p.short}</span>
            <span className="o-mp7-info">
              <Script className="o-mp7-name">{p.short}</Script>
              <b>{p.full}</b>
              <span>{p.parents}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function P8() {
  return (
    <div className="o-mp8 o-sec o-wrap">
      <div className="o-mp8-circles">
        {PAIR.map((p, i) => (
          <div key={p.full} className="o-mp8-c" data-rv style={st({ "--d": i * 2 })}>
            <Foto id={p.pic} alt={p.full} className="o-cover" />
          </div>
        ))}
        <Script className="o-mp8-amp">&amp;</Script>
      </div>
      <div className="o-mp8-info">
        {PAIR.map((p, i) => (
          <div key={p.full} className="o-mp8-col">
            <Script className="o-mp8-name">{p.short}</Script>
            <Info p={p} i={i} />
          </div>
        ))}
      </div>
    </div>
  );
}

function P9() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-mp9 o-sec" ref={ref}>
      <div className="o-wrap o-mp9-grid">
        {PAIR.map((p, i) => (
          <div key={p.full} className={`o-mp9-col o-mp9-col${i}`}>
            <div className="o-mp9-pic">
              <Foto id={p.pic} alt={p.full} className="o-cover" />
              <span className="o-mp9-tag">{ROLE[i]}</span>
            </div>
            <h3 className="o-mp9-name">{p.short}</h3>
            <Info p={p} i={i} />
          </div>
        ))}
      </div>
    </div>
  );
}

const QUOTES = ["“Dimulai dari pinjam catatan.”", "“Nol kilometer, untuk seterusnya.”"];
function P10() {
  return (
    <div className="o-mp10 o-sec o-wrap">
      {PAIR.map((p, i) => (
        <article key={p.full} className={`o-mp10-row ${i ? "rev" : ""}`}>
          <div className="o-mp10-pic" data-rv>
            <Foto id={p.pic} alt={p.full} className="o-cover" />
          </div>
          <div className="o-mp10-txt" data-rv style={st({ "--d": 2 })}>
            <Lbl>{ROLE[i]}</Lbl>
            <h3 className="o-mp10-name">
              <em>{p.short}</em>
            </h3>
            <p className="o-mp10-q">{QUOTES[i]}</p>
            <span className="o-mp-full">{p.full}</span>
            <span className="o-mp-par">{p.parents}</span>
            <Ig p={p} />
          </div>
        </article>
      ))}
    </div>
  );
}

export const MEMPELAI: Opsi[] = [
  { nama: "Dua lengkung", ref: "21st.dev Arch Gallery, Refero mostlikely (lengkung)", C: P1 },
  {
    nama: "Foto berganti, teks bergulir",
    ref: "21st.dev Scroll Reveal Content, Split Panel Image-Synced",
    C: P2,
  },
  {
    nama: "Foto di dalam nama",
    ref: "Pola yang dulu disukai (Columbia 100), 21st.dev Image Mask",
    C: P3,
  },
  { nama: "Kartu dibalik", ref: "21st.dev 3D Flip Card, Team Lanyard Rail (badge dibalik)", C: P4 },
  { nama: "Polaroid digantung", ref: "21st.dev Hanging Polaroid Image Carousel", C: P5 },
  {
    nama: "Daftar nama besar",
    ref: "21st.dev Index List Image Gallery, Editorial service list",
    C: P6,
  },
  {
    nama: "Panel melebar",
    ref: "21st.dev Collapsing Cards Accordion, Hover Expand Gallery",
    C: P7,
  },
  { nama: "Dua lingkaran bertemu", ref: "21st.dev Avatar Circles, Halo Ring", C: P8 },
  {
    nama: "Kolom bergeser berlawanan",
    ref: "21st.dev Team Section with Duotone Portraits, Parallax Grid Scroll",
    C: P9,
  },
  { nama: "Zig-zag editorial", ref: "Refero Cori Corinne, 21st.dev Editorial Testimonial", C: P10 },
];
