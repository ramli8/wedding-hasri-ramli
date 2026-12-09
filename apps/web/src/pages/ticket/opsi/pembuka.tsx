import { type CSSProperties, useRef } from "react";
import { DrawName, Foto, I, Lbl, type Opsi, Script, useScene } from "./kit.js";
import "./pembuka.css";

/** Pembuka: layar pertama setelah sampul dibuka. */

const names = `${I.bride.short} & ${I.groom.short}`;

function P1() {
  return (
    <div className="o-pb1">
      <Foto id={4} alt={names} className="o-cover" />
      <div className="o-pb1-in">
        <Lbl>Dengan memohon rahmat Allah SWT</Lbl>
        <DrawName text={names} />
        <p className="o-pb1-date">Jumat · 21 Mei 2027 · Jakarta</p>
      </div>
    </div>
  );
}

function P2() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pb2" ref={ref} style={{ "--len": "260vh" } as CSSProperties}>
      <div className="o-stick">
        <div className="o-pb2-txt">
          <Lbl>Undangan pernikahan</Lbl>
          <h2 className="o-h2">
            {I.bride.short} <em>&amp;</em> {I.groom.short}
          </h2>
        </div>
        <div className="o-pb2-arch">
          <Foto id={1} alt={names} className="o-cover" />
        </div>
        <p className="o-pb2-date o-lbl">21 · 05 · 2027</p>
      </div>
    </div>
  );
}

function P3() {
  const ref = useScene<HTMLDivElement>("pin");
  const slats = 7;
  return (
    <div className="o-pin o-pb3" ref={ref} style={{ "--len": "260vh" } as CSSProperties}>
      <div className="o-stick">
        <Foto id={1} className="o-cover o-pb3-back" />
        <div className="o-pb3-slats">
          {Array.from({ length: slats }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: bilah tetap
              key={i}
              className="o-pb3-slat"
              style={
                { "--i": i, "--n": slats, "--c": Math.abs(i - (slats - 1) / 2) } as CSSProperties
              }
            >
              <Foto id={4} className="o-pb3-img" />
            </div>
          ))}
        </div>
        <div className="o-pb3-t1">
          <Lbl>Kami akan menikah</Lbl>
          <Script>{names}</Script>
        </div>
        <div className="o-pb3-t2">
          <Lbl>Jumat</Lbl>
          <b>21 Mei 2027</b>
          <Lbl>Jakarta</Lbl>
        </div>
      </div>
    </div>
  );
}

function P4() {
  return (
    <div className="o-pb4">
      <div className="o-wrap o-pb4-grid">
        <div className="o-pb4-txt">
          <Lbl>Undangan pernikahan</Lbl>
          <h2 className="o-pb4-h" data-rv>
            {I.bride.short}
            <br />
            <Script>dan</Script>
            <br />
            {I.groom.short}
          </h2>
          <p className="o-p" data-rv style={{ "--d": 2 } as CSSProperties}>
            Jumat, 21 Mei 2027. Akad di Masjid Al-Ikhlas, resepsi di Gedung Graha Bunga, Jakarta.
          </p>
        </div>
        <div className="o-pb4-col">
          <div className="o-pb4-a" data-rv style={{ "--d": 1 } as CSSProperties}>
            <Foto id={4} className="o-cover" />
          </div>
          <div className="o-pb4-b" data-rv style={{ "--d": 3 } as CSSProperties}>
            <Foto id={5} className="o-cover" />
          </div>
        </div>
      </div>
    </div>
  );
}

function P5() {
  return (
    <div className="o-pb5 o-wrap">
      <div className="o-pb5-top">
        <Lbl>{I.bride.full}</Lbl>
        <Lbl>{I.groom.full}</Lbl>
      </div>
      <p className="o-pb5-row" data-rv>
        <span>21</span>
        <span className="o-pb5-pill">
          <Foto id={4} className="o-cover" />
        </span>
        <span>Mei</span>
      </p>
      <p className="o-pb5-row" data-rv style={{ "--d": 1 } as CSSProperties}>
        <span className="o-pb5-pill wide">
          <Foto id={1} className="o-cover" />
        </span>
        <span>2027</span>
      </p>
      <div className="o-pb5-foot" data-rv style={{ "--d": 2 } as CSSProperties}>
        <Script className="o-pb5-s">{names}</Script>
        <Lbl>Jumat · Jakarta</Lbl>
      </div>
    </div>
  );
}

function P6() {
  return (
    <div className="o-pb6 o-wrap">
      <Lbl>Kabar bahagia</Lbl>
      <p className="o-pb6-s">
        <span data-rv>Dua orang</span>{" "}
        <span className="o-pb6-pic" data-rv style={{ "--d": 1 } as CSSProperties}>
          <Foto id={5} className="o-cover" />
        </span>{" "}
        <span data-rv style={{ "--d": 2 } as CSSProperties}>
          yang bertemu di bangku SMP
        </span>{" "}
        <span className="o-pb6-pic" data-rv style={{ "--d": 3 } as CSSProperties}>
          <Foto id={1} className="o-cover" />
        </span>{" "}
        <span data-rv style={{ "--d": 4 } as CSSProperties}>
          akhirnya <em>menikah</em>
        </span>{" "}
        <span className="o-pb6-pic" data-rv style={{ "--d": 5 } as CSSProperties}>
          <Foto id={4} className="o-cover" />
        </span>{" "}
        <span data-rv style={{ "--d": 6 } as CSSProperties}>
          pada 21 Mei 2027.
        </span>
      </p>
      <Script className="o-pb6-sig">{names}</Script>
    </div>
  );
}

