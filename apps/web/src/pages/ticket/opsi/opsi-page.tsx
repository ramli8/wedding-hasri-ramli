import { useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CodeCtx, type Opsi, useReveal } from "./kit.js";
import "./opsi.css";
import { ACARA } from "./acara.js";
import { ACARA2 } from "./acara2.js";
import { ACARA3 } from "./acara3.js";
import { CERITA } from "./cerita.js";
import { CERITA2 } from "./cerita2.js";
import { CERITA3 } from "./cerita3.js";
import { GALERI } from "./galeri.js";
import { GALERI2 } from "./galeri2.js";
import { GALERI3 } from "./galeri3.js";
import { INFO } from "./info.js";
import { INFO2 } from "./info2.js";
import { INFO3 } from "./info3.js";
import { KADO } from "./kado.js";
import { KADO2 } from "./kado2.js";
import { KADO3 } from "./kado3.js";
import { MEMPELAI } from "./mempelai.js";
import { MEMPELAI2 } from "./mempelai2.js";
import { MEMPELAI3 } from "./mempelai3.js";
import { PEMBUKA } from "./pembuka.js";
import { PEMBUKA2 } from "./pembuka2.js";
import { PEMBUKA3 } from "./pembuka3.js";
import { PENGANTAR } from "./pengantar.js";
import { PENGANTAR2 } from "./pengantar2.js";
import { PENGANTAR3 } from "./pengantar3.js";
import { PENUTUP } from "./penutup.js";
import { PENUTUP2 } from "./penutup2.js";
import { PENUTUP3 } from "./penutup3.js";
import { RSVP } from "./rsvp.js";
import { RSVP2 } from "./rsvp2.js";
import { RSVP3 } from "./rsvp3.js";
import { UCAPAN } from "./ucapan.js";
import { UCAPAN2 } from "./ucapan2.js";
import { UCAPAN3 } from "./ucapan3.js";

/**
 * Katalog opsi desain (/u/KODE/opsi?bagian=acara): dua puluh opsi nyata per bagian halaman tamu,
 * ditumpuk dari atas ke bawah, supaya pemilik bisa menggulir dan memilih. Sampul tidak termasuk
 * (sudah disetujui). Halaman sementara; dihapus setelah semua bagian dipilih.
 */
const BAGIAN: { id: string; nama: string; opsi: Opsi[] }[] = [
  { id: "pembuka", nama: "Pembuka", opsi: [...PEMBUKA, ...PEMBUKA2, ...PEMBUKA3] },
  { id: "pengantar", nama: "Pengantar", opsi: [...PENGANTAR, ...PENGANTAR2, ...PENGANTAR3] },
  { id: "mempelai", nama: "Mempelai", opsi: [...MEMPELAI, ...MEMPELAI2, ...MEMPELAI3] },
  { id: "cerita", nama: "Cerita kami", opsi: [...CERITA, ...CERITA2, ...CERITA3] },
  { id: "galeri", nama: "Galeri", opsi: [...GALERI, ...GALERI2, ...GALERI3] },
  { id: "acara", nama: "Acara", opsi: [...ACARA, ...ACARA2, ...ACARA3] },
  { id: "rsvp", nama: "RSVP & tiket", opsi: [...RSVP, ...RSVP2, ...RSVP3] },
  { id: "kado", nama: "Tanda kasih", opsi: [...KADO, ...KADO2, ...KADO3] },
  { id: "info", nama: "Informasi", opsi: [...INFO, ...INFO2, ...INFO3] },
  { id: "ucapan", nama: "Ucapan", opsi: [...UCAPAN, ...UCAPAN2, ...UCAPAN3] },
  { id: "penutup", nama: "Penutup", opsi: [...PENUTUP, ...PENUTUP2, ...PENUTUP3] },
];

