import type { CSSProperties } from "react";
import { DrawName, Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import "./penutup.css";

/** Penutup: terima kasih, keluarga yang turut mengundang, nama mempelai. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const names = `${I.bride.short} & ${I.groom.short}`;
export const MSG =
  "Merupakan kehormatan bagi kami bila Anda berkenan hadir dan memberikan doa restu.";
export const CREDITS = I.credits.filter(
  (c) => c.role !== "Disutradarai oleh" && c.role !== "Lokasi",
);
export const FAM = CREDITS.filter(
  (c) => c.role.startsWith("Orang tua") || c.role === "Turut mengundang",
);

function P1() {
  const ref = useScene<HTMLDivElement>("pass");
  return (
    <div className="o-pt1" ref={ref}>
      <div className="o-pt1-in">
        <div className="o-pt1-top o-wrap">
          <Lbl>Terima kasih</Lbl>
          <Lbl>21.05.2027</Lbl>
        </div>
        <p className="o-pt1-msg o-wrap">{MSG}</p>
        <Script className="o-pt1-name">{names}</Script>
      </div>
    </div>
  );
}

function P2() {
  return (
    <div className="o-pt2">
      <Foto id={1} className="o-cover" />
      <div className="o-pt2-txt o-wrap">
        <Script className="o-pt2-s">Terima kasih</Script>
        <p>{MSG}</p>
        <Lbl>Wassalamu’alaikum warahmatullahi wabarakatuh</Lbl>
      </div>
    </div>
  );
}

function P3() {
  return (
    <div className="o-pt3 o-sec o-wrap">
      <svg className="o-pt3-sign" viewBox="0 0 1000 260" aria-hidden="true" data-rv>
        <text x="500" y="190" textAnchor="middle">
          Terima kasih
        </text>
      </svg>
      <p className="o-pt3-msg" data-rv style={st({ "--d": 20 })}>
        {MSG}
      </p>
      <div className="o-pt3-row" data-rv style={st({ "--d": 24 })}>
        <span className="o-pt3-rule" />
        <Lbl>{names}</Lbl>
        <span className="o-pt3-rule" />
      </div>
    </div>
  );
}

function P4() {
  return (
    <div className="o-pt4 o-sec o-wrap">
      <Lbl>Kami yang berbahagia</Lbl>
      <Script className="o-pt4-name">{names}</Script>
      <div className="o-pt4-list">
        {CREDITS.map((c) => (
          <div key={c.role} className="o-pt4-it" data-rv>
            <Lbl>{c.role}</Lbl>
            {c.names.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        ))}
      </div>
      <p className="o-pt4-msg">{MSG}</p>
    </div>
  );
}

function P5() {
  return (
    <div className="o-pt5 o-sec o-wrap">
      <div className="o-pt5-arch" data-rv>
        <Foto id={4} className="o-cover" />
      </div>
      <div className="o-pt5-txt">
        <Lbl>Sampai jumpa</Lbl>
        <h2 className="o-pt5-h">
          di hari <em>bahagia</em> kami
        </h2>
        <p className="o-p">{MSG}</p>
        <Script className="o-pt5-s">{names}</Script>
      </div>
    </div>
  );
}

function P6() {
  const words = [
    "Terima kasih",
    "Matur nuwun",
    "Hatur nuhun",
    "Terima kasih",
    "Matur nuwun",
    "Hatur nuhun",
  ];
  return (
    <div className="o-pt6 o-sec">
      {[0, 1].map((r) => (
        <div key={r} className="o-pt6-mq">
          <div className={`o-pt6-track ${r ? "rev" : ""}`}>
            {[...words, ...words].map((w, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: daftar diulang untuk efek berjalan
              <span key={i} className={i % 2 ? "s" : ""} aria-hidden={i > 0}>
                {w}
                <i>✦</i>
              </span>
            ))}
          </div>
        </div>
      ))}
      <div className="o-wrap o-pt6-foot">
        <p className="o-p">{MSG}</p>
        <Lbl>{names} · 21.05.2027</Lbl>
      </div>
    </div>
  );
}

function P7() {
  return (
    <div className="o-pt7 o-sec o-wrap">
      <div className="o-pt7-mono" data-rv>
        <span>H</span>
        <i>&amp;</i>
        <span>R</span>
      </div>
      <p className="o-pt7-msg">{MSG}</p>
      <div className="o-pt7-cols">
        {FAM.map((c) => (
          <div key={c.role}>
            <Lbl>{c.role}</Lbl>
            {c.names.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const W = MSG.split(" ");
function P8() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pt8" ref={ref} style={st({ "--len": "220vh", "--n": W.length })}>
      <div className="o-stick o-wrap o-pt8-in">
        <Lbl>Penutup</Lbl>
        <p className="o-pt8-txt">
          {W.map((w, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan kata tetap
            <span key={i} style={st({ "--i": i })}>
              {w}{" "}
            </span>
          ))}
        </p>
        <div className="o-pt8-sign">
          <Script className="o-pt8-s">{names}</Script>
        </div>
      </div>
    </div>
  );
}

function P9() {
  return (
    <div className="o-pt9 o-sec o-wrap">
      <div className="o-pt9-env" data-rv>
        <div className="o-pt9-body">
          <Script className="o-pt9-s">Terima kasih</Script>
          <p>{MSG}</p>
        </div>
        <div className="o-pt9-flap" />
        <span className="o-pt9-btn a" />
        <span className="o-pt9-btn b" />
        <svg className="o-pt9-cord" viewBox="0 0 200 120" aria-hidden="true">
          <path d="M60 30 C 110 0, 160 60, 140 80 S 70 110, 60 30 C 50 -10, 150 10, 140 80" />
        </svg>
      </div>
      <Lbl className="o-pt9-l">{names} · 21.05.2027</Lbl>
    </div>
  );
}

function P10() {
  return (
    <div className="o-pt10">
      <div className="o-wrap o-pt10-top">
        <p className="o-pt10-msg">{MSG}</p>
        <div className="o-pt10-meta">
          <Lbl>Akad · Masjid Al-Ikhlas</Lbl>
          <Lbl>Resepsi · Gedung Graha Bunga</Lbl>
          <Lbl>Jumat, 21 Mei 2027</Lbl>
        </div>
      </div>
      <div className="o-pt10-word" role="img" aria-label={names}>
        <DrawName text={names} />
      </div>
      <div className="o-wrap o-pt10-bar">
        <Lbl>Dibuat dengan cinta</Lbl>
        <Lbl>Hasri &amp; Ramli 2027</Lbl>
      </div>
    </div>
  );
}

export const PENUTUP: Opsi[] = [
  {
    nama: "Penutup gelap dengan nama",
    ref: "21st.dev Giant Wordmark Footer, Footer reveal",
    C: P1,
  },
  { nama: "Foto penuh + terima kasih", ref: "21st.dev Cover Bleed, Fashion Poster Footer", C: P2 },
  { nama: "Terima kasih tergores", ref: "21st.dev Handwriting Signature Footer", C: P3 },
  { nama: "Keluarga yang mengundang", ref: "Undangan Indonesia, Refero Miranda", C: P4 },
  { nama: "Foto lengkung", ref: "21st.dev Arch Gallery, Refero mostlikely", C: P5 },
  { nama: "Terima kasih berjalan", ref: "21st.dev Text Marquee, Scroll Velocity Text", C: P6 },
  { nama: "Monogram", ref: "Refero Daniela & Moe Wedding, Ornate footer", C: P7 },
  { nama: "Kalimat menyala", ref: "21st.dev Scroll word reveal (Motion)", C: P8 },
  { nama: "Amplop bertali", ref: "21st.dev Envelope Thank You Footer", C: P9 },
  { nama: "Nama raksasa tergores", ref: "21st.dev Giant Wordmark Footer, SVG Text Draw", C: P10 },
];
