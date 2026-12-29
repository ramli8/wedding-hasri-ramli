import type { MediaRef } from "@wedding/shared";
import { Check, ChevronDown, Copy, type LucideIcon } from "lucide-react";
import QRCode from "qrcode";
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { type PhotoId, photo, photoFocus } from "../issue/photos.js";
import { WARNA } from "./warna.js";

/**
 * Perkakas bersama halaman undangan final (/u/KODE dan `/`). Warna dari warna.css, huruf mengikuti
 * sampul: Corinthia, Marcellus, Albert Sans. Kelas berawalan `u-`.
 */

/** Kode tamu dari URL; kosong = pengunjung umum di halaman `/`. */
export const CodeCtx = createContext("");
export const useCode = () => useContext(CodeCtx);

/**
 * Nama sapaan pengunjung umum (`/`, tanpa kode): ditanya sekali di sampul atau saat menulis ucapan,
 * lalu disimpan di localStorage browser ini. Tamu berkode tidak memakainya (namanya dari undangan).
 */
const NAMA_KEY = "undangan:nama";
let namaTamu = (() => {
  try {
    return localStorage.getItem(NAMA_KEY) ?? "";
  } catch {
    return "";
  }
})();
const namaSubs = new Set<() => void>();
export function setNamaTamu(v: string) {
  namaTamu = v.trim();
  try {
    if (namaTamu) localStorage.setItem(NAMA_KEY, namaTamu);
    else localStorage.removeItem(NAMA_KEY);
  } catch {
    // Penyimpanan diblokir (mode privat): nama hanya berlaku sampai halaman ditutup.
  }
  for (const f of namaSubs) f();
}
export function useNamaTamu() {
  return useSyncExternalStore(
    (cb) => {
      namaSubs.add(cb);
      return () => namaSubs.delete(cb);
    },
    () => namaTamu,
    () => "",
  );
}

/** Salinan foto contoh 2 dan 3 yang teks "HANA // ALIF"-nya sudah disamarkan (folder contoh, tidak di git). */
const CLEAN = import.meta.glob<string>("../../../assets/contoh/bersih-*.jpg", {
  eager: true,
  import: "default",
});
const src = (id: PhotoId) => CLEAN[`../../../assets/contoh/bersih-${id}.jpg`] ?? photo(id);

/**
 * Foto undangan: `media` (unggahan admin, ukuran penuh tanpa kompresi) bila ada; bila belum
 * diunggah, foto contoh `id` (folder contoh lokal, atau gambar SVG pengganti).
 */
export function Foto({
  id,
  media,
  alt = "",
  className,
  style,
}: {
  id: PhotoId;
  media?: MediaRef | null;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <img
      className={className}
      src={media ? media.large : src(id)}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={{ objectPosition: media ? undefined : photoFocus(id), ...style }}
    />
  );
}

/**
 * Kepala bagian: judul, dan `children` = satu kalimat pengantar di bawahnya. Rata tengah; `kiri` =
 * rata kiri di layar lebar, untuk bagian yang isinya dua kolom.
 */
export function Kepala({
  judul,
  kiri = false,
  children,
}: {
  judul: string;
  kiri?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className={`u-kop ${kiri ? "kiri" : ""}`}>
      <h2 className="u-h2">{judul}</h2>
      {children}
    </header>
  );
}

/** Ornamen Jawa; satu jenis hanya dipakai di satu bagian (ornamen.css). */
export function Ornamen({ nama }: { nama: string }) {
  return <div className={`u-orn u-${nama}`} aria-hidden="true" />;
}

/** Label kecil. */
export function Lbl({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`u-lbl ${className}`}>{children}</span>;
}

/** Tulisan tangan (Corinthia): nama dan aksen. */
export function Script({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`u-script ${className}`}>{children}</span>;
}

/** Panah di kanan baris yang bisa dibuka; berputar saat tombolnya `aria-expanded`. */
export const Panah = () => <ChevronDown className="u-panah" aria-hidden strokeWidth={1.8} />;

