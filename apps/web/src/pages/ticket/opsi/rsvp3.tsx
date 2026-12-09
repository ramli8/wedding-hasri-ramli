import { RSVP_LABEL, RSVP_STATUSES, type RsvpStatus } from "@wedding/shared";
import { type CSSProperties, useState } from "react";
import { I, Lbl, type Opsi, Script } from "./kit.js";
import { Done, Head, NOTE, Ticket, useRsvp } from "./rsvp.js";
import "./rsvp3.css";

/** RSVP, opsi 16–20 (riset lanjutan kedua). Belum terhubung ke server. */

const st = (o: Record<string, number | string>) => o as CSSProperties;

function P16() {
  const r = useRsvp();
  const [hold, setHold] = useState(false);
  return (
    <div className="o-rv16 o-sec o-wrap">
      <Head />
      {!r.sent ? (
        <div className="o-rv16-in">
          <button
            type="button"
            className={`o-rv16-hold ${hold ? "on" : ""}`}
            onPointerDown={() => setHold(true)}
            onPointerUp={() => setHold(false)}
            onPointerLeave={() => setHold(false)}
            onAnimationEnd={() => {
              setHold(false);
              r.pick("hadir");
              r.send();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                r.pick("hadir");
                r.send();
              }
            }}
          >
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="54" className="bg" />
              <circle cx="60" cy="60" r="54" className="fg" pathLength={1} />
            </svg>
            <span>
              <b>Hadir</b>
              <small>Tekan dan tahan</small>
            </span>
          </button>
          <div className="o-rv16-alt">
            {RSVP_STATUSES.filter((s) => s !== "hadir").map((s) => (
              <button
                key={s}
                type="button"
                className="o-chip"
                onClick={() => {
                  r.pick(s);
                  r.send();
                }}
              >
                {RSVP_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      ) : (
        r.v && (
          <div className="o-rv16-done">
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

function P17() {
  const r = useRsvp();
  return (
    <div className="o-rv17 o-sec o-wrap">
      <Head />
      <div className="o-rv17-chips">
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
      <div className="o-rv17-machine">
        <div className="o-rv17-top">
          <Lbl>Loket undangan</Lbl>
          <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
            Cetak tiket
          </button>
        </div>
        <div className="o-rv17-slot" />
        <div className="o-rv17-out">
          {r.sent && r.v && (
            <div className="o-rv17-paper">{r.v === "hadir" ? <Ticket /> : <Done v={r.v} />}</div>
          )}
        </div>
      </div>
    </div>
  );
}

const ROT: Record<RsvpStatus, number> = { hadir: -8, tidak_hadir: 6, ragu: -3 };
function P18() {
  const r = useRsvp();
  return (
    <div className="o-rv18 o-sec o-wrap">
      <Head />
      <div className="o-rv18-grid">
        <div className="o-rv18-sheet">
          <Lbl>Pilih stiker</Lbl>
          {RSVP_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className={`o-rv18-stk ${s}`}
              aria-pressed={r.v === s}
              onClick={() => r.pick(s)}
              style={st({ "--r": `${ROT[s]}deg` })}
            >
              {RSVP_LABEL[s]}
            </button>
          ))}
        </div>
        <div className="o-rv18-card">
          <Lbl>Untuk</Lbl>
          <b>{I.guest.name}</b>
          <div className="o-rv18-spot">
            {r.v ? (
              <span
                key={r.v}
                className={`o-rv18-slap ${r.v}`}
                style={st({ "--r": `${ROT[r.v]}deg` })}
              >
                {RSVP_LABEL[r.v]}
              </span>
            ) : (
              <span className="o-rv18-empty">Tempel di sini</span>
            )}
          </div>
          <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
            {r.sent ? "Terkirim" : "Kirim"}
          </button>
          {r.sent && r.v && <Done v={r.v} />}
        </div>
      </div>
    </div>
  );
}

function P19() {
  const r = useRsvp();
  return (
    <div className="o-rv19 o-sec o-wrap">
      <Head center={false} />
      <div className="o-rv19-chat">
        <div className="o-rv19-b them">
          <Script className="o-rv19-av">H&amp;R</Script>
          <p>Halo {I.guest.name}, kami akan menikah pada 21 Mei 2027. Apakah Anda bisa hadir?</p>
        </div>
        {r.sent && r.v && (
          <>
            <div className="o-rv19-b me">
              <p>{RSVP_LABEL[r.v]}</p>
            </div>
            <div className="o-rv19-b them late">
              <Script className="o-rv19-av">H&amp;R</Script>
              <p>{NOTE[r.v]}</p>
            </div>
            {r.v === "hadir" && (
              <div className="o-rv19-b them later tix">
                <Ticket />
              </div>
            )}
          </>
        )}
        <div className="o-rv19-reply">
          {RSVP_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className="o-chip"
              aria-pressed={r.v === s && r.sent}
              onClick={() => {
                r.pick(s);
                r.send();
              }}
            >
              {RSVP_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function P20() {
  const r = useRsvp();
  const idx = r.v ? RSVP_STATUSES.indexOf(r.v) : -1;
  return (
    <div className="o-rv20 o-sec o-wrap">
      <Head />
      <p className="o-rv20-name">{I.guest.name}</p>
      <div
        className="o-rv20-seg"
        style={st({ "--i": Math.max(0, idx), "--n": RSVP_STATUSES.length })}
      >
        <span className={`o-rv20-thumb ${idx < 0 ? "off" : ""}`} aria-hidden="true" />
        {RSVP_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={r.v === s} onClick={() => r.pick(s)}>
            {RSVP_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="o-rv20-foot">
        <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
          {r.sent ? "Terkirim" : "Kirim jawaban"}
        </button>
        {r.sent && r.v && <Done v={r.v} />}
        {r.sent && r.v === "hadir" && <Ticket />}
      </div>
    </div>
  );
}

export const RSVP3: Opsi[] = [
  { nama: "Tekan dan tahan", ref: "21st.dev Hold to Confirm, Countdown Button", C: P16 },
  { nama: "Mesin cetak tiket", ref: "21st.dev Ticket Confirmation Card, Receipt", C: P17 },
  { nama: "Stiker ditempel", ref: "21st.dev Sticker Slap Footer", C: P18 },
  { nama: "Obrolan undangan", ref: "21st.dev AI Chat, FAQ Chat Accordion", C: P19 },
  { nama: "Kontrol bergeser", ref: "21st.dev Morphing Pill Indicator, Segmented Control", C: P20 },
];
