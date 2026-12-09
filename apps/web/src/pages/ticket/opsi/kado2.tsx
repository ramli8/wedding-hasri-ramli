import { type CSSProperties, useState } from "react";
import { BANKS, BankRows, Head, raw, useWish, WishRows } from "./kado.js";
import { CopyBtn, Lbl, type Opsi, Script } from "./kit.js";
import "./kado2.css";

/** Tanda kasih, opsi 11–15. Uang dan barang selalu terpisah; isi tersembunyi sampai diklik. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
type K = "bank" | "wish";
const LABEL: Record<K, string> = { bank: "Amplop digital", wish: "Daftar kado" };

function Body({ k, w }: { k: K; w: ReturnType<typeof useWish> }) {
  return k === "bank" ? <BankRows /> : <WishRows w={w} />;
}

function P11() {
  const [lid, setLid] = useState(false);
  const [k, setK] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd11 o-sec o-wrap">
      <Head />
      <div className={`o-kd11-box ${lid ? "on" : ""}`}>
        <div className="o-kd11-lid" aria-hidden="true">
          <span className="o-kd11-bow" />
        </div>
        <div className="o-kd11-base">
          {lid ? (
            <div className="o-kd11-pick">
              {(["bank", "wish"] as K[]).map((x) => (
                <button
                  key={x}
                  type="button"
                  className="o-chip"
                  aria-pressed={k === x}
                  onClick={() => setK(k === x ? null : x)}
                >
                  {LABEL[x]}
                </button>
              ))}
            </div>
          ) : (
            <button type="button" className="o-btn" onClick={() => setLid(true)}>
              Buka kotak
            </button>
          )}
        </div>
      </div>
      {k && (
        <div className="o-kd11-out" key={k}>
          <Body k={k} w={w} />
        </div>
      )}
    </div>
  );
}

function P12() {
  const [k, setK] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd12 o-sec o-wrap">
      <Head />
      <div className="o-kd12-row">
        {(["bank", "wish"] as K[]).map((x) => (
          <div key={x} className={`o-kd12-f ${k === x ? "on" : ""}`}>
            <div className="o-kd12-back" />
            <div className="o-kd12-sheet" aria-hidden={k !== x}>
              <Lbl>{x === "bank" ? `${BANKS.length} rekening` : "Barang pilihan"}</Lbl>
            </div>
            <button
              type="button"
              className="o-kd12-front"
              aria-expanded={k === x}
              onClick={() => setK(k === x ? null : x)}
            >
              <span>{LABEL[x]}</span>
              <Lbl>{k === x ? "Tutup" : "Buka map"}</Lbl>
            </button>
          </div>
        ))}
      </div>
      {k && (
        <div className="o-kd11-out" key={k}>
          <Body k={k} w={w} />
        </div>
      )}
    </div>
  );
}

function P13() {
  const [open, setOpen] = useState(false);
  const [wish, setWish] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd13 o-sec o-wrap">
      <Head />
      <div className={`o-kd13-book ${open ? "on" : ""}`}>
        <button
          type="button"
          className="o-kd13-cover"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Lbl>Buku tabungan</Lbl>
          <Script className="o-kd13-s">Hasri &amp; Ramli</Script>
          <span className="o-lbl">{open ? "Tutup" : "Buka buku"}</span>
        </button>
        {open && (
          <div className="o-kd13-page">
            <div className="o-kd13-h">
              <span>No.</span>
              <span>Rekening</span>
              <span>Atas nama</span>
              <span />
            </div>
            {BANKS.map((g, i) => (
              <div key={g.number} className="o-kd13-r">
                <span>{String(i + 1).padStart(3, "0")}</span>
                <span>
                  <b>{g.provider}</b> {g.number}
                </span>
                <span>{g.holder}</span>
                <CopyBtn value={raw(g.number)} />
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="o-kd-c o-kd13-w">
        <button type="button" className="o-btn ghost" onClick={() => setWish(!wish)}>
          {wish ? "Tutup daftar kado" : "Lihat daftar kado"}
        </button>
      </div>
      {wish && (
        <div className="o-kd11-out">
          <WishRows w={w} />
        </div>
      )}
    </div>
  );
}

function P14() {
  const [untie, setUntie] = useState(false);
  const [k, setK] = useState<K>("bank");
  const w = useWish();
  return (
    <div className="o-kd14 o-sec o-wrap">
      <Head />
      <div className={`o-kd14-card ${untie ? "on" : ""}`}>
        <span className="o-kd14-rib v" aria-hidden="true" />
        <span className="o-kd14-rib h" aria-hidden="true" />
        {!untie ? (
          <button type="button" className="o-kd14-knot" onClick={() => setUntie(true)}>
            <span aria-hidden="true" />
            Tarik pita
          </button>
        ) : (
          <div className="o-kd14-in">
            <div className="o-kd14-tabs">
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
            <Body k={k} w={w} />
          </div>
        )}
      </div>
    </div>
  );
}

function P15() {
  const [k, setK] = useState<K | null>(null);
  const w = useWish();
  return (
    <div className="o-kd15 o-sec o-wrap">
      <Head />
      <div className="o-kd15-row">
        {(["bank", "wish"] as K[]).map((x, i) => (
          <button
            key={x}
            type="button"
            className={`o-kd15-box ${k === x ? "on" : ""}`}
            aria-expanded={k === x}
            onClick={() => setK(k === x ? null : x)}
            style={st({ "--d": i })}
          >
            <span className="o-kd15-tray">
              <Lbl>{x === "bank" ? "Uang" : "Barang"}</Lbl>
            </span>
            <span className="o-kd15-sleeve">
              <Script className="o-kd15-s">{x === "bank" ? "Amplop" : "Kado"}</Script>
              <Lbl>{k === x ? "Tutup" : "Tarik laci"}</Lbl>
            </span>
          </button>
        ))}
      </div>
      {k && (
        <div className="o-kd11-out" key={k}>
          <Body k={k} w={w} />
        </div>
      )}
    </div>
  );
}

export const KADO2: Opsi[] = [
  { nama: "Kotak kado dibuka", ref: "21st.dev Photo Box, Gift Box Reveal", C: P11 },
  { nama: "Map dibuka", ref: "21st.dev 3D Folder, Interactive Folder Gallery", C: P12 },
  { nama: "Buku tabungan", ref: "Buku tabungan bank, 21st.dev Receipt", C: P13 },
  { nama: "Pita ditarik", ref: "21st.dev String Tie Footer", C: P14 },
  { nama: "Laci kotak korek", ref: "21st.dev Matchbox Carousel", C: P15 },
];