/** Ikon di awal satu baris, tanpa kotak di belakangnya. */
export function Ikon({ ikon: Gambar }: { ikon: LucideIcon }) {
  return (
    <span className="u-ikon" aria-hidden="true">
      <Gambar strokeWidth={1.7} />
    </span>
  );
}

export function Qr({ code, dark = WARNA.ink }: { code: string; dark?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    QRCode.toDataURL(code || "KODE", {
      width: 480,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark, light: "#00000000" },
    })
      .then((u) => !off && setSrc(u))
      .catch(() => !off && setSrc(null));
    return () => {
      off = true;
    };
  }, [code, dark]);
  return src ? (
    <img className="u-qr" src={src} alt={`QR tiket ${code}`} />
  ) : (
    <div className="u-qr" />
  );
}

export function CopyBtn({
  value,
  label,
  className = "u-chip",
}: {
  value: string;
  /** Nama yang dibacakan pembaca layar, mis. "Salin nomor BCA". */
  label: string;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`${className} ${done ? "sudah" : ""}`}
      aria-label={done ? "Tersalin" : label}
      onClick={() => {
        navigator.clipboard
          ?.writeText(value)
          .then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          })
          .catch(() => {});
      }}
    >
      {done ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span>{done ? "Tersalin" : "Salin"}</span>
    </button>
  );
}

/* ---------- Gerak gulir: satu mesin untuk semua adegan ---------- */

/** Garis baca di 62% tinggi layar: adegan maju selama garis ini melewati elemennya. */
const GARIS = 0.62;

type Scene = { el: HTMLElement; top: number; len: number; last: number };
const scenes = new Set<Scene>();
let raf = 0;
let started = false;
let vw = 0;
let vh = 0;

/**
 * Jarak elemen dari atas halaman menurut tata letaknya. Bukan getBoundingClientRect: halaman sedang
 * digeser (`translate`) selama sampul terangkat, dan letaknya saat itu meleset 8% tinggi layar.
 */
function letak(el: HTMLElement) {
  let y = 0;
  for (let e: Element | null = el; e instanceof HTMLElement; e = e.offsetParent) y += e.offsetTop;
  return y;
}

function measure() {
  // Bilah alamat HP yang menyembul dan menghilang mengubah tinggi layar sedikit; garis baca tidak
  // ikut melompat karenanya.
  if (innerWidth !== vw || Math.abs(innerHeight - vh) > 150) {
    vw = innerWidth;
    vh = innerHeight;
  }
  for (const s of scenes) {
    s.top = letak(s.el) - vh * GARIS;
    s.len = Math.max(1, s.el.offsetHeight);
    s.last = -1;
  }
}
function frame() {
  raf = 0;
  for (const s of scenes) {
    const p = Math.min(1, Math.max(0, (scrollY - s.top) / s.len));
    if (p === s.last) continue;
    s.last = p;
    s.el.style.setProperty("--p", p.toFixed(4));
  }
}
const kick = () => {
  if (!raf) raf = requestAnimationFrame(frame);
};
let mt = 0;
const remeasure = () => {
  clearTimeout(mt);
  mt = window.setTimeout(() => {
    measure();
    kick();
  }, 80);
};
function start() {
  if (started) return;
  started = true;
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", remeasure);
  new ResizeObserver(remeasure).observe(document.body);
}

/**
 * Adegan gulir: `--p` pada elemen berjalan 0..1 selama garis baca melewatinya dari tepi atas ke tepi
 * bawah. Dua elemen yang bersambungan maju bergantian tanpa jeda.
 */
export function useScene<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    start();
    const s: Scene = { el, top: 0, len: 1, last: -1 };
    scenes.add(s);
    remeasure();
    return () => {
      scenes.delete(s);
    };
  }, []);
  return ref;
}

/** Elemen [data-rv] di bawah root mendapat kelas `in` sekali saat masuk layar. */
export function useReveal(root: React.RefObject<HTMLElement | null>, dep: unknown) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: dep menandai isi yang berganti
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const t of el.querySelectorAll("[data-rv]")) io.observe(t);
    return () => io.disconnect();
  }, [root, dep]);
}
