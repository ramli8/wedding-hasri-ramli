import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { PREVIEW_READY, type PreviewMessage } from "../ticket/preview-message.js";

/** Lebar HP yang ditiru pratinjau. */
const PHONE_WIDTH = 390;

/**
 * Undangan seperti di HP tamu, dari isian yang belum disimpan. Halamannya dibuat selebar HP lalu
 * diperkecil sampai pas dengan tempatnya, jadi tata letaknya sama persis dengan yang dilihat tamu.
 */
export function PreviewFrame({
  message,
  className,
}: {
  message: PreviewMessage | null;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  /** Naik setiap halaman pratinjau siap (juga bila dimuat ulang), supaya isinya dikirim lagi. */
  const [readyCount, setReadyCount] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setSize({ width: el.clientWidth, height: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data === PREVIEW_READY) setReadyCount((count) => count + 1);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    if (readyCount === 0 || !message) return;
    frame.current?.contentWindow?.postMessage(message, location.origin);
  }, [message, readyCount]);

  const scale = size.width / PHONE_WIDTH;
  return (
    <div ref={box} className={cn("overflow-hidden bg-primary", className)}>
      {scale > 0 && (
        <iframe
          ref={frame}
          title="Pratinjau undangan"
          src="/admin/pratinjau-undangan"
          className="block origin-top-left border-0"
          style={{
            width: PHONE_WIDTH,
            height: size.height / scale,
            transform: `scale(${scale})`,
          }}
        />
      )}
    </div>
  );
}