function P7() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pb7" ref={ref} style={{ "--len": "220vh" } as CSSProperties}>
      <div className="o-stick">
        <div className="o-pb7-fan">
          {([5, 4, 1] as const).map((id, i) => (
            <div key={id} className="o-pb7-card" style={{ "--i": i - 1 } as CSSProperties}>
              <Foto id={id} className="o-cover" />
            </div>
          ))}
        </div>
        <div className="o-pb7-txt">
          <Script className="o-pb7-name">{names}</Script>
          <Lbl>21 Mei 2027 · Jakarta</Lbl>
        </div>
      </div>
    </div>
  );
}

function P8() {
  const ref = useScene<HTMLDivElement>("pin");
  return (
    <div className="o-pin o-pb8" ref={ref} style={{ "--len": "280vh" } as CSSProperties}>
      <div className="o-stick">
        <div className="o-pb8-env">
          <div className="o-pb8-back" />
          <div className="o-pb8-card">
            <Lbl>Undangan pernikahan</Lbl>
            <Script className="o-pb8-name">{names}</Script>
            <span className="o-pb8-rule" />
            <p>Jumat, 21 Mei 2027</p>
            <Lbl>Jakarta</Lbl>
          </div>
          <div className="o-pb8-front" />
          <div className="o-pb8-flap" />
          <div className="o-pb8-ribbon" />
          <div className="o-pb8-seal">H&amp;R</div>
        </div>
        <p className="o-pb8-hint o-lbl">Gulir untuk membuka</p>
      </div>
    </div>
  );
}

function P9() {
  const ref = useScene<HTMLDivElement>("pin");
  const around = [1, 5, 1, 5] as const;
  return (
    <div className="o-pin o-pb9" ref={ref} style={{ "--len": "260vh" } as CSSProperties}>
      <div className="o-stick">
        {around.map((id, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: posisi tetap
          <div key={i} className={`o-pb9-z o-pb9-s${i}`}>
            <div className="o-pb9-f">
              <Foto id={id} className="o-cover" />
            </div>
          </div>
        ))}
        <div className="o-pb9-z o-pb9-main">
          <div className="o-pb9-f">
            <Foto id={4} className="o-cover" />
          </div>
        </div>
        <div className="o-pb9-txt">
          <Script className="o-pb9-name">{names}</Script>
          <Lbl>21 Mei 2027</Lbl>
        </div>
      </div>
    </div>
  );
}

function P10() {
  const tp = useRef<SVGTextPathElement>(null);
  const ref = useScene<HTMLDivElement>("pass", (p) => {
    tp.current?.setAttribute("startOffset", `${(-p * 50).toFixed(2)}%`);
  });
  const line = `${I.bride.full} · ${I.groom.full} · 21 Mei 2027 · `;
  return (
    <div className="o-pb10" ref={ref}>
      <div className="o-pb10-stage">
        <div className="o-pb10-arch">
          <Foto id={4} className="o-cover" />
        </div>
        <svg className="o-pb10-ring" viewBox="0 0 600 760" aria-hidden="true">
          <defs>
            <path id="o-pb10-path" d="M40 760 V300 A260 260 0 0 1 560 300 V760" />
          </defs>
          <text>
            <textPath ref={tp} href="#o-pb10-path" className="o-pb10-tp">
              {line}
              {line}
            </textPath>
          </text>
        </svg>
      </div>
      <div className="o-pb10-txt">
        <Script className="o-pb10-name">{names}</Script>
        <Lbl>Jumat · Jakarta</Lbl>
      </div>
    </div>
  );
}

export const PEMBUKA: Opsi[] = [
  { nama: "Foto lanjutan sampul", ref: "21st.dev Cover Bleed Hero + nama tergores", C: P1 },
  { nama: "Lengkung membesar", ref: "21st.dev Scroll Media Expansion, Refero mostlikely", C: P2 },
  { nama: "Tirai bilah", ref: "21st.dev Slat Shutter Hero", C: P3 },
  { nama: "Kolase editorial", ref: "21st.dev Editorial Collage Hero, Refero Cori Corinne", C: P4 },
  { nama: "Tanggal berfoto", ref: "Refero Christopher Ireland (foto di dalam teks)", C: P5 },
  {
    nama: "Kalimat berfoto",
    ref: "Refero Christopher Ireland, 21st.dev Scroll word reveal",
    C: P6,
  },
  { nama: "Kipas foto", ref: "21st.dev Centered Hero with Image Fan, Card Fan", C: P7 },
  { nama: "Amplop berpita", ref: "21st.dev Envelope Scroll to Open (Le Invite)", C: P8 },
  { nama: "Zoom parallax", ref: "21st.dev Zoom Parallax", C: P9 },
  { nama: "Nama di jalur lengkung", ref: "21st.dev Text Along Path, Halo Arch", C: P10 },
];
