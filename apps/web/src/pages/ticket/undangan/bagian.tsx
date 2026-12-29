import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GiftsResponse, MediaRef, Wish } from "@wedding/shared";
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  type LucideIcon,
  MapPin,
  Wallet,
  X,
} from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { publicApi } from "../../../lib/public-api.js";
import { safeHref } from "../../../lib/safe-url.js";
import type { PhotoId } from "../issue/photos.js";
import { type AcaraTamu, entriKalender, jamAcara } from "./acara.js";
import { logoBank } from "./bank.js";
import {
  claimsQuery,
  giftsQuery,
  isiKado,
  longDate,
  type Undangan,
  useUndangan,
  wib,
} from "./data.js";
import { susunGaleri } from "./galeri.js";
import { type AcaraKalender, pakaiApple, simpanKeKalender } from "./kalender.js";
import {
  CopyBtn,
  Foto,
  Ikon,
  Kepala,
  Lbl,
  Ornamen,
  Panah,
  Script,
  useCode,
  useScene,
} from "./kit.js";
import { ticketQuery } from "./rsvp.js";

/**
 * Bagian statis halaman undangan (bentuk 28 Des 2026, digambar dulu di FigCraft; lihat docs/rancangan.md
 * §14 "Undangan dua nada"). Isi dari database (lihat data.tsx); bagian kosong tidak tampil. Latar tiap
 * bagian (putih hangat atau cokelat) diatur invitation-page.tsx, jadi di sini cukup memakai token.
 */

const st = (o: Record<string, number | string>) => o as CSSProperties;

/* ---------- Pembuka ---------- */

export function Pembuka() {
  const { opening, names, texts } = useUndangan();
  // Satu frasa per baris; baris terakhir ditulis tangan (Corinthia).
  const baris = texts.pembukaKalimat
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const akhir = baris.length > 1 ? baris.pop() : undefined;
  return (
    <div className="u-pb">
      <Foto id={3} media={opening} alt={names} className="u-cover" />
      <p className="u-pb-salam">{texts.pembukaSalam}</p>
      <p className="u-pb-kalimat">
        {baris.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: baris kalimat bisa sama
          <span key={i} data-rv style={st({ "--d": i * 3 })}>
            {l}
          </span>
        ))}
        {akhir && (
          <span className="u-script" data-rv style={st({ "--d": baris.length * 3 })}>
            {akhir}
          </span>
        )}
      </p>
    </div>
  );
}

/* ---------- Mempelai ---------- */

/** Foto contoh bila foto mempelai belum diunggah. */
const FOTO_MEMPELAI: PhotoId[] = [4, 5];

