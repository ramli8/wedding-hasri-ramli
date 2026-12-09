import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GiftsResponse, InvitationEvent, MediaRef, Wish } from "@wedding/shared";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Gift, MapPin, Wallet } from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { publicApi } from "../../../lib/public-api.js";
import { safeHref } from "../../../lib/safe-url.js";
import type { PhotoId } from "../issue/photos.js";
import { claimsQuery, giftsQuery, Judul, longDate, useUndangan, wib } from "./data.js";
import { type AcaraKalender, pakaiApple, simpanKeKalender } from "./kalender.js";
import { CopyBtn, DrawName, Foto, Lbl, Script, useCode, useScene } from "./kit.js";
import { ticketQuery } from "./rsvp.js";

/**
 * Bagian statis halaman undangan final, satu opsi katalog per bagian (pilihan Ramli, 1 Des 2026):
 * pembuka 1, pengantar 3 (kartu tanya jawab dibuang 2 Des 2026), mempelai (foto opsi 4 tanpa dibalik, keterangan
 * opsi 1), cerita 10 tanpa foto, galeri bento 15 foto (2 Des 2026), acara 2 (resepsi saja), tanda kasih 2 tanpa dibalik,
 * informasi 2, penutup 2. Isi dari database (lihat data.tsx); bagian kosong tidak tampil.
 */

const st = (o: Record<string, number | string>) => o as CSSProperties;

/* ---------- Pembuka (opsi 1) ---------- */

export function Pembuka() {
  const d = useUndangan();
  return (
    <div className="u-pb1">
      <Foto id={4} media={d.cover} alt={d.names} className="u-cover" />
      <div className="u-pb1-in">
        <Lbl>{d.texts.pembukaLabel}</Lbl>
        <DrawName text={d.names} />
        {d.date && <p className="u-pb1-date">{longDate(d.date).replace(", ", " · ")}</p>}
      </div>
    </div>
  );
}

/* ---------- Pengantar (opsi 3) ---------- */

