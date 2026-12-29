import { useEffect, useState } from "react";

/**
 * Tinggi keyboard layar dan tinggi area yang masih terlihat. Chrome Android dan Safari iOS tidak
 * mengecilkan layar saat keyboard muncul, jadi isi di dasar layar tertutup keyboard; dengan
 * visualViewport isi itu bisa diangkat tepat ke atasnya.
 */
export function useKeyboardInset() {
  const [state, setState] = useState({ inset: 0, height: 0 });
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () =>
      setState({
        inset: Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)),
        height: vv.height,
      });
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return state;
}
