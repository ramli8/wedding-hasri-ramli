import Lenis from "lenis";

/**
 * Gerak halaman undangan "Kanvas": gulir halus Lenis untuk roda mouse (layar sentuh memakai gulir
 * bawaan), elemen `.rv` muncul sekali saat masuk layar, dan beberapa adegan sticky yang menerima
 * kemajuan 0..1. Posisi diukur sekali; tiap frame hanya menulis transform/opacity.
 */
/**
 * `pin`: kemajuan selama bagian sticky ditahan (0 saat atas bagian di atas layar, 1 saat bawahnya
 * di bawah layar). `pass`: kemajuan selama elemen melintasi layar (0 saat baru muncul di bawah,
 * 1 saat hilang di atas).
 */
export type Scene = {
  el: HTMLElement;
  run: (p: number) => void;
  mode: "pin" | "pass";
  top?: number;
  len?: number;
};

export function startMotion(root: HTMLElement) {
  const scenes: Scene[] = [];
  // Parallax: elemen [data-par="0.12"] bergeser vertikal sebanding posisinya terhadap tengah layar.
  const pars: { el: HTMLElement; k: number; top: number; h: number }[] = [];
  let y = scrollY;
  let vh = innerHeight;
  let dirty = true;
  let raf = 0;

  const measure = () => {
    vh = innerHeight;
    for (const s of scenes) {
      const r = s.el.getBoundingClientRect();
      if (s.mode === "pass") {
        s.top = r.top + scrollY - vh;
        s.len = Math.max(1, r.height + vh);
      } else {
        s.top = r.top + scrollY;
        s.len = Math.max(1, r.height - vh);
      }
    }
    for (const p of pars) {
      const prev = p.el.style.transform;
      p.el.style.transform = "";
      const r = (p.el.parentElement ?? p.el).getBoundingClientRect();
      p.top = r.top + scrollY;
      p.h = r.height;
      p.el.style.transform = prev;
    }
    dirty = true;
  };
  const frame = () => {
    raf = 0;
    if (!dirty) return;
    dirty = false;
    for (const s of scenes) {
      const top = s.top ?? 0;
      const len = s.len ?? 1;
      if (y < top - vh || y > top + len + vh) continue;
      s.run(Math.min(1, Math.max(0, (y - top) / len)));
    }
    for (const p of pars) {
      const c = p.top + p.h / 2 - (y + vh / 2);
      if (Math.abs(c) > vh + p.h) continue;
      const lim = p.h * p.k * 0.9;
      const t = Math.max(-lim, Math.min(lim, -c * p.k));
      p.el.style.transform = `translate3d(0, ${t.toFixed(1)}px, 0) scale(${1 + 2 * p.k})`;
    }
  };
  const kick = () => {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;
  let lenis: Lenis | null = null;
  let lraf = 0;
  if (!touch && !reduce) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", () => {
      y = lenis?.scroll ?? scrollY;
      kick();
    });
    const loop = (t: number) => {
      lenis?.raf(t);
      lraf = requestAnimationFrame(loop);
    };
    lraf = requestAnimationFrame(loop);
  }
  const onScroll = () => {
    if (lenis) return;
    y = scrollY;
    kick();
  };
  let rt = 0;
  const onResize = () => {
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      measure();
      kick();
    }, 120);
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize);
  addEventListener("load", onResize);
  document.fonts?.ready.then(onResize);

  const io = new IntersectionObserver(
    (es) => {
      for (const e of es)
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
    },
    { rootMargin: "0px 0px -10% 0px" },
  );
  for (const el of root.querySelectorAll(".rv")) io.observe(el);
  if (!reduce)
    for (const el of root.querySelectorAll<HTMLElement>("[data-par]"))
      pars.push({ el, k: Number(el.dataset.par) || 0.1, top: 0, h: 0 });
  measure();

  return {
    add(el: HTMLElement, run: (p: number) => void, mode: "pin" | "pass" = "pin") {
      scenes.push({ el, run, mode });
      measure();
      kick();
    },
    lock(on: boolean) {
      if (on) lenis?.stop();
      else lenis?.start();
      document.documentElement.classList.toggle("kv-locked", on);
    },
    measure() {
      measure();
      kick();
    },
    destroy() {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(lraf);
      lenis?.destroy();
      io.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      removeEventListener("load", onResize);
      document.documentElement.classList.remove("kv-locked");
    },
  };
}

export type Motion = ReturnType<typeof startMotion>;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const ease = (t: number) => 1 - (1 - t) ** 3;
