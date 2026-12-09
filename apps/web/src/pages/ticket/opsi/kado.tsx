import { type CSSProperties, useState } from "react";
import { CopyBtn, I, Lbl, type Opsi, Script } from "./kit.js";
import "./kado.css";

/**
 * Tanda kasih: amplop digital (uang) dan daftar kado (barang), selalu terpisah. Permintaan Hasri:
 * rekening dan daftar kado tersembunyi sampai tamu menekan tombol.
 */

const st = (o: Record<string, number | string>) => o as CSSProperties;
export const BANKS = I.gifts;
export const LEAD = "Doa Anda sudah lebih dari cukup. Bila ingin memberi, silakan buka di bawah.";
export const raw = (n: string) => n.replace(/\s/g, "");

export function useWish() {
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const items = I.wishes.map((w) => {
    const taken = w.claimed + (mine[w.id] ? 1 : 0);
    return { ...w, taken, mine: !!mine[w.id], closed: w.quantity - taken <= 0 && !mine[w.id] };
  });
  return { items, toggle: (id: string) => setMine((m) => ({ ...m, [id]: !m[id] })) };
}
export type Item = ReturnType<typeof useWish>["items"][number];

export function ClaimBtn({
  w,
  toggle,
  className = "o-chip",
}: {
  w: Item;
  toggle: (id: string) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      aria-pressed={w.mine}
      disabled={w.closed}
      onClick={() => toggle(w.id)}
    >
      {w.mine ? "Dipilih" : w.closed ? "Sudah ada" : "Saya beri"}
    </button>
  );
}
export function Head({ center = true }: { center?: boolean }) {
  return (
    <header className={`o-kd-head ${center ? "c" : ""}`}>
      <Lbl>Tanda kasih</Lbl>
      <h2 className="o-h2">
        Hadiah &amp; <em>doa</em>
      </h2>
      <p className="o-p o-kd-lead">{LEAD}</p>
    </header>
  );
}
export function BankRows() {
  return (
    <div className="o-kd-rows">
      {BANKS.map((g) => (
        <div key={g.number} className="o-kd-row">
          <div>
            <Lbl>{g.provider}</Lbl>
            <b>{g.number}</b>
            <span>a.n. {g.holder}</span>
          </div>
          <CopyBtn value={raw(g.number)} />
        </div>
      ))}
    </div>
  );
}
export function WishRows({ w }: { w: ReturnType<typeof useWish> }) {
  return (
    <div className="o-kd-rows">
      {w.items.map((x) => (
        <div key={x.id} className={`o-kd-row ${x.closed ? "closed" : ""}`}>
          <div>
            <b className="o-kd-wn">{x.name}</b>
            <span>
              {x.note} · {x.taken}/{x.quantity}
            </span>
          </div>
          <ClaimBtn w={x} toggle={w.toggle} />
        </div>
      ))}
    </div>
  );
}

