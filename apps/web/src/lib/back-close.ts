import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";

const MARK = "subLayar";

/**
 * Tombol (atau usapan) Kembali di HP menutup layar yang sedang terbuka, bukan meninggalkan halaman:
 * layar-layar di `/scan` dan `/buwuh` hanya keadaan React, jadi tanpa ini isian yang belum disimpan
 * terbuang dan kamera tertutup. Selama terbuka ada satu entri riwayat tambahan untuk halaman yang sama;
 * bila layarnya ditutup lewat tombolnya sendiri, entri itu dibiarkan dan dipakai lagi berikutnya.
 */
export function useBackClose(open: boolean, onBack: () => void) {
  const { history } = useRouter();
  const latest = useRef({ open, onBack });
  latest.current = { open, onBack };

  useEffect(() => {
    if (!open) return;
    hold();
    // Menarik layar ke bawah di Chrome Android memuat ulang halaman dan membuang isiannya.
    const { style } = document.documentElement;
    style.overscrollBehaviorY = "none";
    return () => {
      style.overscrollBehaviorY = "";
    };

    function hold() {
      if (!isHeld(history.location.state)) history.push(history.location.href, { [MARK]: true });
    }
  }, [open, history]);

  useEffect(
    () =>
      history.subscribe(({ action }) => {
        if (action.type !== "BACK" || !latest.current.open) return;
        flushSync(() => latest.current.onBack());
        // Masih ada layar di bawahnya (barang → nama → menu): Kembali berikutnya juga ditahan.
        if (latest.current.open && !isHeld(history.location.state))
          history.push(history.location.href, { [MARK]: true });
      }),
    [history],
  );
}

const isHeld = (state: object) => MARK in state;
