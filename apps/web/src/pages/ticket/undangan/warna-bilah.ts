import { useEffect } from "react";
import { WARNA } from "./warna.js";

/** Bilah alamat HP mengikuti warna halaman tamu; nilai semula dipulihkan untuk panel admin. */
export function useWarnaBilah() {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const semula = meta.content;
    meta.content = WARNA.bg;
    return () => {
      meta.content = semula;
    };
  }, []);
}