/** Pilihan Ramli (1 Des 2026), nomor opsi asli per bagian. Aktif lewat ?pilih=ramli. */
const RAMLI: Record<string, number[]> = {
  pembuka: [1, 9],
  pengantar: [3, 13],
  mempelai: [4, 7, 16],
  cerita: [1, 3, 8, 10, 15, 16, 17],
  galeri: [1, 2, 4, 7, 8, 18, 19],
  acara: [2, 4, 13, 14],
  rsvp: [1, 7],
  kado: [2, 15],
  info: [1, 2, 10],
  ucapan: [2, 3, 20],
  penutup: [2, 13, 14],
};
/** Saran satu opsi per bagian dari daftar Ramli. Aktif lewat ?pilih=saran. */
const SARAN: Record<string, number[]> = {
  pembuka: [9],
  pengantar: [3],
  mempelai: [7],
  cerita: [10],
  galeri: [2],
  acara: [2],
  rsvp: [7],
  kado: [15],
  info: [10],
  ucapan: [2],
  penutup: [2],
};
const PILIH: Record<string, { map: Record<string, number[]>; nama: string }> = {
  ramli: { map: RAMLI, nama: "pilihan Ramli" },
  saran: { map: SARAN, nama: "saran" },
};
const pilih = () => PILIH[new URLSearchParams(location.search).get("pilih") ?? ""];

const readBagian = () => {
  const b = new URLSearchParams(location.search).get("bagian");
  return BAGIAN.some((x) => x.id === b) ? (b as string) : "pembuka";
};

export function OpsiPage() {
  const { code = "" } = useParams({ strict: false });
  const [bagian, setBagian] = useState(readBagian);
  const root = useRef<HTMLDivElement>(null);
  const cur = BAGIAN.find((b) => b.id === bagian) ?? BAGIAN[0];
  useReveal(root, bagian);

  useEffect(() => {
    document.title = `Opsi ${cur?.nama ?? ""} · Hasri & Ramli`;
  }, [cur]);

  const go = (id: string) => {
    const u = new URL(location.href);
    u.searchParams.set("bagian", id);
    u.hash = "";
    history.replaceState(null, "", u);
    setBagian(id);
    scrollTo(0, 0);
  };

  if (!cur) return null;
  const idx = BAGIAN.indexOf(cur);
  const mode = pilih();
  const only = mode?.map[cur.id];
  const list = cur.opsi
    .map((o, i) => ({ o, n: i + 1 }))
    .filter(({ n }) => !only || only.includes(n));
  const next = BAGIAN[idx + 1];

  return (
    <CodeCtx.Provider value={code}>
      <div className="ops" ref={root} key={bagian}>
        <nav className="o-bar" aria-label="Bagian">
          <div className="o-bar-row">
            {BAGIAN.map((b, i) => (
              <button
                key={b.id}
                type="button"
                className="o-tab"
                aria-current={b.id === bagian}
                onClick={() => go(b.id)}
              >
                {i + 1}. {b.nama}
              </button>
            ))}
          </div>
          <div className="o-bar-row">
            {list.map(({ o, n }) => (
              <a key={o.nama} className="o-num" href={`#v${n}`} title={o.nama}>
                {n}
              </a>
            ))}
          </div>
        </nav>

        <header className="o-intro">
          <span className="o-lbl">
            Bagian {idx + 1} dari {BAGIAN.length}
          </span>
          <h1>
            {cur.nama}: {list.length} opsi{mode ? ` ${mode.nama}` : ""}
          </h1>
          <p>Gulir ke bawah, tiap opsi diberi nomor. Sebutkan nomor yang disukai.</p>
        </header>

        {list.map(({ o, n }) => (
          <section key={o.nama} className="o-var" id={`v${n}`}>
            <div className="o-tagline">
              <b>OPSI {n}</b> {o.nama} <span>· {o.ref}</span>
            </div>
            <o.C />
          </section>
        ))}

        {next && (
          <div className="o-wrap o-sec" style={{ textAlign: "center" }}>
            <button type="button" className="o-btn" onClick={() => go(next.id)}>
              Lanjut ke {next.nama} <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>
    </CodeCtx.Provider>
  );
}
