import { RSVP_LABEL, RSVP_STATUSES, type RsvpStatus } from "@wedding/shared";
import { type CSSProperties, useRef, useState } from "react";
import { Foto, I, Lbl, type Opsi, Qr, Script, useCode } from "./kit.js";
import "./rsvp.css";

/** RSVP dan e-tiket QR. Belum terhubung ke server: tombol kirim hanya mengubah tampilan. */

const st = (o: Record<string, number | string>) => o as CSSProperties;
export const NOTE: Record<RsvpStatus, string> = {
  hadir: "Sampai jumpa di hari bahagia kami.",
  tidak_hadir: "Terima kasih atas doanya.",
  ragu: "Kabari kami bila sudah pasti, ya.",
};

export function useRsvp() {
  const [v, setV] = useState<RsvpStatus | null>(null);
  const [sent, setSent] = useState(false);
  return {
    v,
    sent,
    pick: (s: RsvpStatus) => {
      setV(s);
      setSent(false);
    },
    send: () => setSent(true),
    reset: () => setSent(false),
    clear: () => {
      setV(null);
      setSent(false);
    },
  };
}

export function Head({ center = true }: { center?: boolean }) {
  return (
    <header className={`o-rv-head ${center ? "c" : ""}`}>
      <Lbl>Konfirmasi kehadiran</Lbl>
      <h2 className="o-h2">
        Anda <em>datang?</em>
      </h2>
    </header>
  );
}
export function Ticket({ dark = false }: { dark?: boolean }) {
  const code = useCode();
  return (
    <div className={`o-rv-ticket ${dark ? "dark" : ""}`}>
      <div className="o-rv-tt">
        <Lbl>E-tiket</Lbl>
        <Lbl>{code || "KODE"}</Lbl>
      </div>
      <div className="o-rv-qr">
        <Qr code={code} dark={dark ? "#f3ede3" : "#2b2520"} />
      </div>
      <b className="o-rv-guest">{I.guest.name}</b>
      <Lbl>Tunjukkan di pintu masuk</Lbl>
    </div>
  );
}
export function Done({ v }: { v: RsvpStatus }) {
  return (
    <p className="o-rv-ok" role="status">
      Terkirim: <b>{RSVP_LABEL[v]}</b>. {NOTE[v]}
    </p>
  );
}

function P1() {
  const r = useRsvp();
  return (
    <div className="o-rv1 o-sec o-wrap">
      <Head center={false} />
      <div className="o-rv1-grid">
        <div className="o-rv1-form">
          <div className="o-rv1-opts">
            {RSVP_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`o-rv1-opt ${r.v === s ? "on" : ""}`}
                aria-pressed={r.v === s}
                onClick={() => r.pick(s)}
              >
                <span>{RSVP_LABEL[s]}</span>
                <i aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
            {r.sent ? "Terkirim" : "Kirim jawaban"}
          </button>
          {r.sent && r.v && <Done v={r.v} />}
        </div>
        <Ticket />
      </div>
    </div>
  );
}

function P2() {
  const r = useRsvp();
  const code = useCode();
  return (
    <div className="o-rv2 o-sec o-wrap">
      <Head />
      <div className="o-rv2-tix" data-rv>
        <div className="o-rv2-main">
          <Lbl>Undangan untuk</Lbl>
          <b className="o-rv2-name">{I.guest.name}</b>
          <div className="o-rv2-meta">
            <div>
              <Lbl>Tanggal</Lbl>
              <span>21.05.2027</span>
            </div>
            <div>
              <Lbl>Akad</Lbl>
              <span>08.00</span>
            </div>
            <div>
              <Lbl>Resepsi</Lbl>
              <span>11.00</span>
            </div>
          </div>
          <div className="o-rv2-chips">
            {RSVP_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className="o-chip"
                aria-pressed={r.v === s}
                onClick={() => {
                  r.pick(s);
                  r.send();
                }}
              >
                {RSVP_LABEL[s]}
              </button>
            ))}
          </div>
          {r.sent && r.v && <Done v={r.v} />}
        </div>
        <div className="o-rv2-stub">
          <div className="o-rv-qr">
            <Qr code={code} />
          </div>
          <Lbl>{code || "KODE"}</Lbl>
        </div>
      </div>
    </div>
  );
}

