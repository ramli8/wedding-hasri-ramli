import QRCode from "qrcode";
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { ISSUE } from "../issue/content.js";
import { type PhotoId, photo, photoFocus } from "../issue/photos.js";

/**
 * Perkakas bersama untuk katalog opsi desain (/u/KODE/opsi). Tiap bagian halaman tamu punya
 * sepuluh opsi; semuanya memakai warna dan huruf sampul (krem, espresso, Corinthia, EB Garamond,
 * Albert Sans) supaya pemilik membandingkan tata letak dan gerak, bukan gaya yang berbeda-beda.
 */

export type Opsi = {
  /** Nama pendek opsi, tampil di label katalog. */
  nama: string;
  /** Asal pola (komponen 21st.dev, gaya Refero, atau situs lain). */
  ref: string;
  C: () => ReactNode;
};

export const CodeCtx = createContext("");
/** Kode tamu dari URL (untuk QR tiket). */
export const useCode = () => useContext(CodeCtx);

export const I = ISSUE;
export const [AKAD, RESEPSI] = ISSUE.events;
export const PAIR = [ISSUE.bride, ISSUE.groom] as const;
export const ALL_PICS: PhotoId[] = [1, 2, 3, 4, 5];

/** Salinan foto contoh 2 dan 3 yang teks "HANA // ALIF"-nya sudah disamarkan (folder contoh, tidak di git). */
const CLEAN = import.meta.glob<string>("../../../assets/contoh/bersih-*.jpg", {
  eager: true,
  import: "default",
});
const src = (id: PhotoId) => CLEAN[`../../../assets/contoh/bersih-${id}.jpg`] ?? photo(id);

export function Foto({
  id,
  alt = "",
  className,
  style,
}: {
  id: PhotoId;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <img
      className={className}
      src={src(id)}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={{ objectPosition: photoFocus(id), ...style }}
    />
  );
}

/** Label kecil berhuruf kapital berspasi. */
export function Lbl({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`o-lbl ${className}`}>{children}</span>;
}

/** Nama mempelai bertulisan tangan (Corinthia). */
export function Script({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`o-script ${className}`}>{children}</span>;
}

/** Nama tulisan tangan yang tergores sendiri saat masuk layar (pola sampul). */
export function DrawName({ text, className = "" }: { text: string; className?: string }) {
  return (
    <svg className={`o-draw ${className}`} viewBox="0 0 1000 240" aria-hidden="true" data-rv>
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
    <img className="o-qr" src={src} alt={`QR tiket ${code}`} />
  ) : (
    <div className="o-qr" />
  );
}

export function CopyBtn({ value, className = "o-chip" }: { value: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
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
      {done ? "Tersalin" : "Salin"}
    </button>
  );
}

/** Sisa waktu menuju akad, diperbarui tiap detik. */
export function useCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, new Date(ISSUE.target).getTime() - now);
  return [
    { v: Math.floor(left / 864e5), l: "Hari" },
    { v: Math.floor(left / 36e5) % 24, l: "Jam" },
    { v: Math.floor(left / 6e4) % 60, l: "Menit" },
    { v: Math.floor(left / 1e3) % 60, l: "Detik" },
  ];
}
export const pad = (n: number) => String(n).padStart(2, "0");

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

/** Nilai kemajuan sebagai state React (dibulatkan ke `steps` langkah supaya jarang render). */
export function useStep<T extends HTMLElement>(steps: number, mode: "pin" | "pass" = "pin") {
  const [i, setI] = useState(0);
  const ref = useScene<T>(mode, (p) => setI(Math.min(steps - 1, Math.floor(p * steps))));
  return [ref, i] as const;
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
