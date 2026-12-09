import { RSVP_LABEL, RSVP_STATUSES, type RsvpStatus } from "@wedding/shared";
import { type CSSProperties, useRef, useState } from "react";
import { I, Lbl, type Opsi, Script } from "./kit.js";
import { Done, Head, Ticket, useRsvp } from "./rsvp.js";
import "./rsvp2.css";

/** RSVP, opsi 11–15 (riset lanjutan). Belum terhubung ke server. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
const LONG: Record<RsvpStatus, string> = {
  hadir: "dengan senang hati akan hadir",
  tidak_hadir: "mohon maaf, berhalangan hadir",
  ragu: "belum dapat memastikan",
};

function P11() {
  const r = useRsvp();
  return (
    <div className="o-rv11 o-sec o-wrap">
      <Head />
      <div className={`o-rv11-card ${r.sent ? "sent" : ""}`}>
        <div className="o-rv11-top">
          <Lbl>Kartu balasan</Lbl>
          <span className="o-rv11-stamp" aria-hidden="true">
            H&amp;R
          </span>
        </div>
        <p className="o-rv11-name">{I.guest.name}</p>
        <div className="o-rv11-opts">
          {RSVP_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className="o-rv11-opt"
              aria-pressed={r.v === s}
              onClick={() => r.pick(s)}
            >
              <span className="o-rv11-box">
                <svg viewBox="0 0 30 30" aria-hidden="true">
                  <path d="M5 16 L12 23 L26 6" />
                </svg>
              </span>
              {LONG[s]}
            </button>
          ))}
        </div>
        <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
          {r.sent ? "Terkirim" : "Kirim balasan"}
        </button>
        {r.sent && r.v && <Done v={r.v} />}
      </div>
      {r.sent && r.v === "hadir" && (
        <div className="o-rv11-t">
          <Ticket />
        </div>
      )}
    </div>
  );
}

function P12() {
  const r = useRsvp();
  return (
    <div className="o-rv12 o-sec o-wrap">
      <Head />
      <div className="o-rv12-paper">
        <Lbl>Formulir kehadiran</Lbl>
        <p className="o-rv12-name">{I.guest.name}</p>
        <div className="o-rv12-chips">
          {RSVP_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className="o-chip"
              aria-pressed={r.v === s}
              onClick={() => r.pick(s)}
            >
              {RSVP_LABEL[s]}
            </button>
          ))}
        </div>
        <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
          Stempel jawaban
        </button>
        {r.sent && r.v && (
          <div className="o-rv12-stamp" role="status">
            <span>{RSVP_LABEL[r.v]}</span>
            <small>21.05.2027</small>
          </div>
        )}
      </div>
      {r.sent && r.v === "hadir" && (
        <div className="o-rv11-t">
          <Ticket />
        </div>
      )}
    </div>
  );
}

function P13() {
  const r = useRsvp();
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  const decide = (s: RsvpStatus) => {
    r.pick(s);
    r.send();
    setDx(0);
  };
  return (
    <div className="o-rv13 o-sec o-wrap">
      <Head />
      {!r.sent ? (
        <>
          <div className="o-rv13-deck">
            <span className="o-rv13-hint l" style={st({ "--o": Math.max(0, -dx / 120) })}>
              Berhalangan
            </span>
            <span className="o-rv13-hint r" style={st({ "--o": Math.max(0, dx / 120) })}>
              Hadir
            </span>
            <div
              className={`o-rv13-card ${start.current == null ? "free" : ""}`}
              style={st({ "--x": `${dx}px`, "--r": `${dx / 18}deg` })}
              onPointerDown={(e) => {
                start.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (start.current != null) setDx(e.clientX - start.current);
              }}
              onPointerUp={() => {
                start.current = null;
                if (dx > 120) decide("hadir");
                else if (dx < -120) decide("tidak_hadir");
                else setDx(0);
              }}
            >
              <Lbl>Untuk</Lbl>
              <b>{I.guest.name}</b>
              <Script className="o-rv13-s">Hadir?</Script>
              <Lbl>Geser kanan untuk hadir, kiri bila berhalangan</Lbl>
            </div>
          </div>
          <div className="o-rv13-btns">
            <button type="button" className="o-chip" onClick={() => decide("tidak_hadir")}>
              ← Berhalangan
            </button>
            <button type="button" className="o-chip" onClick={() => decide("ragu")}>
              Belum pasti
            </button>
            <button type="button" className="o-chip" onClick={() => decide("hadir")}>
              Hadir →
            </button>
          </div>
        </>
      ) : (
        r.v && (
          <div className="o-rv13-done">
            <Done v={r.v} />
            {r.v === "hadir" && <Ticket />}
            <button type="button" className="o-btn ghost" onClick={r.clear}>
              Ubah jawaban
            </button>
          </div>
        )
      )}
    </div>
  );
}

function P14() {
  const r = useRsvp();
  return (
    <div className="o-rv14 o-sec o-wrap">
      <div className="o-rv14-book">
        <div className="o-rv14-l">
          <Head center={false} />
          <div className="o-rv14-chips">
            {RSVP_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className="o-chip"
                aria-pressed={r.v === s}
                onClick={() => r.pick(s)}
              >
                {RSVP_LABEL[s]}
              </button>
            ))}
          </div>
          <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
            Tanda tangani
          </button>
          {r.sent && r.v && <Done v={r.v} />}
        </div>
        <div className="o-rv14-r">
          <Lbl>Buku kehadiran</Lbl>
          {["Keluarga Wibowo", "Budi", "Sinta"].map((n, i) => (
            <div key={n} className="o-rv14-line">
              <span className="o-rv14-no">{String(i + 1).padStart(2, "0")}</span>
              <span className="o-rv14-sig old">{n}</span>
            </div>
          ))}
          <div className="o-rv14-line me">
            <span className="o-rv14-no">04</span>
            {r.sent ? (
              <svg
                className="o-rv14-draw"
                viewBox="0 0 600 90"
                role="img"
                aria-label={I.guest.name}
              >
                <text x="4" y="70">
                  {I.guest.name}
                </text>
              </svg>
            ) : (
              <span className="o-rv14-empty">Tanda tangan Anda</span>
            )}
            {r.sent && r.v && <Lbl className="o-rv14-st">{RSVP_LABEL[r.v]}</Lbl>}
          </div>
        </div>
      </div>
    </div>
  );
}

function P15() {
  const r = useRsvp();
  return (
    <div className="o-rv15 o-sec o-wrap">
      <Lbl>Konfirmasi kehadiran · {I.guest.name}</Lbl>
      <div className={`o-rv15-words ${r.v ? "has" : ""}`}>
        {RSVP_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className={`o-rv15-w ${r.v === s ? "on" : ""}`}
            aria-pressed={r.v === s}
            onClick={() => r.pick(s)}
          >
            {RSVP_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="o-rv15-foot">
        <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
          {r.sent ? "Terkirim" : "Kirim"}
        </button>
        {r.sent && r.v && <Done v={r.v} />}
      </div>
      {r.sent && r.v === "hadir" && (
        <div className="o-rv15-t">
          <Ticket dark />
        </div>
      )}
    </div>
  );
}

export const RSVP2: Opsi[] = [
  { nama: "Kartu balasan dicentang", ref: "Kartu RSVP cetak klasik, Refero Daniela & Moe", C: P11 },
  { nama: "Cap stempel jawaban", ref: "21st.dev Stamp Seal", C: P12 },
  { nama: "Geser kartu", ref: "21st.dev Tinder-like Swipe, Draggable Card", C: P13 },
  { nama: "Tanda tangan di buku kehadiran", ref: "21st.dev Signature, SVG Text Draw", C: P14 },
  { nama: "Tiga kata besar", ref: "21st.dev Editorial service list, Text Highlight", C: P15 },
];
