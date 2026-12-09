import type { CSSProperties } from "react";
import { EVENTS, EvInfo, Head, MapBtn } from "./acara.js";
import { Foto, I, Lbl, type Opsi, Script, useCountdown } from "./kit.js";
import "./acara3.css";

/** Acara, opsi 16–20 (riset lanjutan kedua). */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const toH = (t: string) => {
  const [h = 0, m = 0] = t.split(/[.:]/).map(Number);
  return h + m / 60;
};
const span = (e: (typeof EVENTS)[number]) => {
  const [a = "", b = ""] = e.range
    .replace(" WIB", "")
    .split("–")
    .map((x) => x.trim());
  return [toH(a), toH(b)] as const;
};

function P16() {
  return (
    <div className="o-ac16 o-sec o-wrap">
      <div className="o-ac16-card" data-rv>
        <Lbl>Dengan memohon rahmat Allah SWT</Lbl>
        <Script className="o-ac16-s">
          {I.bride.short} &amp; {I.groom.short}
        </Script>
        <p className="o-ac16-day">{I.dateLabel}</p>
        <div className="o-ac16-evs">
          {EVENTS.map((e) => (
            <div key={e.id} className="o-ac16-ev">
              <h3>{e.name}</h3>
              <p className="o-ac16-t">{e.range}</p>
              <p>{e.venue}</p>
              <p className="o-ac16-a">{e.address}</p>
              <MapBtn e={e} ghost />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const H0 = 7;
const H1 = 15;
function P17() {
  return (
    <div className="o-ac17 o-sec o-wrap">
      <Head />
      <div className="o-ac17-ruler" data-rv>
        <div className="o-ac17-ticks" aria-hidden="true">
          {Array.from({ length: H1 - H0 + 1 }, (_, k) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: jam tetap
            <span key={H0 + k} style={st({ "--t": k / (H1 - H0) })}>
              {String(H0 + k).padStart(2, "0")}.00
            </span>
          ))}
        </div>
        {EVENTS.map((e, k) => {
          const [a, b] = span(e);
          return (
            <div
              key={e.id}
              className={`o-ac17-blk ${k ? "r" : ""}`}
              style={st({ "--a": (a - H0) / (H1 - H0), "--b": (b - H0) / (H1 - H0), "--d": k })}
            >
              <b>{e.name}</b>
              <span>{e.range}</span>
            </div>
          );
        })}
      </div>
      <div className="o-ac17-cards">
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

function P18() {
  return (
    <div className="o-ac18 o-sec o-wrap">
      <Lbl>{I.dateLabel}</Lbl>
      {EVENTS.map((e, k) => (
        <div key={e.id} className="o-ac18-row" data-rv style={st({ "--d": k * 2 })}>
          <span className="o-ac18-big">{e.time}</span>
          <div className="o-ac18-info">
            <EvInfo e={e} />
            <MapBtn e={e} ghost />
          </div>
        </div>
      ))}
    </div>
  );
}

function P19() {
  return (
    <div className="o-ac19">
      <Foto id={2} className="o-cover o-ac19-ph" />
      <div className="o-wrap o-ac19-in">
        <div className="o-ac19-card" data-rv>
          <Head />
          {EVENTS.map((e) => (
            <div key={e.id} className="o-ac19-ev">
              <EvInfo e={e} />
              <MapBtn e={e} ghost />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function P20() {
  const cd = useCountdown();
  const t0 = new Date(I.since).getTime();
  const t1 = new Date(I.target).getTime();
  const pct = Math.min(1, Math.max(0, (Date.now() - t0) / (t1 - t0)));
  const days = cd[0]?.v ?? 0;
  return (
    <div className="o-ac20 o-sec o-wrap">
      <Head />
      <div className="o-ac20-track" data-rv style={st({ "--q": pct })}>
        <div className="o-ac20-ends">
          <span>
            <b>2013</b>
            <Lbl>Awal cerita</Lbl>
          </span>
          <span>
            <b>21.05.2027</b>
            <Lbl>Hari bahagia</Lbl>
          </span>
        </div>
        <div className="o-ac20-bar">
          <i />
          <span className="o-ac20-now">Hari ini</span>
        </div>
        <p className="o-ac20-left">
          <b>{days}</b> hari lagi · {(pct * 100).toFixed(1).replace(".", ",")}% perjalanan sudah
          ditempuh
        </p>
      </div>
      <div className="o-ac20-cards">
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

export const ACARA3: Opsi[] = [
  { nama: "Kartu cetak timbul", ref: "Undangan letterpress, Siteinspire Tara Guerard", C: P16 },
  { nama: "Penggaris jam", ref: "21st.dev Time Window, Schedule Calendar", C: P17 },
  { nama: "Jam raksasa", ref: "Awwwards Semibold (Once in a Lifetime), editorial type", C: P18 },
  { nama: "Kartu di atas foto", ref: "Awwwards NganoYoshihiro, Refero Dries Bos", C: P19 },
  { nama: "Garis perjalanan 2013–2027", ref: "21st.dev Progress, Expiring Badge", C: P20 },
];
