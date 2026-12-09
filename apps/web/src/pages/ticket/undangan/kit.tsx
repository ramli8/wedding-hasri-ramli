import type { MediaRef } from "@wedding/shared";
import { Check, Copy } from "lucide-react";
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

/**
 * Perkakas bersama halaman undangan final (/u/KODE/undangan dan `/`). Warna dan huruf mengikuti
 * sampul: krem, espresso, Corinthia, EB Garamond, Albert Sans. Kelas berawalan `u-`.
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

/** Label kecil berhuruf kapital berspasi. */
export function Lbl({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`u-lbl ${className}`}>{children}</span>;
}

/** Nama mempelai bertulisan tangan (Corinthia). */
export function Script({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`u-script ${className}`}>{children}</span>;
}

/** Nama tulisan tangan yang tergores sendiri saat masuk layar (pola sampul). */
export function DrawName({ text, className = "" }: { text: string; className?: string }) {
  return (
    <svg className={`u-draw ${className}`} viewBox="0 0 1000 240" aria-hidden="true" data-rv>
      <text x="500" y="170" textAnchor="middle">
        {text}
      </text>
    </svg>
  );
}

export function Qr({ code, dark = "#2b2520" }: { code: string; dark?: string }) {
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
      className={className}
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

type Scene = {
  el: HTMLElement;
  mode: "pin" | "pass";
  fn?: (p: number) => void;
  top: number;
  len: number;
  last: number;
};
const scenes = new Set<Scene>();
let raf = 0;
let started = false;
let vh = 0;

function measure() {
  vh = innerHeight;
  for (const s of scenes) {
    const r = s.el.getBoundingClientRect();
    const top = r.top + scrollY;
    if (s.mode === "pin") {
      s.top = top;
      s.len = Math.max(1, r.height - vh);
    } else {
      s.top = top - vh;
      s.len = Math.max(1, r.height + vh);
    }
    s.last = -1;
  }
}
function frame() {
  raf = 0;
  const y = scrollY;
  for (const s of scenes) {
    if (y < s.top - vh || y > s.top + s.len + vh) continue;
    const p = Math.min(1, Math.max(0, (y - s.top) / s.len));
    if (Math.abs(p - s.last) < 0.0005) continue;
    s.last = p;
    s.el.style.setProperty("--p", p.toFixed(4));
    s.fn?.(p);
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
 * Adegan gulir. `pin`: kemajuan 0..1 selama bagian (tinggi > layar, isi sticky) ditahan.
 * `pass`: kemajuan selama elemen melintasi layar. Nilai ditulis ke `--p` pada elemen dan
 * diberikan ke `fn` bila ada; CSS memakai `var(--p)` untuk transform/opacity.
 */
export function useScene<T extends HTMLElement>(
  mode: "pin" | "pass" = "pin",
  fn?: (p: number) => void,
) {
  const ref = useRef<T>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    start();
    const s: Scene = { el, mode, fn: (p) => fnRef.current?.(p), top: 0, len: 1, last: -1 };
    scenes.add(s);
    remeasure();
    return () => {
      scenes.delete(s);
    };
  }, [mode]);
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