export function Pengantar() {
  const { greeting, texts } = useUndangan();
  // Satu frasa per baris; baris terakhir ditulis tangan (Corinthia).
  const lines = texts.ayat
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const puncak = lines.length > 1 ? lines.pop() : undefined;
  return (
    <div className="u-pg u-sec u-wrap">
      <div className="u-pg3">
        <span className="u-pg3-mark" aria-hidden="true">
          “
        </span>
        <blockquote className="u-pg3-q">
          {lines.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: baris ayat bisa sama
            <span key={i} className="u-pg3-l" data-rv style={st({ "--d": i })}>
              {l}
            </span>
          ))}
          {puncak && (
            <span className="u-script u-pg3-puncak" data-rv style={st({ "--d": lines.length + 1 })}>
              {puncak}
            </span>
          )}
        </blockquote>
        {texts.ayatSumber && <p className="u-pg3-src">{texts.ayatSumber}</p>}
        {greeting && (
          <p className="u-p u-pg3-body" data-rv style={st({ "--d": 2 })}>
            {greeting}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- Mempelai ---------- */

/** Foto contoh bila foto mempelai belum diunggah. */
const FOTO_MEMPELAI: PhotoId[] = [4, 5];

export function Mempelai() {
  const d = useUndangan();
  return (
    <div className="u-mp u-sec u-wrap">
      <header className="u-sec-head c">
        <Lbl>{d.texts.mempelaiLabel}</Lbl>
        <h2 className="u-h2">
          <Judul text={d.texts.mempelaiJudul} />
        </h2>
      </header>
      <div className="u-mp-grid">
        {[d.bride, d.groom].map((p, i) => (
          <article
            key={i ? "groom" : "bride"}
            className="u-mp-card"
            data-rv
            style={st({ "--d": i * 2 })}
          >
            <div className="u-mp-photo">
              <Foto id={FOTO_MEMPELAI[i] ?? 4} media={p.photo} alt={p.full} className="u-cover" />
              <Script className="u-mp-name">{p.short}</Script>
            </div>
            <div className="u-mp-info">
              <Lbl>{i ? d.texts.mempelaiPria : d.texts.mempelaiWanita}</Lbl>
              <b className="u-mp-full">{p.full}</b>
              {p.parents && <span className="u-mp-par">{p.parents}</span>}
              {p.bio && <span className="u-mp-bio">{p.bio}</span>}
              {p.instagram && (
                <a
                  className="u-mp-ig"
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

/* ---------- Cerita (opsi 10, tanpa foto: ceritanya bisa panjang) ---------- */

const ROAD =
  "M200 0 C 380 100, 380 200, 200 300 S 20 500, 200 600 S 380 800, 200 900 S 20 1100, 200 1200";

/** Paragraf cerita dipisah baris kosong. */
const paras = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean);

export function Cerita() {
  const ref = useScene<HTMLDivElement>("pass");
  const d = useUndangan();
  const first = d.story[0]?.whenLabel;
  const last = d.story[d.story.length - 1]?.whenLabel;
  return (
    <div className="u-cr10 u-sec u-wrap" ref={ref}>
      <header className="u-cr-head c">
        {first && <Lbl>{last && last !== first ? `${first} — ${last}` : first}</Lbl>}
        <h2 className="u-h2">
          <Judul text={d.texts.ceritaJudul} />
        </h2>
      </header>
      <div className="u-cr10-road">
        <svg
          className="u-cr10-svg"
          viewBox="0 0 400 1200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="u-cr10-bg" d={ROAD} />
          <path className="u-cr10-fg" pathLength="1" d={ROAD} />
        </svg>
        {d.story.map((c, i) => (
          <article key={c.id} className={`u-cr10-stop ${i % 2 ? "r" : ""}`} data-rv>
            <div className="u-cr10-top">
              {c.whenLabel && <Script className="u-cr10-year">{c.whenLabel}</Script>}
              {c.place && <Lbl>{c.place}</Lbl>}
            </div>
            <h3>{c.title}</h3>
            {paras(c.body).map((t) => (
              <p key={t}>{t}</p>
            ))}
          </article>
        ))}
      </div>
      {d.storyInstagram && (
        <a
          className="u-cr-ig"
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
    </div>
  );
}

/* ---------- Galeri (bento: 15 foto berukuran campur, ketuk untuk slider layar penuh) ---------- */

/**
 * Pola bento berulang tiap 15 foto: foto ke-1 dan ke-10 besar (2×2), ke-3, ke-4, dan ke-9 tinggi
 * (1×2), sisanya kecil; `grid-auto-flow: dense` di undangan.css merapatkan petaknya, jadi jumlah
 * foto berapa pun tetap rapi. Foto dipotong rapi oleh petaknya; slider menampilkannya utuh.
 */
const petak = (i: number) => {
  const k = i % 15;
  return k === 0 || k === 9 ? "big" : k === 2 || k === 3 || k === 8 ? "tall" : "";
};
type G = { k: string; media: MediaRef; caption: string | null };

/**
 * Slider layar penuh: semua foto galeri dalam satu jalur geser (scroll-snap), dibuka tepat di foto
 * yang diketuk. Geser jari di HP, panah atau tombol keyboard di desktop; tidak perlu menutup dan
 * membuka lagi untuk melihat foto berikutnya.
 */
function Slider({
  items: G,
  start,
  onClose,
}: {
  items: G[];
  start: number | null;
  onClose: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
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
    <div className="u-lb" role="dialog" aria-modal="true" aria-label="Galeri foto">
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
      <button type="button" className="u-lb-x" onClick={onClose}>
        Tutup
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
      <span className="u-lb-count" aria-live="polite">
        {cur + 1} / {G.length}
      </span>
    </div>
  );
}

export function Galeri() {
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const d = useUndangan();
  const G: G[] = d.gallery.map((g) => ({ k: g.id, media: g.photo, caption: g.caption }));
  return (
    <div className="u-gl u-sec u-wrap">
      <header className="u-gl-head">
        <Lbl>{d.texts.galeriLabel}</Lbl>
        <h2 className="u-h2">
          <Judul text={d.texts.galeriJudul} />
        </h2>
      </header>
      <div className="u-gl-bento">
        {G.map((g, i) => (
          <button
            key={g.k}
            type="button"
            className={`u-gl-t ${petak(i)}`}
            data-rv
            style={st({ "--d": i % 4 })}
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

/* ---------- Acara (opsi 2: kalender; tanggal resepsi dilingkari dan diketuk untuk disimpan) ---------- */

const DOW = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

type Hari = { key: string; day: number; events: InvitationEvent[] };
type Bulan = {
  key: string;
  year: number;
  month: number;
  monthName: string;
  days: Map<number, Hari>;
};

/** Acara (yang punya jam mulai) dikelompokkan per bulan lalu per tanggal, dalam WIB. */
function kelompokkan(events: InvitationEvent[]): Bulan[] {
  const months = new Map<string, Bulan>();
  for (const e of events) {
    if (!e.startsAt) continue;
    const w = wib(e.startsAt);
    const mk = `${w.year}-${w.month}`;
    let m = months.get(mk);
    if (!m) {
      m = { key: mk, year: w.year, month: w.month, monthName: w.monthName, days: new Map() };
      months.set(mk, m);
    }
    const h = m.days.get(w.day) ?? { key: `${mk}-${w.day}`, day: w.day, events: [] };
    h.events.push(e);
    m.days.set(w.day, h);
  }
  return [...months.values()];
}

/** Satu entri kalender untuk satu tanggal; dua acara di hari yang sama digabung. */
function entriKalender(h: Hari, names: string): AcaraKalender | null {
  const evs = h.events.filter((e) => e.startsAt);
  const first = evs[0];
  if (!first?.startsAt) return null;
  const end = (e: InvitationEvent) =>
    e.endsAt ?? new Date(Date.parse(e.startsAt ?? "") + 2 * 3600_000).toISOString();
  const nama = evs.map((e) => e.name).join(" & ");
  const peta = evs.map((e) => safeHref(e.mapsUrl)).find(Boolean);
  return {
    id: `${evs.map((e) => e.id).join("-")}`,
    judul: `${nama} ${names}`,
    mulai: first.startsAt,
    // Tanpa jam selesai: anggap dua jam.
    selesai: evs.map(end).sort().at(-1) ?? end(first),
    tempat: [first.venueName, first.address].filter(Boolean).join(", "),
    catatan: `${nama} pernikahan ${names}.${peta ? ` Peta: ${peta}` : ""}`,
  };
}

/**
 * Tamu berkode melihat acara yang ia diundang (dari tiketnya); pengunjung umum melihat semua acara.
 * Setiap tanggal acara dilingkari di kalender dan bisa diketuk untuk disimpan.
 */
function useAcaraTamu(): InvitationEvent[] {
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
  }));
}

export function Acara() {
  const d = useUndangan();
  const events = useAcaraTamu();
  const months = kelompokkan(events);
  if (months.length === 0) return null;
  const tanggal = [...new Set(events.flatMap((e) => (e.startsAt ? [longDate(e.startsAt)] : [])))];
  const banyak = tanggal.length > 1;
  const app = pakaiApple() ? "Apple Calendar" : "Google Calendar";
  const satu = months[0]?.days.values().next().value;
  return (
    <div className="u-ac2 u-sec u-wrap">
      <header className="u-ac-head c">
        <Lbl>{tanggal.join(" & ")}</Lbl>
        <h2 className="u-h2">
          <Judul text={d.texts.acaraJudul} />
        </h2>
      </header>
      {months.map((m) => {
        // Kolom Senin sampai Minggu; `lead` = sel kosong sebelum tanggal 1.
        const lead = (new Date(Date.UTC(m.year, m.month - 1, 1)).getUTCDay() + 6) % 7;
        const total = new Date(Date.UTC(m.year, m.month, 0)).getUTCDate();
        return (
          <div key={m.key} className="u-ac2-cal" data-rv>
            <div className="u-ac2-top">
              <Script className="u-ac2-month">{m.monthName}</Script>
              <span className="u-ac2-year">{m.year}</span>
            </div>
            <div className="u-ac2-grid">
              {DOW.map((x) => (
                <span key={x} className="u-ac2-dow">
                  {x}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: sel kosong
                <span key={`x${i}`} />
              ))}
              {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
                const h = m.days.get(n);
                const kal = h && entriKalender(h, d.names);
                return kal ? (
                  <button
                    key={n}
                    type="button"
                    className="u-ac2-day on"
                    aria-label={`Simpan ${h.events.map((e) => e.name).join(" & ")}, ${n} ${m.monthName} ${m.year} ke ${app}`}
                    onClick={() => simpanKeKalender(kal, `undangan-${m.key}-${n}.ics`)}
                  >
                    {n}
                    <svg viewBox="0 0 60 60" aria-hidden="true">
                      <path d="M30 6c14 0 25 9 24 23-1 15-13 25-27 24C13 52 5 42 6 28 7 15 18 5 33 7" />
                    </svg>
                  </button>
                ) : (
                  <span key={n} className="u-ac2-day">
                    {n}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="u-ac2-hint">
        {banyak || !satu
          ? `Ketuk tanggal yang dilingkari untuk menyimpan ke ${app}`
          : `Ketuk tanggal ${satu.day} untuk menyimpan ke ${app}`}
      </p>
      <div className="u-ac2-detail" data-rv>
        {events.map((ev) => (
          <AcaraRinci key={ev.id} e={ev} sameDay={!banyak} />
        ))}
      </div>
    </div>
  );
}

/** Satu acara: nama, jam (dan tanggal bila acaranya di beberapa hari), tempat, alamat. */
function AcaraRinci({ e, sameDay }: { e: InvitationEvent; sameDay: boolean }) {
  const maps = safeHref(e.mapsUrl);
  const jam = e.startsAt
    ? `${sameDay ? "" : `${longDate(e.startsAt)} · `}${wib(e.startsAt).time}${
        e.endsAt ? ` – ${wib(e.endsAt).time}` : ""
      } WIB`
    : null;
  return (
    <div className="u-ac-ev">
      <h3 className="u-ac-name">{e.name}</h3>
      {jam && <p className="u-ac-time">{jam}</p>}
      {e.venueName &&
        (maps ? (
          <a className="u-ac2-venue" href={maps} target="_blank" rel="noreferrer">
            <MapPin aria-hidden size={16} strokeWidth={1.6} />
            {e.venueName}
          </a>
        ) : (
          <p className="u-ac2-venue">
            <MapPin aria-hidden size={16} strokeWidth={1.6} />
            {e.venueName}
          </p>
        ))}
      {e.address && <p className="u-ac-addr">{e.address}</p>}
    </div>
  );
}

/* ---------- Siaran langsung (tautan dari admin Susunan) ---------- */

export function Siaran() {
  const { live, texts } = useUndangan();
  const href = safeHref(live?.url);
  if (!live || !href) return null;
  return (
    <div className="u-sr u-sec u-wrap c">
      <header className="u-sec-head c">
        <Lbl>{texts.siaranLabel}</Lbl>
        <h2 className="u-h2">
          <Judul text={texts.siaranJudul} />
        </h2>
      </header>
      {live.note && <p className="u-p u-sr-note">{live.note}</p>}
      <a className="u-btn" href={href} target="_blank" rel="noopener noreferrer">
        {texts.siaranTombol}
        <ArrowUpRight aria-hidden size={16} strokeWidth={1.8} />
      </a>
    </div>
  );
}

/* ---------- Tanda kasih (opsi 2: kartu rekening tanpa dibalik + daftar kado) ---------- */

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
  const showBank = d.visible("amplop") && !!data?.gifts.length;
  const showWish = d.visible("wishlist") && !!data?.wishes.length;
  // Barang yang sedang dikonfirmasi ("Saya beri" diketuk, belum "Ya").
  const [ask, setAsk] = useState<string | null>(null);
  if (!showBank && !showWish) return null;
  return (
    <div className="u-kd u-sec u-wrap">
      <header className="u-kd-head">
        <Lbl>{d.texts.kadoLabel}</Lbl>
        <h2 className="u-h2">
          <Judul text={d.texts.kadoJudul} />
        </h2>
        {d.texts.kadoPengantar && <p className="u-p u-kd-lead">{d.texts.kadoPengantar}</p>}
      </header>
      <div className="u-kd-pick">
        {showBank && (
          <button
            type="button"
            className={`u-kd-opt ${bank ? "on" : ""}`}
            aria-expanded={bank}
            aria-controls="u-kd-bank"
            onClick={() => setOpen(bank ? null : "bank")}
          >
            <span className="u-kd-ic" aria-hidden="true">
              <Wallet strokeWidth={1.5} />
            </span>
            <b className="u-kd-opt-t">{d.texts.kadoAmplop}</b>
          </button>
        )}
        {showWish && (
          <button
            type="button"
            className={`u-kd-opt ${wish ? "on" : ""}`}
            aria-expanded={wish}
            aria-controls="u-kd-wish"
            onClick={() => setOpen(wish ? null : "wish")}
          >
            <span className="u-kd-ic" aria-hidden="true">
              <Gift strokeWidth={1.5} />
            </span>
            <b className="u-kd-opt-t">{d.texts.kadoWishlist}</b>
          </button>
        )}
      </div>
      {bank && showBank && (
        <div className="u-kd-panel" id="u-kd-bank">
          {data.gifts.map((g) => (
            <div key={g.id} className="u-kd-acc">
              <div className="u-kd-acc-t">
                <span className="u-lbl">{g.provider}</span>
                <b className="u-kd-num">{g.accountNumber}</b>
                <span className="u-kd-sub">a.n. {g.accountName}</span>
              </div>
              {g.qr && (
                <a className="u-kd-qr" href={g.qr.large} target="_blank" rel="noreferrer">
                  <img src={g.qr.large} alt={`QR ${g.provider}`} loading="lazy" decoding="async" />
                </a>
              )}
              <CopyBtn value={raw(g.accountNumber)} label={`Salin nomor ${g.provider}`} />
            </div>
          ))}
        </div>
      )}
      {wish && showWish && (
        <div className="u-kd-panel" id="u-kd-wish">
          {A && (
            <div className="u-kd-addr">
              <MapPin className="u-kd-addr-ic" aria-hidden strokeWidth={1.5} />
              <div className="u-kd-acc-t">
                <span className="u-lbl">Alamat pengiriman</span>
                {A.name && <b className="u-kd-addr-n">{A.name}</b>}
                <span className="u-kd-sub">{A.address}</span>
              </div>
              <CopyBtn
                value={[A.name, A.address].filter(Boolean).join("\n")}
                label="Salin alamat pengiriman"
              />
            </div>
          )}
          {w.error && <p className="u-kd-sub">{w.error.message}</p>}
          {w.items.map((x) => {
            const sisa = Math.max(0, x.quantity - x.taken);
            const tanya = ask === x.id;
            return (
              <div key={x.id} className="u-kd-wrap">
                <div className={`u-kd-item ${x.closed ? "closed" : ""}`}>
                  <div className="u-kd-thumb">
                    {x.photo ? (
                      <img src={x.photo.large} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <Gift aria-hidden strokeWidth={1.3} />
                    )}
                  </div>
                  <div className="u-kd-acc-t">
                    <b className="u-kd-wn">{x.name}</b>
                    {x.note && <span className="u-kd-sub">{x.note}</span>}
                    {x.quantity > 1 && !x.closed && (
                      <span className="u-kd-left">
                        Sisa {sisa} dari {x.quantity}
                      </span>
                    )}
                    {safeHref(x.url) && (
                      <a
                        className="u-kd-link"
                        href={safeHref(x.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Lihat produk
                        <ArrowUpRight aria-hidden size={14} strokeWidth={1.8} />
                      </a>
                    )}
                  </div>
                  {/* Memilih butuh kode tamu (bagian ini memang hanya tampil untuk tamu berkode). */}
                  {code &&
                    (x.mine ? (
                      <span className="u-kd-done">
                        <Check aria-hidden size={16} strokeWidth={2} />
                        Dipilih
                      </span>
                    ) : x.closed ? (
                      <span className="u-kd-done off">Sudah ada</span>
                    ) : (
                      !tanya && (
                        <button
                          type="button"
                          className="u-chip"
                          disabled={w.busy}
                          onClick={() => setAsk(x.id)}
                        >
                          Saya beri
                        </button>
                      )
                    ))}
                </div>
                {tanya && (
                  <div className="u-kd-ask">
                    <p>
                      Anda akan memberi <b>{x.name}</b>.{A ? " Kirim ke alamat di atas." : ""}
                    </p>
                    <div className="u-kd-ask-btns">
                      <button
                        type="button"
                        className="u-btn"
                        disabled={w.busy}
                        onClick={() => {
                          w.toggle(x.id);
                          setAsk(null);
                        }}
                      >
                        Ya, saya beri
                      </button>
                      <button type="button" className="u-btn ghost" onClick={() => setAsk(null)}>
                        Batal
                      </button>
                    </div>
                  </div>
                )}
                {code && x.mine && (
                  <p className="u-kd-undo">
                    Berubah pikiran?{" "}
                    <button type="button" disabled={w.busy} onClick={() => w.toggle(x.id)}>
                      Batalkan
                    </button>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Informasi (opsi 2: dua kolom bernomor) ---------- */

export function Info() {
  const { faqs, texts } = useUndangan();
  // Semua jawaban tertutup di awal (permintaan pemilik, 2 Des 2026).
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="u-if2 u-sec u-wrap">
      <div className="u-if2-grid">
        <div className="u-if2-side">
          <header className="u-if-head">
            <Lbl>{texts.infoLabel}</Lbl>
            <h2 className="u-h2">
              <Judul text={texts.infoJudul} />
            </h2>
          </header>
          {texts.infoPengantar && <p className="u-p">{texts.infoPengantar}</p>}
        </div>
        <div>
          {faqs.map((f, i) => {
            return (
              <div key={f.id} className={`u-if2-row ${open === i ? "on" : ""}`}>
                <button
                  type="button"
                  aria-expanded={open === i}
                  aria-controls={`u-if2-a${i}`}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  <span className="u-if2-n">{String(i + 1).padStart(2, "0")}</span>
                  <span className="u-if2-q">{f.question}</span>
                  <span className="u-if2-pm" aria-hidden="true" />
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

/* ---------- Penutup (opsi 2: foto penuh + terima kasih) ---------- */

export function Penutup() {
  const { closing, texts } = useUndangan();
  return (
    <div className="u-pt2">
      <Foto id={1} media={closing} className="u-cover" />
      <div className="u-pt2-txt u-wrap">
        <Script className="u-pt2-s">{texts.penutupJudul}</Script>
        {texts.penutupTeks && <p>{texts.penutupTeks}</p>}
        {texts.penutupSalam && <Lbl>{texts.penutupSalam}</Lbl>}
      </div>
    </div>
  );
}
