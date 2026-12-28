import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "@tanstack/react-router";
import type { GiftsResponse, SectionKey } from "@wedding/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ApiError } from "../../lib/api.js";
import { publicApi } from "../../lib/public-api.js";
import { Sampul } from "./kanvas/sampul.js";
import {
  Acara,
  Cerita,
  Galeri,
  Info,
  Kado,
  Mempelai,
  Pembuka,
  Penutup,
  Usai,
} from "./undangan/bagian.js";
import {
  DataCtx,
  giftsQuery,
  invitationQuery,
  isiKado,
  toUndangan,
  type Undangan,
  useUndangan,
} from "./undangan/data.js";
import { FotoTamu } from "./undangan/foto-tamu.js";
import { CodeCtx, useReveal } from "./undangan/kit.js";
import { Musik, mulaiMusik } from "./undangan/musik.js";
import { Rsvp, ticketQuery } from "./undangan/rsvp.js";
import { Ucapan } from "./undangan/ucapan.js";
import { useWarnaBilah } from "./undangan/warna-bilah.js";
import "./undangan/undangan.css";

/**
 * Halaman undangan di belakang sampul (desain 28 Des 2026, docs/rancangan.md §14 "Undangan dua nada"). Dua pintu: `/u/KODE` untuk tamu (sapaan nama, RSVP, tiket QR, pesan suara) dan
 * `/` untuk pengunjung umum tanpa undangan (tanpa RSVP dan tiket, tetapi tetap bisa menulis ucapan
 * dengan nama sendiri; Tanda kasih juga disembunyikan). Kode yang salah dialihkan ke `/`. Isi dari database lewat
 * `GET /public/invitation` (diisi di menu admin Undangan); bagian yang kosong atau disembunyikan
 * admin tidak tampil. Mulai hari acara tamu bisa mengirim foto, dan besoknya setelah acara terakhir
 * RSVP dan tiket berganti menjadi ucapan terima kasih. Rekening, wishlist, dan alamat kado diambil terpisah dengan kode tamu.
 *
 * Pintu ketiga `/admin/lihat-undangan` (`mempelai`): tampilan umum `/` tanpa sampul, ditambah alat
 * membalas sebagai mempelai dan menyembunyikan ucapan. Alat itu tidak pernah muncul di tautan tamu
 * atau `/`, walaupun browsernya sedang masuk sebagai admin.
 */
export function InvitationPage({ mempelai = false }: { mempelai?: boolean }) {
  const inv = useQuery(invitationQuery);
  useWarnaBilah();
  if (inv.isError) {
    return (
      <main className="und u-fail">
        <p>Undangan belum bisa dimuat. Periksa koneksi lalu muat ulang halaman.</p>
        <button type="button" className="u-btn" onClick={() => inv.refetch()}>
          Coba lagi
        </button>
      </main>
    );
  }
  if (!inv.data) return <main className="und" aria-busy="true" />;
  return (
    <DataCtx.Provider value={toUndangan(inv.data)}>
      <Isi mempelai={mempelai} />
    </DataCtx.Provider>
  );
}

