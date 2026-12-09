import { type CSSProperties, useState } from "react";
import { EVENTS, EvInfo, Head, MapBtn } from "./acara.js";
import { I, Lbl, type Opsi, Script } from "./kit.js";
import "./acara2.css";

/** Acara, opsi 11–15 (riset lanjutan). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const hourDeg = (t: string) => {
  const [h = 0, m = 0] = t.split(".").map(Number);
  return { h: ((h % 12) + m / 60) * 30, m: m * 6 };
};

function P11() {
  return (
    <div className="o-ac11 o-sec o-wrap">
      <Head />
      <div className="o-ac11-list">
        {EVENTS.map((e, i) => (
          <article key={e.id} className="o-ac11-tix" data-rv style={st({ "--d": i * 2 })}>
            <div className="o-ac11-main">
              <Lbl>Admit one · {e.name}</Lbl>
              <h3 className="o-ac11-venue">{e.venue}</h3>
              <p className="o-ac11-addr">{e.address}</p>
              <MapBtn e={e} ghost />
            </div>
            <div className="o-ac11-stub">
              <span className="o-ac11-no">No. 0{i + 1}</span>
              <b>{e.time}</b>
              <Lbl>WIB</Lbl>
              <span className="o-ac11-d">21.05.27</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function P12() {
  const [a, r] = EVENTS;
  if (!a || !r) return null;
  const rows: [string, string, string][] = [
    ["Acara", a.name, r.name],
    ["Waktu", a.range, r.range],
    ["Tempat", a.venue, r.venue],
    ["Alamat", a.address, r.address],
  ];
  return (
    <div className="o-ac12 o-sec o-wrap">
      <div className="o-ac12-top">
        <h2 className="o-ac12-h">2027.05.21</h2>
        <Lbl>Jumat · {I.city}</Lbl>
      </div>
      <div className="o-ac12-tbl" data-rv>
        {rows.map(([k, x, y]) => (
          <div key={k} className="o-ac12-r">
            <Lbl>{k}</Lbl>
            <span>{x}</span>
            <span>{y}</span>
          </div>
        ))}
        <div className="o-ac12-r">
          <Lbl>Peta</Lbl>
          <MapBtn e={a} ghost />
          <MapBtn e={r} ghost />
        </div>
      </div>
    </div>
  );
}

function P13() {
  return (
    <div className="o-ac13 o-sec o-wrap">
      <Head />
      <div className="o-ac13-row">
        {EVENTS.map((e, i) => {
          const d = hourDeg(e.time);
          return (
            <article key={e.id} className="o-ac13-it" data-rv style={st({ "--d": i * 2 })}>
              <div
                className="o-ac13-clock"
                role="img"
                aria-label={`Pukul ${e.time}`}
                style={st({ "--h": `${d.h}deg`, "--m": `${d.m}deg` })}
              >
                {Array.from({ length: 12 }, (_, k) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: tanda jam tetap
                  <i key={k} style={st({ "--t": `${k * 30}deg` })} />
                ))}
                <span className="h" />
                <span className="m" />
                <b>{e.time}</b>
              </div>
              <EvInfo e={e} />
              <MapBtn e={e} ghost />
            </article>
          );
        })}
      </div>
    </div>
  );
}

function P14() {
  const [a, r] = EVENTS;
  if (!a || !r) return null;
  return (
    <div className="o-ac14 o-sec o-wrap">
      <Head />
      <div className="o-ac14-map" data-rv>
        <svg viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true">
          <path d="M140 330 C 260 120, 420 380, 560 220 S 800 60, 860 110" />
        </svg>
        <div className="o-ac14-pin a">
          <span className="o-ac14-dot">1</span>
          <div>
            <b>{a.venue}</b>
            <Lbl>
              {a.name} · {a.time}
            </Lbl>
          </div>
        </div>
        <div className="o-ac14-pin r">
          <span className="o-ac14-dot">2</span>
          <div>
            <b>{r.venue}</b>
            <Lbl>
              {r.name} · {r.time}
            </Lbl>
          </div>
        </div>
      </div>
      <div className="o-ac14-cards">
        {EVENTS.map((e) => (
          <div key={e.id}>
            <EvInfo e={e} />
            <MapBtn e={e} ghost />
          </div>
        ))}
      </div>
    </div>
  );
}

function P15() {
  const [open, setOpen] = useState(false);
  return (
    <div className="o-ac15 o-sec o-wrap">
      <Head />
      <div className={`o-ac15-env ${open ? "on" : ""}`}>
        {EVENTS.map((e, i) => (
          <article
            key={e.id}
            className="o-ac15-card"
            style={st({ "--k": i ? 1 : -1 })}
            aria-hidden={!open}
          >
            <Lbl>0{i + 1}</Lbl>
            <EvInfo e={e} />
            {open && <MapBtn e={e} ghost />}
          </article>
        ))}
        <div className="o-ac15-pocket">
          <Script className="o-ac15-s">21 · 05</Script>
        </div>
        <div className="o-ac15-flap" />
      </div>
      {!open && (
        <div className="o-ac-c">
          <button type="button" className="o-btn" onClick={() => setOpen(true)}>
            Keluarkan kartu
          </button>
        </div>
      )}
    </div>
  );
}

export const ACARA2: Opsi[] = [
  { nama: "Tiket masuk berpotongan", ref: "21st.dev Admit One Ticket, Ticket Stub", C: P11 },
  { nama: "Tabel spesifikasi", ref: "Awwwards Tomoro Sugawara, Refero Miranda", C: P12 },
  { nama: "Jam analog", ref: "21st.dev Clock, Time Window", C: P13 },
  { nama: "Rute dua titik", ref: "21st.dev Location Map, Path Drawing", C: P14 },
  { nama: "Amplop berisi dua kartu", ref: "21st.dev Envelope Scroll to Open", C: P15 },
];
