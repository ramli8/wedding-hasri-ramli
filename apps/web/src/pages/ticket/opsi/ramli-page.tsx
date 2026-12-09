import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Sampul } from "../kanvas/sampul.js";
import { DataCtx, invitationQuery, toUndangan } from "../undangan/data.js";
import { ACARA } from "./acara.js";
import { CERITA } from "./cerita.js";
import { GALERI } from "./galeri.js";
import { INFO } from "./info.js";
import { KADO2 } from "./kado2.js";
import { CodeCtx, type Opsi, useReveal } from "./kit.js";
import { MEMPELAI } from "./mempelai.js";
import { PEMBUKA } from "./pembuka.js";
import { PEMBUKA2 } from "./pembuka2.js";
import { PEMBUKA3 } from "./pembuka3.js";
import { PENGANTAR } from "./pengantar.js";
import { PENUTUP } from "./penutup.js";
import { RSVP } from "./rsvp.js";
import { UCAPAN } from "./ucapan.js";
import "./opsi.css";

/**
 * Versi Ramli (/u/KODE/ramli): halaman tamu utuh dari satu opsi per bagian yang dipilih Ramli
 * (1 Des 2026), di belakang sampul final. Nomor = nomor opsi di katalog. Sementara, sampai Hasri
 * menyetujui; setelah itu dipindah ke invitation-page.tsx dan katalog dihapus.
 */
const PEMBUKA_ALL = [...PEMBUKA, ...PEMBUKA2, ...PEMBUKA3];
/** Pembuka bisa dicoba lewat ?pembuka=N (nomor katalog) untuk membandingkan. */
const pembukaN = () => Number(new URLSearchParams(location.search).get("pembuka")) || 1;

const PILIHAN = (): [string, Opsi | undefined][] => [
  ["Pembuka", PEMBUKA_ALL[pembukaN() - 1]],
  ["Pengantar 3", PENGANTAR[2]],
  ["Mempelai 7", MEMPELAI[6]],
  ["Cerita 10", CERITA[9]],
  ["Galeri 2", GALERI[1]],
  ["Acara 2", ACARA[1]],
  ["RSVP 7", RSVP[6]],
  ["Tanda kasih 15", KADO2[4]],
  ["Informasi 10", INFO[9]],
  ["Ucapan 2", UCAPAN[1]],
  ["Penutup 2", PENUTUP[1]],
];

export function RamliPage() {
  const { code = "" } = useParams({ strict: false });
  const [gate, setGate] = useState<"on" | "gone">("on");
  const root = useRef<HTMLDivElement>(null);
  useReveal(root, gate);

  useEffect(() => {
    document.title = "Hasri & Ramli · Undangan";
  }, []);

  // Sampul menahan gulir sampai dibuka.
  useEffect(() => {
    const el = document.documentElement;
    el.style.overflow = gate === "on" ? "hidden" : "";
    return () => {
      el.style.overflow = "";
    };
  }, [gate]);

  const inv = useQuery(invitationQuery);
  return (
    <CodeCtx.Provider value={code}>
      {gate === "on" && inv.data && (
        <DataCtx.Provider value={toUndangan(inv.data)}>
          <Sampul
            guest="Tamu undangan"
            onOpen={() => scrollTo(0, 0)}
            onGone={() => {
              scrollTo(0, 0);
              setGate("gone");
            }}
          />
        </DataCtx.Provider>
      )}
      <main className="ops" ref={root} inert={gate === "on"}>
        {PILIHAN().map(([id, o]) =>
          o ? (
            <section key={id}>
              <o.C />
            </section>
          ) : null,
        )}
      </main>
    </CodeCtx.Provider>
  );
}