function Isi({ mempelai }: { mempelai: boolean }) {
  const d = useUndangan();
  const { code = "" } = useParams({ strict: false });
  const upper = code.toUpperCase();
  const [gate, setGate] = useState<"on" | "gone">(mempelai ? "gone" : "on");
  const root = useRef<HTMLDivElement>(null);
  useReveal(root, gate);
  const ticket = useQuery(ticketQuery(upper));
  const gifts = useQuery(giftsQuery(upper)).data;

  useEffect(() => {
    document.title = mempelai ? "Mode mempelai · Undangan" : `${d.names} · Undangan`;
  }, [mempelai, d.names]);

  // Kabari server sekali bahwa undangan tamu ini dibuka. Menunggu tiketnya termuat supaya kode
  // salah tidak ikut dikirim; gagal terkirim tidak mengganggu tamu.
  const known = !!ticket.data;
  const reported = useRef(false);
  useEffect(() => {
    if (gate !== "gone" || !known || reported.current) return;
    reported.current = true;
    publicApi.opened(upper).catch(() => {});
  }, [gate, known, upper]);

  // Sampul menahan gulir sampai dibuka.
  useEffect(() => {
    const el = document.documentElement;
    el.style.overflow = gate === "on" ? "hidden" : "";
    return () => {
      el.style.overflow = "";
    };
  }, [gate]);

  // Kode salah (atau tamunya sudah dihapus): lanjut sebagai pengunjung umum yang mengisi nama
  // sendiri. Gangguan jaringan dan server tidak ikut dialihkan supaya tamu asli tidak kehilangan
  // RSVP dan tiketnya.
  if (ticket.error instanceof ApiError && [400, 404].includes(ticket.error.status)) {
    return <Navigate to="/" replace />;
  }

  // Tamu berkode disapa namanya; pengunjung umum tanpa baris "Kepada Yth.".
  // Selama nama tamu dimuat barisnya kosong (spasi), bukan sapaan umum yang lalu berganti.
  const guest = upper
    ? (ticket.data?.guest.displayName ?? (ticket.isPending ? "\u00a0" : "Tamu undangan"))
    : null;

  return (
    <CodeCtx.Provider value={upper}>
      {gate === "on" && (
        <Sampul
          guest={guest}
          onOpen={() => {
            mulaiMusik();
            scrollTo(0, 0);
          }}
          onGone={() => {
            scrollTo(0, 0);
            setGate("gone");
          }}
        />
      )}
      <main className="und" ref={root} inert={gate === "on"}>
        {mempelai && (
          <a className="u-mode" href="/admin/undangan/ucapan">
            Mode mempelai · Kembali ke admin
          </a>
        )}
        <section aria-label="Pembuka">
          <Pembuka />
        </section>
        {/* Urutan dan tampil/sembunyi sesuai admin (Susunan). Latar bergantian putih hangat dan cokelat
            menurut bagian yang benar-benar tampil, jadi tetap berselang-seling untuk pengunjung umum yang
            tidak melihat kehadiran dan tanda kasih. */}
        {/* Mode mempelai selalu memuat ucapan (alat balas/sembunyikan), walau disembunyikan. */}
        {(mempelai && !d.order.includes("ucapan") ? [...d.order, "ucapan" as const] : d.order)
          .flatMap((key) => bagian(key, d, upper, mempelai, gifts) ?? [])
          .map((b, i) => (
            <section
              key={b.key}
              id={b.key}
              aria-label={b.nama}
              className={i % 2 === 0 ? "u-terang" : `u-gelap u-orn u-${ORNAMEN[b.key] ?? "janur"}`}
            >
              {b.isi}
            </section>
          ))}
        <section aria-label="Penutup">
          <Penutup />
        </section>
        {d.musicUrl && !mempelai && <Musik url={d.musicUrl} tampil={gate === "gone"} />}
      </main>
    </CodeCtx.Provider>
  );
}

/** Ornamen di latar bagian cokelat, dipilih menurut artinya; yang tidak disebut memakai janur. */
const ORNAMEN: Partial<Record<SectionKey, "wayang" | "padi" | "mayang">> = {
  cerita: "wayang",
  amplop: "padi",
  wishlist: "padi",
  ucapan: "mayang",
};

type Bagian = { key: SectionKey; nama: string; isi: ReactNode };

/** Satu bagian menurut kunci Susunan; null bila kosong atau tidak berlaku untuk pengunjung ini. */
function bagian(
  key: SectionKey,
  d: Undangan,
  code: string,
  mempelai: boolean,
  gifts: GiftsResponse | undefined,
): Bagian | null {
  const jadi = (tampil: unknown, nama: string, isi: ReactNode) =>
    tampil ? { key, nama, isi } : null;
  switch (key) {
    case "mempelai":
      return jadi(d.hasCouple, "Mempelai", <Mempelai />);
    case "cerita":
      return jadi(d.story.length, "Cerita kami", <Cerita />);
    case "galeri":
      return jadi(d.gallery.length, "Galeri", <Galeri />);
    case "acara":
      return jadi(d.event?.startsAt, "Waktu dan tempat", <Acara />);
    case "rsvp":
      // Besoknya setelah acara terakhir, RSVP dan tiket berganti menjadi ucapan terima kasih.
      return d.usai
        ? jadi(code, "Terima kasih", <Usai />)
        : jadi(code, "Konfirmasi kehadiran", <Rsvp />);
    case "foto":
      return jadi(code && d.mulai, "Foto dari tamu", <FotoTamu />);
    // Rekening, wishlist, dan alamat rumah hanya untuk tamu berkode, bukan pengunjung umum. Satu
    // bagian untuk keduanya, di posisi yang lebih dulu dalam urutan.
    case "amplop":
    case "wishlist": {
      const ada = isiKado(d, gifts);
      const pertama = d.order.find((k) => k === "amplop" || k === "wishlist");
      return jadi(code && pertama === key && (ada.bank || ada.wish), "Tanda kasih", <Kado />);
    }
    case "faq":
      return jadi(d.faqs.length, "Informasi", <Info />);
    case "ucapan":
      return jadi(true, "Ucapan dan doa", <Ucapan admin={mempelai} />);
  }
}

/** `/admin/lihat-undangan`: undangan umum dengan alat ucapan untuk mempelai (hanya admin). */
export function MempelaiInvitationPage() {
  return <InvitationPage mempelai />;
}