function P3() {
  const r = useRsvp();
  const step = !r.v ? 0 : !r.sent ? 1 : 2;
  return (
    <div className="o-rv3 o-sec o-wrap">
      <div className="o-rv3-bar">
        {[0, 1, 2].map((k) => (
          <span key={k} className={k <= step ? "on" : ""} />
        ))}
      </div>
      <div className="o-rv3-step" key={step}>
        {step === 0 && (
          <>
            <Lbl>Pertanyaan 1 dari 2</Lbl>
            <h3 className="o-rv3-q">
              {I.guest.name}, apakah Anda akan <em>hadir</em>?
            </h3>
            <div className="o-rv3-opts">
              {RSVP_STATUSES.map((s, i) => (
                <button key={s} type="button" className="o-rv3-opt" onClick={() => r.pick(s)}>
                  <kbd>{String.fromCharCode(65 + i)}</kbd>
                  {RSVP_LABEL[s]}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 1 && r.v && (
          <>
            <Lbl>Pertanyaan 2 dari 2</Lbl>
            <h3 className="o-rv3-q">
              Jawaban Anda: <em>{RSVP_LABEL[r.v].toLowerCase()}</em>. Kirim sekarang?
            </h3>
            <div className="o-rv3-row">
              <button type="button" className="o-btn" onClick={r.send}>
                Kirim
              </button>
              <button type="button" className="o-btn ghost" onClick={r.clear}>
                Ubah
              </button>
            </div>
          </>
        )}
        {step === 2 && r.v && (
          <div className="o-rv3-done">
            <Script className="o-rv3-s">Terima kasih</Script>
            <Done v={r.v} />
            <Ticket />
          </div>
        )}
      </div>
    </div>
  );
}

function P4() {
  const r = useRsvp();
  const idx = r.v ? RSVP_STATUSES.indexOf(r.v) : -1;
  return (
    <div className="o-rv4 o-sec o-wrap">
      <Head />
      <div className="o-rv4-seg" style={st({ "--i": Math.max(0, idx), "--on": idx < 0 ? 0 : 1 })}>
        <span className="o-rv4-thumb" />
        {RSVP_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={r.v === s} onClick={() => r.pick(s)}>
            {RSVP_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="o-rv4-send">
        <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
          {r.sent ? "Terkirim" : "Kirim jawaban"}
        </button>
        {r.sent && r.v && <Done v={r.v} />}
      </div>
      <div className="o-rv4-t">
        <Ticket />
      </div>
    </div>
  );
}

function P5() {
  const r = useRsvp();
  return (
    <div className="o-rv5 o-sec o-wrap">
      <Head />
      <div className={`o-rv5-card ${r.sent ? "flip" : ""}`}>
        <div className="o-rv5-face">
          <Lbl>Untuk {I.guest.name}</Lbl>
          <div className="o-rv5-opts">
            {RSVP_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`o-rv5-opt ${r.v === s ? "on" : ""}`}
                aria-pressed={r.v === s}
                onClick={() => r.pick(s)}
              >
                {RSVP_LABEL[s]}
              </button>
            ))}
          </div>
          <button type="button" className="o-btn" disabled={!r.v} onClick={r.send}>
            Kirim dan lihat tiket
          </button>
        </div>
        <div className="o-rv5-face back">
          <Ticket />
          <button type="button" className="o-rv5-undo" onClick={r.reset}>
            Ubah jawaban
          </button>
        </div>
      </div>
    </div>
  );
}

function P6() {
  const r = useRsvp();
  return (
    <div className="o-rv6 o-sec o-wrap">
      <Head />
      <div className={`o-rv6-env ${r.sent ? "sealed" : ""}`}>
        <div className="o-rv6-back" />
        <div className="o-rv6-card">
          <Lbl>Jawaban dari</Lbl>
          <b>{I.guest.name}</b>
          <div className="o-rv6-opts">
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
        </div>
        <div className="o-rv6-front" />
        <div className="o-rv6-flap" />
        <span className="o-rv6-seal">H&amp;R</span>
      </div>
      <div className="o-rv6-ctl">
        {r.sent && r.v ? (
          <>
            <Done v={r.v} />
            <button type="button" className="o-btn ghost" onClick={r.reset}>
              Buka lagi
            </button>
          </>
        ) : (
          <button type="button" className="o-btn" disabled={!r.v} onClick={r.send}>
            Masukkan ke amplop
          </button>
        )}
      </div>
      {r.sent && (
        <div className="o-rv6-t">
          <Ticket />
        </div>
      )}
    </div>
  );
}

function P7() {
  const r = useRsvp();
  const [x, setX] = useState(0);
  const [other, setOther] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ s: number; max: number } | null>(null);
  const done = r.sent && r.v === "hadir";
  return (
    <div className="o-rv7 o-sec o-wrap">
      <Head />
      <div
        className={`o-rv7-track ${done ? "done" : ""}`}
        ref={track}
        style={st({ "--x": `${done ? 0 : x}px` })}
      >
        <span className="o-rv7-label">{done ? "Anda akan hadir" : "Geser untuk hadir"}</span>
        <button
          type="button"
          className="o-rv7-knob"
          aria-label="Saya akan hadir"
          onClick={() => {
            r.pick("hadir");
            r.send();
          }}
          onPointerDown={(e) => {
            const t = track.current;
            if (!t || done) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { s: e.clientX - x, max: t.clientWidth - 64 };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setX(Math.max(0, Math.min(d.max, e.clientX - d.s)));
          }}
          onPointerUp={() => {
            const d = drag.current;
            drag.current = null;
            if (d && x > d.max * 0.85) {
              r.pick("hadir");
              r.send();
            }
            setX(0);
          }}
        >
          →
        </button>
      </div>
      {!done && (
        <div className="o-rv7-alt">
          {!other ? (
            <button type="button" className="o-rv7-link" onClick={() => setOther(true)}>
              Tidak bisa datang?
            </button>
          ) : (
            RSVP_STATUSES.filter((s) => s !== "hadir").map((s) => (
              <button
                key={s}
                type="button"
                className="o-rv7-link"
                aria-pressed={r.sent && r.v === s}
                onClick={() => {
                  r.pick(s);
                  r.send();
                }}
              >
                {RSVP_LABEL[s]}
              </button>
            ))
          )}
        </div>
      )}
      {r.sent && r.v && <Done v={r.v} />}
      {done && (
        <div className="o-rv7-t">
          <Ticket />
        </div>
      )}
    </div>
  );
}

function P8() {
  const r = useRsvp();
  const code = useCode();
  return (
    <div className="o-rv8 o-sec o-wrap">
      <div className="o-rv8-grid">
        <div className="o-rv8-arch">
          <Foto id={4} className="o-cover o-rv8-bgimg" />
          <div className="o-rv8-qrbox">
            <Qr code={code} />
            <Lbl>{code || "KODE"}</Lbl>
          </div>
        </div>
        <div>
          <Head center={false} />
          <ul className="o-rv8-list">
            {RSVP_STATUSES.map((s, i) => (
              <li key={s}>
                <button
                  type="button"
                  className={r.v === s ? "on" : ""}
                  aria-pressed={r.v === s}
                  onClick={() => {
                    r.pick(s);
                    r.send();
                  }}
                >
                  <span className="o-rv8-n">0{i + 1}</span>
                  <span className="o-rv8-t">{RSVP_LABEL[s]}</span>
                  <span className="o-rv8-a" aria-hidden="true">
                    ↗
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {r.sent && r.v && <Done v={r.v} />}
        </div>
      </div>
    </div>
  );
}

function P9() {
  const r = useRsvp();
  const code = useCode();
  return (
    <div className="o-rv9 o-sec o-wrap">
      <Head />
      <div className="o-rv9-pass" data-rv>
        <div className="o-rv9-top">
          <span>Undangan pernikahan</span>
          <Script className="o-rv9-s">H &amp; R</Script>
        </div>
        <div className="o-rv9-route">
          <div>
            <Lbl>Dari</Lbl>
            <b>Rumah</b>
          </div>
          <span className="o-rv9-line" aria-hidden="true" />
          <div className="r">
            <Lbl>Menuju</Lbl>
            <b>Bahagia</b>
          </div>
        </div>
        <div className="o-rv9-grid">
          <div>
            <Lbl>Tamu</Lbl>
            <span>{I.guest.name}</span>
          </div>
          <div>
            <Lbl>Tanggal</Lbl>
            <span>21 Mei 2027</span>
          </div>
          <div>
            <Lbl>Pintu</Lbl>
            <span>Graha Bunga</span>
          </div>
          <div>
            <Lbl>Jam</Lbl>
            <span>11.00</span>
          </div>
        </div>
        <div className="o-rv9-tear" />
        <div className="o-rv9-bottom">
          <div className="o-rv9-qr">
            <Qr code={code} />
          </div>
          <div className="o-rv9-ans">
            <Lbl>Status</Lbl>
            <div className="o-rv9-chips">
              {RSVP_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="o-chip"
                  aria-pressed={r.v === s}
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
      </div>
      {r.sent && r.v && <Done v={r.v} />}
    </div>
  );
}

function P10() {
  const r = useRsvp();
  return (
    <div className="o-rv10 o-sec o-wrap">
      <Lbl>Konfirmasi kehadiran</Lbl>
      <p className="o-rv10-s">
        Saya, <b>{I.guest.name}</b>,{" "}
        <span className="o-rv10-sel">
          <select
            value={r.v ?? ""}
            onChange={(e) => r.pick(e.target.value as RsvpStatus)}
            aria-label="Jawaban"
          >
            <option value="" disabled>
              pilih jawaban
            </option>
            <option value="hadir">akan hadir</option>
            <option value="tidak_hadir">berhalangan hadir</option>
            <option value="ragu">belum pasti hadir</option>
          </select>
        </span>{" "}
        di hari bahagia Hasri &amp; Ramli.
      </p>
      <div className="o-rv10-row">
        <button type="button" className="o-btn" disabled={!r.v || r.sent} onClick={r.send}>
          {r.sent ? "Terkirim" : "Kirim"}
        </button>
        {r.sent && r.v && <Done v={r.v} />}
      </div>
      <div className="o-rv10-t">
        <Ticket dark />
      </div>
    </div>
  );
}

export const RSVP: Opsi[] = [
  { nama: "Tiga pilihan + tiket", ref: "21st.dev Radio Group cards, Refero Oura", C: P1 },
  {
    nama: "Tiket kertas bersobekan",
    ref: "21st.dev Local Search Ticket, Animated SaaS Footer Ticket",
    C: P2,
  },
  {
    nama: "Satu pertanyaan per layar",
    ref: "21st.dev Onboarding Wizard Form (gaya Typeform)",
    C: P3,
  },
  { nama: "Saklar geser", ref: "21st.dev Expandable Tabs, Segmented control", C: P4 },
  { nama: "Kartu dibalik jadi tiket", ref: "21st.dev 3D Flip Card, Flip Reveal", C: P5 },
  { nama: "Masuk amplop", ref: "21st.dev Envelope Subscribe, Envelope Scroll to Open", C: P6 },
  { nama: "Geser untuk hadir", ref: "21st.dev Slide to confirm, Toggles", C: P7 },
  { nama: "QR di lengkung + daftar besar", ref: "21st.dev Index List, Refero mostlikely", C: P8 },
  { nama: "Boarding pass", ref: "21st.dev Ride Booking Form, Local Search Ticket", C: P9 },
  { nama: "Kalimat isian", ref: "21st.dev Inline input (mad-lib), Refero Allier Ho", C: P10 },
];