export function Mempelai() {
  const d = useUndangan();
  return (
    // Tanpa judul: kalimat pembuka langsung mengantar ke foto kedua mempelai
    <div className="u-mp u-sec u-wrap">
      <div className="u-mp-grid">
        {[d.bride, d.groom].map((p, i) => (
          <article
            key={i ? "groom" : "bride"}
            className="u-mp-card"
            data-rv
            style={st({ "--d": i * 2 })}
          >
            {i === 1 && <Script className="u-mp-dan">dan</Script>}
            <div className="u-mp-photo">
              <Foto id={FOTO_MEMPELAI[i] ?? 4} media={p.photo} alt={p.full} className="u-cover" />
              <Script className="u-mp-name">{p.short}</Script>
            </div>
            <div className="u-mp-info">
              <Lbl className="u-mp-lbl">{i ? d.texts.mempelaiPria : d.texts.mempelaiWanita}</Lbl>
              <b className="u-mp-full">{p.full}</b>
              {p.parents && <span className="u-mp-par">{p.parents}</span>}
              {p.instagram && (
                <a
                  className="u-btn garis u-mp-ig"
                  href={`https://instagram.com/${p.instagram}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  @{p.instagram}
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- Cerita (garis waktu) ---------- */

/** Paragraf cerita dipisah baris kosong. */
const paras = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean);

/**
 * Satu cerita di garis waktu. `--p` (useScene) berjalan 0..1 selama garis baca melewati barisnya:
 * titiknya terisi, lalu garis menuju cerita berikutnya ikut hijau. Baris terakhir berhenti di titiknya.
 * Fotonya kecil supaya garis waktunya tetap ringkas; diketuk untuk melihatnya besar.
 */
function Perhentian({ c, onFoto }: { c: Undangan["story"][number]; onFoto: () => void }) {
  const ref = useScene<HTMLLIElement>();
  return (
    <li className={c.photo ? "u-cr-row ada-foto" : "u-cr-row"} ref={ref}>
      <span className="u-cr-dot" aria-hidden="true" />
      {c.photo && (
        <button
          type="button"
          className="u-cr-foto"
          aria-label={`Buka foto ${c.title}`}
          onClick={onFoto}
        >
          <img src={c.photo.thumb} alt="" className="u-cover" loading="lazy" decoding="async" />
        </button>
      )}
      <span className="u-cr-year">{c.whenLabel}</span>
      <h3>{c.title}</h3>
      {c.place && <Lbl className="u-cr-place">{c.place}</Lbl>}
      <div className="u-cr-body">
        {paras(c.body).map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
    </li>
  );
}

export function Cerita() {
  const d = useUndangan();
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const fotos: G[] = d.story.flatMap((c) =>
    c.photo
      ? [{ k: c.id, media: c.photo, caption: [c.whenLabel, c.title].filter(Boolean).join(" · ") }]
      : [],
  );
  const first = d.story[0]?.whenLabel;
  const last = d.story[d.story.length - 1]?.whenLabel;
  return (
    <div className="u-cr u-sec u-wrap">
      <Ornamen nama="wayang" />
      <Kepala judul={d.texts.ceritaJudul}>
        {first && (
          <p className="u-p u-cr-rentang">{last && last !== first ? `${first}–${last}` : first}</p>
        )}
      </Kepala>
      <ol className="u-cr-garis">
        {d.story.map((c) => (
          <Perhentian
            key={c.id}
            c={c}
            onFoto={() => setOpen(fotos.findIndex((f) => f.k === c.id))}
          />
        ))}
      </ol>
      {d.storyInstagram && (
        <a
          className="u-kartu u-cr-ig"
          href={`https://www.instagram.com/${d.storyInstagram}/`}
          target="_blank"
          rel="noopener noreferrer"
          data-rv
        >
          <Foto id={4} media={d.storyIgPhoto} className="u-cr-ig-av" />
          <span className="u-cr-ig-txt">
            <b>@{d.storyInstagram}</b>
            <span>{d.texts.ceritaInstagram}</span>
          </span>
          <span className="u-cr-ig-go" aria-hidden="true">
            <ArrowUpRight size={18} strokeWidth={1.8} />
          </span>
        </a>
      )}
      <Slider items={fotos} start={open} label="Foto cerita" onClose={close} />
    </div>
  );
}

/* ---------- Galeri (bento: 15 foto berukuran campur, ketuk untuk slider layar penuh) ---------- */

type G = { k: string; media: MediaRef; caption: string | null };

/**
 * Slider layar penuh: semua foto galeri dalam satu jalur geser (scroll-snap), dibuka tepat di foto
 * yang diketuk. Geser jari di HP, panah atau tombol keyboard di desktop; tidak perlu menutup dan
 * membuka lagi untuk melihat foto berikutnya.
 */
function Slider({
  items: G,
  start,
  label = "Galeri foto",
  onClose,
}: {
  items: G[];
  start: number | null;
  label?: string;
  onClose: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const kecil = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(start ?? 0);

  // Lompat ke foto yang diketuk tanpa animasi, dan tahan gulir halaman selama slider terbuka.
  useLayoutEffect(() => {
    const el = track.current;
    if (start == null || !el) return;
    el.scrollLeft = start * el.clientWidth;
    setCur(start);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [start]);

  const go = useCallback((step: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: step * el.clientWidth, behavior: "smooth" });
  }, []);
  const ke = (i: number, behavior: ScrollBehavior) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior });
  };

  // Foto kecil yang sedang dibuka selalu terlihat di tengah barisnya.
  useEffect(() => {
    const box = kecil.current;
    const el = box?.children[cur];
    if (start == null || !box || !(el instanceof HTMLElement)) return;
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2 });
  }, [cur, start]);

  useEffect(() => {
    if (start == null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [start, onClose, go]);

  if (start == null) return null;
  return (
    <div className="u-lb" role="dialog" aria-modal="true" aria-label={label}>
      <div className="u-lb-bg" aria-hidden="true" />
      <div
        className="u-lb-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setCur(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {G.map((g, i) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: ketuk di luar foto menutup; Escape untuk papan ketik
          // biome-ignore lint/a11y/noStaticElementInteractions: latar slide, bukan kontrol
          <div
            key={g.k}
            className="u-lb-slide"
            onClick={(e) => e.target === e.currentTarget && onClose()}
          >
            <Foto
              id={4}
              media={g.media}
              alt={g.caption ?? `Foto ${i + 1} dari ${G.length}`}
              className="u-lb-img"
            />
            {g.caption && <p className="u-lb-cap">{g.caption}</p>}
          </div>
        ))}
      </div>
      <button type="button" className="u-lb-x" aria-label="Tutup" onClick={onClose}>
        <X aria-hidden />
      </button>
      <button
        type="button"
        className="u-lb-nav prev"
        aria-label="Foto sebelumnya"
        disabled={cur <= 0}
        onClick={() => go(-1)}
      >
        <ChevronLeft aria-hidden />
      </button>
      <button
        type="button"
        className="u-lb-nav next"
        aria-label="Foto berikutnya"
        disabled={cur >= G.length - 1}
        onClick={() => go(1)}
      >
        <ChevronRight aria-hidden />
      </button>
      {G.length > 1 && (
        <span className="u-lb-count" aria-live="polite">
          {cur + 1} / {G.length}
        </span>
      )}
      {G.length > 1 && (
        <div className="u-lb-kecil" ref={kecil}>
          {G.map((g, i) => (
            <button
              key={g.k}
              type="button"
              aria-label={`Foto ${i + 1}`}
              aria-current={i === cur}
              onClick={() => ke(i, "instant")}
            >
              <img src={g.media.thumb} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Galeri() {
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const d = useUndangan();
  const G: G[] = d.gallery.map((g) => ({ k: g.id, media: g.photo, caption: g.caption }));
  const hp = useMemo(() => susunGaleri(G.length, 2), [G.length]);
  const lebar = useMemo(() => susunGaleri(G.length, 4), [G.length]);
  return (
    <div className="u-gl u-sec u-wrap">
      <Kepala judul={d.texts.galeriJudul} />
      <div className="u-gl-bento">
        {G.map((g, i) => (
          <button
            key={g.k}
            type="button"
            className="u-gl-t"
            data-rv
            style={st({
              "--d": i % 4,
              "--w2": hp[i]?.w ?? 1,
              "--h2": hp[i]?.h ?? 1,
              "--w4": lebar[i]?.w ?? 1,
              "--h4": lebar[i]?.h ?? 1,
            })}
            onClick={() => setOpen(i)}
            aria-label={`Buka foto ${i + 1} dari ${G.length}`}
          >
            <Foto id={4} media={g.media} alt={g.caption ?? ""} className="u-cover" />
          </button>
        ))}
      </div>
      <Slider items={G} start={open} onClose={close} />
    </div>
  );
}

/* ---------- Acara (satu kartu per tanggal) ---------- */

/** Acara (yang punya jam mulai) dikelompokkan per tanggal WIB, urut waktu. */
function perTanggal(events: AcaraTamu[]) {
  const hari = new Map<string, { iso: string; events: AcaraTamu[] }>();
  for (const e of events) {
    if (!e.startsAt) continue;
    const key = longDate(e.startsAt);
    const h = hari.get(key);
    if (h) h.events.push(e);
    else hari.set(key, { iso: e.startsAt, events: [e] });
  }
  return [...hari.entries()];
}

/** Tamu berkode melihat acara yang ia diundang (dari tiketnya); pengunjung umum melihat semua acara. */
function useAcaraTamu(): AcaraTamu[] {
  const d = useUndangan();
  const code = useCode();
  const ticket = useQuery(ticketQuery(code));
  if (!code || !ticket.data) return d.events;
  return ticket.data.events.map((e) => ({
    id: e.id,
    name: e.name,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    venueName: e.venueName,
    address: e.address,
    mapsUrl: e.mapsUrl,
    session: e.session,
  }));
}

export function Acara() {
  const d = useUndangan();
  const hari = perTanggal(useAcaraTamu());
  if (hari.length === 0) return null;
  return (
    <div className="u-sec u-wrap">
      <Kepala judul={d.texts.acaraJudul} />
      <div className="u-ac" data-rv>
        {hari.map(([tanggal, h]) => {
          const w = wib(h.iso);
          // Acara sudah lewat: tidak perlu disimpan ke kalender lagi.
          const kal = d.usai ? null : entriKalender(h.events, d.names);
          return (
            <article key={tanggal} className="u-kartu u-ac-kartu">
              <p className="u-ac-tgl">
                <b>{w.day}</b>
                <span>
                  {w.weekday}
                  <i>
                    {w.monthName} {w.year}
                  </i>
                </span>
              </p>
              <div className="u-ac-detail">
                {h.events.map((e, i) => (
                  <AcaraRinci
                    key={e.id}
                    e={e}
                    kalender={i === h.events.length - 1 ? kal : null}
                    tanggal={tanggal}
                  />
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Satu baris rincian: ikon, yang penting tebal, keterangannya di bawah. */
function Baris({ ikon, utama, ket }: { ikon: LucideIcon; utama: string; ket?: string | null }) {
  return (
    <div className="u-ac-row">
      <Ikon ikon={ikon} />
      <p>
        <b>{utama}</b>
        {ket && <span>{ket}</span>}
      </p>
    </div>
  );
}

/**
 * Satu acara: nama, jam, dan tempat. `kalender` hanya di acara terakhir hari itu, karena satu entri
 * kalender memuat semua acara di tanggal yang sama.
 */
function AcaraRinci({
  e,
  kalender,
  tanggal,
}: {
  e: AcaraTamu;
  kalender: AcaraKalender | null;
  tanggal: string;
}) {
  const maps = safeHref(e.mapsUrl);
  const jam = jamAcara(e);
  const [tempat, alamat] = [e.venueName, e.address].filter(Boolean) as string[];
  const app = pakaiApple() ? "Apple Calendar" : "Google Calendar";
  return (
    <div className="u-ac-ev">
      <h3 className="u-ac-name">{e.name}</h3>
      {jam && <Baris ikon={Clock} utama={jam} />}
      {tempat && <Baris ikon={MapPin} utama={tempat} ket={alamat} />}
      {(maps || kalender) && (
        <div className="u-ac-btns">
          {maps && (
            <a className="u-btn" href={maps} target="_blank" rel="noreferrer">
              <ArrowUpRight aria-hidden />
              Lihat peta
            </a>
          )}
          {kalender && (
            <button
              type="button"
              className="u-btn garis"
              aria-label={`Simpan tanggal ${tanggal} ke ${app}`}
              onClick={() => simpanKeKalender(kalender, `undangan-${e.id}.ics`)}
            >
              <Calendar aria-hidden />
              Simpan tanggal
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Tanda kasih (satu kartu: amplop digital dan daftar kado) ---------- */

const raw = (n: string) => n.replace(/\s/g, "");

/**
 * Wishlist tamu berkode: pilihan tamu ini dari `/public/claims/KODE`, memilih/melepas langsung ke
 * server (satu buah per tamu). Jumlah terpilih dari server sudah memuat pilihan tamu ini.
 */
function useWish(code: string, wishes: Wish[]) {
  const qc = useQueryClient();
  const claims = useQuery(claimsQuery(code));
  const mineOf = new Map((claims.data?.claims ?? []).map((c) => [c.wishId, c.quantity]));
  const claim = useMutation({
    mutationFn: (v: { wishId: string; quantity: number }) => publicApi.claim({ code, ...v }),
    onSuccess: (res) => {
      qc.setQueryData<GiftsResponse>(
        giftsQuery(code).queryKey,
        (old) =>
          old && {
            ...old,
            wishes: old.wishes.map((w) => (w.id === res.wish.id ? res.wish : w)),
          },
      );
      qc.setQueryData(claimsQuery(code).queryKey, (old) => {
        const rest = (old?.claims ?? []).filter((c) => c.wishId !== res.wish.id);
        return {
          claims: res.mine > 0 ? [...rest, { wishId: res.wish.id, quantity: res.mine }] : rest,
        };
      });
    },
  });
  const items = wishes.map((w) => {
    const mine = (mineOf.get(w.id) ?? 0) > 0;
    return { ...w, taken: w.claimed, mine, closed: w.isFulfilled && !mine };
  });
  return {
    items,
    busy: claim.isPending,
    error: claim.error,
    toggle: (id: string) =>
      claim.mutate({ wishId: id, quantity: (mineOf.get(id) ?? 0) > 0 ? 0 : 1 }),
  };
}

/**
 * Permintaan Hasri: rekening dan daftar kado tersembunyi sampai tamu menekan tombolnya masing-
 * masing, dan hanya satu yang terbuka sekaligus. Uang dan barang selalu terpisah.
 */
export function Kado() {
  const code = useCode();
  const d = useUndangan();
  const data = useQuery(giftsQuery(code)).data;
  // Hanya satu yang terbuka: membuka satu menutup yang lain.
  const [open, setOpen] = useState<"bank" | "wish" | null>(null);
  const bank = open === "bank";
  const wish = open === "wish";
  const w = useWish(code, data?.wishes ?? []);
  const A = data?.address ?? null;
  const ada = isiKado(d, data);
  // Barang yang sedang dikonfirmasi ("Saya beri" diketuk, belum "Ya").
  const [ask, setAsk] = useState<string | null>(null);
  if (!data || (!ada.bank && !ada.wish)) return null;
  return (
    <div className="u-sec u-wrap">
      <Kepala judul={d.texts.kadoJudul}>
        {d.texts.kadoPengantar && <p className="u-p">{d.texts.kadoPengantar}</p>}
      </Kepala>
      <div className="u-kartu u-kd">
        {ada.bank && (
          <button
            type="button"
            className="u-kd-opt"
            aria-expanded={bank}
            aria-controls="u-kd-bank"
            onClick={() => setOpen(bank ? null : "bank")}
          >
            <Ikon ikon={Wallet} />
            <b>{d.texts.kadoAmplop}</b>
            <Panah />
          </button>
        )}
        {bank && ada.bank && (
          <div className="u-kd-panel" id="u-kd-bank">
            {data.gifts.map((g) => {
              const logo = logoBank(g.provider);
              return (
                <div key={g.id} className="u-kd-acc">
                  <span className="u-kd-bank">
                    {logo ? (
                      <img src={logo.src} alt={g.provider} style={{ height: logo.tinggi }} />
                    ) : (
                      <b>{g.provider}</b>
                    )}
                  </span>
                  <span className="u-kd-t">
                    <b className="u-kd-num">{g.accountNumber}</b>
                    <span className="u-kd-sub">a.n. {g.accountName}</span>
                  </span>
                  {g.qr && (
                    <a className="u-kd-qr" href={g.qr.large} target="_blank" rel="noreferrer">
                      <img
                        src={g.qr.large}
                        alt={`QR ${g.provider}`}
                        loading="lazy"
                        decoding="async"
                      />
                    </a>
                  )}
                  <CopyBtn value={raw(g.accountNumber)} label={`Salin nomor ${g.provider}`} />
                </div>
              );
            })}
          </div>
        )}
        {ada.wish && (
          <button
            type="button"
            className="u-kd-opt"
            aria-expanded={wish}
            aria-controls="u-kd-wish"
            onClick={() => setOpen(wish ? null : "wish")}
          >
            <Ikon ikon={Gift} />
            <b>{d.texts.kadoWishlist}</b>
            <Panah />
          </button>
        )}
        {wish && ada.wish && (
          <div className="u-kd-panel" id="u-kd-wish">
            {A && (
              <div className="u-kd-addr">
                <span className="u-kd-t">
                  <Lbl>Alamat pengiriman</Lbl>
                  {A.name && <b className="u-kd-wn">{A.name}</b>}
                  <span className="u-kd-sub">{A.address}</span>
                </span>
                <CopyBtn
                  value={[A.name, A.address].filter(Boolean).join("\n")}
                  label="Salin alamat pengiriman"
                />
              </div>
            )}
            {w.error && (
              <p className="u-kd-err" role="alert">
                {w.error.message}
              </p>
            )}
            {w.items.map((x) => {
              const toko = safeHref(x.url);
              const tanya = ask === x.id;
              return (
                <div key={x.id} className={`u-kd-item ${x.closed ? "closed" : ""}`}>
                  <div className="u-kd-thumb">
                    {x.photo ? (
                      <img src={x.photo.large} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <Gift aria-hidden strokeWidth={1.4} />
                    )}
                  </div>
                  <div className="u-kd-t">
                    <b className="u-kd-wn">{x.name}</b>
                    {x.note && <span className="u-kd-sub">{x.note}</span>}
                    {x.quantity > 1 && !x.closed && (
                      <span className="u-kd-left">
                        Sisa {Math.max(0, x.quantity - x.taken)} dari {x.quantity}
                      </span>
                    )}
                    {x.closed && <span className="u-kd-left habis">Sudah ada yang memberi</span>}
                    {!x.closed && (
                      <div className="u-kd-aksi">
                        {/* Memilih butuh kode tamu (bagian ini memang hanya tampil untuk tamu berkode). */}
                        {code &&
                          (x.mine ? (
                            <>
                              <span className="u-kd-done">
                                <Check aria-hidden strokeWidth={2} />
                                Dipilih
                              </span>
                              <button
                                type="button"
                                className="u-kd-link"
                                disabled={w.busy}
                                onClick={() => w.toggle(x.id)}
                              >
                                Batalkan
                              </button>
                            </>
                          ) : (
                            !tanya && (
                              <button
                                type="button"
                                className="u-btn kecil"
                                disabled={w.busy}
                                onClick={() => setAsk(x.id)}
                              >
                                Saya beri
                              </button>
                            )
                          ))}
                        {toko && !x.mine && (
                          <a
                            className="u-kd-link"
                            href={toko}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Lihat produk
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  {tanya && (
                    <div className="u-kd-ask">
                      <p>
                        Anda memilih {x.name}.{A ? " Mohon kirim ke alamat di atas." : ""}
                      </p>
                      <div>
                        <button
                          type="button"
                          className="u-btn kecil"
                          disabled={w.busy}
                          onClick={() => {
                            w.toggle(x.id);
                            setAsk(null);
                          }}
                        >
                          Ya, saya beri
                        </button>
                        <button
                          type="button"
                          className="u-btn kecil garis"
                          onClick={() => setAsk(null)}
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Informasi ---------- */

export function Info() {
  const { faqs, texts } = useUndangan();
  // Semua jawaban tertutup di awal (permintaan pemilik, 2 Des 2026).
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="u-if2 u-sec u-wrap">
      <div className="u-if2-grid">
        <div className="u-if2-side">
          <Kepala judul={texts.infoJudul} kiri>
            {texts.infoPengantar && <p className="u-p">{texts.infoPengantar}</p>}
          </Kepala>
        </div>
        <div className="u-kartu u-if2-list">
          {faqs.map((f, i) => {
            return (
              <div key={f.id} className={`u-if2-row ${open === i ? "on" : ""}`}>
                <button
                  type="button"
                  aria-expanded={open === i}
                  aria-controls={`u-if2-a${i}`}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  <span className="u-if2-q">{f.question}</span>
                  <Panah />
                </button>
                <div className="u-if2-a" id={`u-if2-a${i}`}>
                  <p>{f.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Setelah acara: pengganti RSVP dan tiket ---------- */

export function Usai() {
  const { texts, visible } = useUndangan();
  return (
    <div className="u-si u-sec u-wrap">
      <Kepala judul={texts.usaiJudul}>
        {texts.usaiTeks && <p className="u-p">{texts.usaiTeks}</p>}
      </Kepala>
      {visible("ucapan") && (
        <a className="u-btn" href="#ucapan">
          Tulis ucapan
        </a>
      )}
    </div>
  );
}

/* ---------- Penutup ---------- */

export function Penutup() {
  const { closing, texts, usai } = useUndangan();
  const teks = usai ? texts.penutupUsai : texts.penutupTeks;
  return (
    <div className="u-pt">
      <div className="u-pt-foto">
        <Foto id={1} media={closing} className="u-cover" />
      </div>
      <div className="u-pt-txt">
        <Script className="u-pt-s">{texts.penutupJudul}</Script>
        {teks && <p>{teks}</p>}
        {texts.penutupSalam && <p className="u-pt-salam">{texts.penutupSalam}</p>}
      </div>
    </div>
  );
}
