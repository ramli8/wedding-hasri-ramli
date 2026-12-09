import { type CSSProperties, useState } from "react";
import { BankRows, ClaimBtn, Head, useWish, WishRows } from "./kado.js";
import { Lbl, type Opsi, Script } from "./kit.js";
import "./kado3.css";

/** Tanda kasih, opsi 16–20. Uang dan barang selalu terpisah; isi tersembunyi sampai diklik. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
type K = "bank" | "wish";
const LABEL: Record<K, string> = { bank: "Amplop digital", wish: "Daftar kado" };

function P16() {
  const [k, setK] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd16 o-sec o-wrap">
      <Head />
      <div className="o-kd-c o-kd16-btns">
        {(["bank", "wish"] as K[]).map((x) => (
          <button
            key={x}
            type="button"
            className={`o-btn ${k === x ? "" : "ghost"}`}
            onClick={() => setK(k === x ? null : x)}
          >
            {k === x ? "Tutup" : `Lihat ${LABEL[x].toLowerCase()}`}
          </button>
        ))}
      </div>
      {k === "bank" && (
        <div className="o-kd3-out">
          <BankRows />
        </div>
      )}
      {k === "wish" && (
        <div className="o-kd16-grid">
          {w.items.map((x, i) => (
            <article
              key={x.id}
              className={`o-kd16-card ${x.closed ? "closed" : ""}`}
              style={st({ "--d": i })}
            >
              <span className="o-kd16-ini" aria-hidden="true">
                {x.name[0]}
              </span>
              <b>{x.name}</b>
              <span className="o-kd16-note">{x.note}</span>
              <span className="o-kd16-bar" style={st({ "--q": x.taken / x.quantity })}>
                <i />
              </span>
              <span className="o-kd16-q">
                {x.taken} dari {x.quantity} sudah ada
              </span>
              <ClaimBtn w={x} toggle={w.toggle} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function P17() {
  const [torn, setTorn] = useState(false);
  const [k, setK] = useState<K>("bank");
  const w = useWish();
  return (
    <div className="o-kd17 o-sec o-wrap">
      <Head />
      <div className={`o-kd17-env ${torn ? "on" : ""}`}>
        <div className="o-kd17-strip" aria-hidden="true">
          <span>Tarik di sini</span>
        </div>
        {!torn ? (
          <div className="o-kd17-front">
            <Script className="o-kd17-s">Untuk Hasri &amp; Ramli</Script>
            <button type="button" className="o-btn" onClick={() => setTorn(true)}>
              Sobek amplop
            </button>
          </div>
        ) : (
          <div className="o-kd17-in">
            <div className="o-kd17-tabs">
              {(["bank", "wish"] as K[]).map((x) => (
                <button
                  key={x}
                  type="button"
                  className="o-chip"
                  aria-pressed={k === x}
                  onClick={() => setK(x)}
                >
                  {LABEL[x]}
                </button>
              ))}
            </div>
            {k === "bank" ? <BankRows /> : <WishRows w={w} />}
          </div>
        )}
      </div>
    </div>
  );
}

function P18() {
  const [k, setK] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd18 o-sec o-wrap">
      <Head />
      <div className="o-kd18-cab">
        {(["bank", "wish"] as K[]).map((x) => (
          <button
            key={x}
            type="button"
            className={`o-kd18-door ${x === "bank" ? "l" : "r"} ${k === x ? "on" : ""}`}
            aria-expanded={k === x}
            onClick={() => setK(k === x ? null : x)}
          >
            <span className="o-kd18-face">
              <Lbl>{x === "bank" ? "Uang" : "Barang"}</Lbl>
              <span className="o-kd18-t">{LABEL[x]}</span>
              <i className="o-kd18-knob" />
            </span>
          </button>
        ))}
      </div>
      {k && (
        <div className="o-kd3-out" key={k}>
          {k === "bank" ? <BankRows /> : <WishRows w={w} />}
        </div>
      )}
    </div>
  );
}

function P19() {
  const [open, setOpen] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd19 o-sec o-wrap">
      <Head />
      <div className="o-kd19-row">
        {(["bank", "wish"] as K[]).map((x) => (
          <div key={x} className={`o-kd19-scroll ${open === x ? "on" : ""}`}>
            <button
              type="button"
              className="o-kd19-rod"
              aria-expanded={open === x}
              onClick={() => setOpen(open === x ? null : x)}
            >
              <span>{LABEL[x]}</span>
              <Lbl>{open === x ? "Gulung" : "Buka gulungan"}</Lbl>
            </button>
            {open === x && (
              <div className="o-kd19-paper">{x === "bank" ? <BankRows /> : <WishRows w={w} />}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function P20() {
  const [k, setK] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd20 o-sec o-wrap">
      <Head />
      <ol className="o-kd20-steps">
        <li className={k ? "done" : "on"}>
          <span>1</span> Pilih bentuk
        </li>
        <li className={k ? "on" : ""}>
          <span>2</span> Lihat rincian
        </li>
      </ol>
      {!k ? (
        <div className="o-kd20-pick">
          {(["bank", "wish"] as K[]).map((x) => (
            <button key={x} type="button" className="o-kd20-opt" onClick={() => setK(x)}>
              <Lbl>{x === "bank" ? "Uang" : "Barang"}</Lbl>
              <b>{LABEL[x]}</b>
            </button>
          ))}
        </div>
      ) : (
        <div className="o-kd3-out">
          {k === "bank" ? <BankRows /> : <WishRows w={w} />}
          <button type="button" className="o-btn ghost o-kd20-back" onClick={() => setK(null)}>
            ← Kembali
          </button>
        </div>
      )}
    </div>
  );
}

export const KADO3: Opsi[] = [
  { nama: "Katalog kado", ref: "21st.dev Product Cards, Progress", C: P16 },
  { nama: "Amplop disobek", ref: "21st.dev Envelope, pita sobek amplop pos", C: P17 },
  { nama: "Dua pintu lemari", ref: "21st.dev Elevator Doors Gallery, 3D Folder", C: P18 },
  { nama: "Gulungan kertas", ref: "21st.dev Scroll Reveal, Paper Curl", C: P19 },
  { nama: "Dua langkah", ref: "21st.dev Stepper, Onboarding", C: P20 },
];