function P1() {
  const [open, setOpen] = useState<string | null>(null);
  const w = useWish();
  const rows = [
    { k: "bank", l: "Amplop digital", body: <BankRows /> },
    { k: "wish", l: "Daftar kado", body: <WishRows w={w} /> },
  ];
  return (
    <div className="o-kd1 o-sec o-wrap">
      <Head center={false} />
      {rows.map((r) => (
        <div key={r.k} className={`o-kd1-acc ${open === r.k ? "on" : ""}`}>
          <button
            type="button"
            aria-expanded={open === r.k}
            onClick={() => setOpen((o) => (o === r.k ? null : r.k))}
          >
            <span>{r.l}</span>
            <i aria-hidden="true" />
          </button>
          <div className="o-kd1-body">
            <div>{r.body}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function P2() {
  const [show, setShow] = useState(false);
  const [flip, setFlip] = useState<Record<number, boolean>>({});
  return (
    <div className="o-kd2 o-sec o-wrap">
      <Head />
      {!show ? (
        <div className="o-kd-c">
          <button type="button" className="o-btn" onClick={() => setShow(true)}>
            Lihat amplop digital
          </button>
        </div>
      ) : (
        <div className="o-kd2-cards">
          {BANKS.map((g, i) => (
            <button
              key={g.number}
              type="button"
              className={`o-kd2-card ${flip[i] ? "on" : ""}`}
              style={st({ "--d": i })}
              onClick={() => setFlip((f) => ({ ...f, [i]: !f[i] }))}
            >
              <span className="o-kd2-face">
                <span className="o-kd2-chip" />
                <b className="o-kd2-prov">{g.provider}</b>
                <span className="o-kd2-mask">•••• •••• {g.number.slice(-3)}</span>
                <span className="o-lbl">Ketuk untuk melihat nomor</span>
              </span>
              <span className="o-kd2-face back">
                <span className="o-lbl">{g.provider}</span>
                <b className="o-kd2-num">{g.number}</b>
                <span>a.n. {g.holder}</span>
              </span>
            </button>
          ))}
          <div className="o-kd2-copy">
            {BANKS.map((g, i) =>
              flip[i] ? <CopyBtn key={g.number} value={raw(g.number)} className="o-chip" /> : null,
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function P3() {
  const [open, setOpen] = useState(false);
  const [wish, setWish] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd3 o-sec o-wrap">
      <Head />
      <div className={`o-kd3-env ${open ? "open" : ""}`}>
        <div className="o-kd3-back" />
        <div className="o-kd3-paper">
          <BankRows />
        </div>
        <div className="o-kd3-front">
          <Script className="o-kd3-s">Amplop digital</Script>
        </div>
        <div className="o-kd3-flap" />
        <button
          type="button"
          className="o-kd3-seal"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? "Tutup" : "Buka"}
        </button>
      </div>
      <div className="o-kd-c o-kd3-wish">
        <button
          type="button"
          className="o-btn ghost"
          onClick={() => setWish((v) => !v)}
          aria-expanded={wish}
        >
          {wish ? "Tutup daftar kado" : "Lihat daftar kado"}
        </button>
      </div>
      {wish && (
        <div className="o-kd3-list">
          <WishRows w={w} />
        </div>
      )}
    </div>
  );
}

function P4() {
  const [tab, setTab] = useState<"bank" | "wish" | null>(null);
  const w = useWish();
  return (
    <div className="o-kd4 o-sec o-wrap">
      <Head />
      <div className="o-kd4-tabs" role="tablist">
        {(
          [
            ["bank", "Amplop digital"],
            ["wish", "Daftar kado"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="o-kd4-panel" key={tab ?? "none"}>
        {tab === "bank" && <BankRows />}
        {tab === "wish" && <WishRows w={w} />}
        {!tab && <p className="o-lbl o-kd-c">Pilih salah satu</p>}
      </div>
    </div>
  );
}

function P5() {
  const [show, setShow] = useState(false);
  const [bank, setBank] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd5 o-sec o-wrap">
      <Head />
      <div className="o-kd-c o-kd5-btns">
        <button
          type="button"
          className="o-btn"
          onClick={() => setShow((v) => !v)}
          aria-expanded={show}
        >
          Daftar kado
        </button>
        <button
          type="button"
          className="o-btn ghost"
          onClick={() => setBank((v) => !v)}
          aria-expanded={bank}
        >
          Amplop digital
        </button>
      </div>
      {bank && (
        <div className="o-kd5-bank">
          <BankRows />
        </div>
      )}
      {show && (
        <div className="o-kd5-grid">
          {w.items.map((x, i) => (
            <article
              key={x.id}
              className={`o-kd5-card ${x.closed ? "closed" : ""} ${x.mine ? "mine" : ""}`}
              style={st({ "--d": i })}
            >
              <span className="o-kd5-n">0{i + 1}</span>
              <b>{x.name}</b>
              <span className="o-kd5-note">{x.note}</span>
              <span className="o-kd5-bar">
                <span style={st({ "--f": x.taken / x.quantity })} />
              </span>
              <div className="o-kd5-foot">
                <span className="o-lbl">
                  {x.taken} dari {x.quantity}
                </span>
                <ClaimBtn w={x} toggle={w.toggle} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function P6() {
  const [sheet, setSheet] = useState<"bank" | "wish" | null>(null);
  const w = useWish();
  return (
    <div className="o-kd6 o-sec o-wrap">
      <Head />
      <div className="o-kd6-tiles">
        <button type="button" className="o-kd6-tile" onClick={() => setSheet("bank")}>
          <Lbl>Uang</Lbl>
          <b>Amplop digital</b>
          <span aria-hidden="true">↗</span>
        </button>
        <button type="button" className="o-kd6-tile" onClick={() => setSheet("wish")}>
          <Lbl>Barang</Lbl>
          <b>Daftar kado</b>
          <span aria-hidden="true">↗</span>
        </button>
      </div>
      {sheet && (
        <div className="o-kd6-sheet" role="dialog" aria-modal="true" aria-label="Tanda kasih">
          <button
            type="button"
            className="o-kd6-bg"
            aria-label="Tutup"
            onClick={() => setSheet(null)}
          />
          <div className="o-kd6-panel">
            <span className="o-kd6-grab" />
            <div className="o-kd6-top">
              <b>{sheet === "bank" ? "Amplop digital" : "Daftar kado"}</b>
              <button type="button" className="o-chip" onClick={() => setSheet(null)}>
                Tutup
              </button>
            </div>
            {sheet === "bank" ? <BankRows /> : <WishRows w={w} />}
          </div>
        </div>
      )}
    </div>
  );
}

function P7() {
  const [show, setShow] = useState(false);
  const [bank, setBank] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd7 o-sec">
      <div className="o-wrap">
        <Head />
        <div className="o-kd-c o-kd5-btns">
          <button
            type="button"
            className="o-btn"
            onClick={() => setShow((v) => !v)}
            aria-expanded={show}
          >
            {show ? "Sembunyikan kado" : "Lihat daftar kado"}
          </button>
          <button
            type="button"
            className="o-btn ghost"
            onClick={() => setBank((v) => !v)}
            aria-expanded={bank}
          >
            Amplop digital
          </button>
        </div>
        {bank && (
          <div className="o-kd5-bank">
            <BankRows />
          </div>
        )}
      </div>
      {show && (
        <div className="o-kd7-line">
          <span className="o-kd7-string" />
          <div className="o-kd7-tags">
            {w.items.map((x, i) => (
              <div
                key={x.id}
                className={`o-kd7-tag ${x.closed ? "closed" : ""} ${x.mine ? "mine" : ""}`}
                style={st({ "--r": `${(i % 3) - 1}deg`, "--h": (i % 2) * 26 })}
              >
                <span className="o-kd7-hole" />
                <b>{x.name}</b>
                <span>{x.note}</span>
                <ClaimBtn w={x} toggle={w.toggle} className="o-kd7-btn" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function P8() {
  const [bank, setBank] = useState(false);
  const [wish, setWish] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd8 o-sec o-wrap">
      <Head />
      <div className="o-kd8-receipt">
        <div className="o-kd8-top">
          <Script className="o-kd8-s">Hasri &amp; Ramli</Script>
          <Lbl>Nota tanda kasih · 21.05.2027</Lbl>
        </div>
        <button
          type="button"
          className="o-kd8-sec"
          aria-expanded={bank}
          onClick={() => setBank((v) => !v)}
        >
          <span>Amplop digital</span>
          <span>{bank ? "−" : "+"}</span>
        </button>
        {bank &&
          BANKS.map((g) => (
            <div key={g.number} className="o-kd8-line">
              <span>{g.provider}</span>
              <span className="o-kd8-dots" />
              <span className="o-kd8-val">{g.number}</span>
              <CopyBtn value={raw(g.number)} className="o-kd8-copy" />
            </div>
          ))}
        <button
          type="button"
          className="o-kd8-sec"
          aria-expanded={wish}
          onClick={() => setWish((v) => !v)}
        >
          <span>Daftar kado</span>
          <span>{wish ? "−" : "+"}</span>
        </button>
        {wish &&
          w.items.map((x) => (
            <div key={x.id} className={`o-kd8-line ${x.closed ? "closed" : ""}`}>
              <span>{x.name}</span>
              <span className="o-kd8-dots" />
              <span className="o-kd8-val">
                {x.taken}/{x.quantity}
              </span>
              <ClaimBtn w={x} toggle={w.toggle} className="o-kd8-copy" />
            </div>
          ))}
        <p className="o-kd8-thanks">Terima kasih atas kebaikan Anda</p>
      </div>
    </div>
  );
}

function P9() {
  const [show, setShow] = useState(false);
  const [top, setTop] = useState(0);
  const [wish, setWish] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd9 o-sec o-wrap">
      <Head />
      {!show ? (
        <div className="o-kd-c">
          <button type="button" className="o-btn" onClick={() => setShow(true)}>
            Lihat amplop digital
          </button>
        </div>
      ) : (
        <div className="o-kd9-deck">
          {BANKS.map((g, i) => {
            const k = (i - top + BANKS.length) % BANKS.length;
            return (
              <button
                key={g.number}
                type="button"
                className="o-kd9-card"
                style={st({ "--k": k })}
                onClick={() => setTop((t) => (t + 1) % BANKS.length)}
                aria-label={`${g.provider} ${g.number}`}
              >
                <Lbl>{g.provider}</Lbl>
                <b>{g.number}</b>
                <span>a.n. {g.holder}</span>
              </button>
            );
          })}
          <div className="o-kd9-ctl">
            <span className="o-lbl">Ketuk kartu untuk berganti</span>
            {BANKS[top] && <CopyBtn value={raw(BANKS[top].number)} />}
          </div>
        </div>
      )}
      <div className="o-kd-c o-kd9-w">
        <button
          type="button"
          className="o-btn ghost"
          onClick={() => setWish((v) => !v)}
          aria-expanded={wish}
        >
          {wish ? "Tutup daftar kado" : "Lihat daftar kado"}
        </button>
      </div>
      {wish && <WishRows w={w} />}
    </div>
  );
}

function P10() {
  const [open, setOpen] = useState(false);
  const w = useWish();
  return (
    <div className="o-kd10 o-sec o-wrap">
      <p className="o-kd10-s">
        Kehadiran Anda adalah <em>hadiah terbaik</em>. Bila ingin memberi tanda kasih,
      </p>
      <button type="button" className="o-btn" onClick={() => setOpen(true)}>
        Lihat cara memberi
      </button>
      {open && (
        <div className="o-kd10-over" role="dialog" aria-modal="true" aria-label="Cara memberi">
          <div className="o-kd10-in o-wrap">
            <div className="o-kd10-top">
              <Script className="o-kd10-t">Tanda kasih</Script>
              <button type="button" className="o-chip" onClick={() => setOpen(false)}>
                Tutup
              </button>
            </div>
            <div className="o-kd10-cols">
              <section>
                <Lbl>Uang · Amplop digital</Lbl>
                <BankRows />
              </section>
              <section>
                <Lbl>Barang · Daftar kado</Lbl>
                <WishRows w={w} />
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const KADO: Opsi[] = [
  { nama: "Dua akordeon", ref: "21st.dev Centered Accordion FAQ, Outline Accordion", C: P1 },
  { nama: "Kartu bank dibalik", ref: "21st.dev 3D Flip Card, Payment Method Card", C: P2 },
  { nama: "Amplop dibuka", ref: "21st.dev Envelope Scroll to Open, Envelope Subscribe", C: P3 },
  { nama: "Tab amplop / kado", ref: "21st.dev Tabbed FAQ, Expanded Tabs", C: P4 },
  { nama: "Kartu kado dengan progres", ref: "21st.dev Progress, Pricing cards", C: P5 },
  { nama: "Lembar dari bawah", ref: "21st.dev Bottom Drawers, FAQ Drawer", C: P6 },
  { nama: "Label kado tergantung", ref: "21st.dev Team Lanyard Rail, Hanging Polaroid", C: P7 },
  { nama: "Nota tanda kasih", ref: "21st.dev Order History, Refero Typewolf", C: P8 },
  { nama: "Tumpukan kartu rekening", ref: "21st.dev Fan Deck Card, Card Stack", C: P9 },
  { nama: "Satu kalimat + layar penuh", ref: "21st.dev Animated Modal, Refero Allier Ho", C: P10 },
];
