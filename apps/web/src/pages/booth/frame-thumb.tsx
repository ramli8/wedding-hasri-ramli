import { BOOTH_FRAME_LABELS, type BoothEvent, type BoothFrame } from "@wedding/shared";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import {
  drawFrame,
  FRAME_SPECS,
  frameText,
  loadFrameAssets,
  PHOTO_SIZE,
} from "../../lib/booth/frames.js";
import { WARNA } from "../ticket/undangan/warna.js";

/** Contoh id foto untuk QR pratinjau; QR asli berbeda di setiap foto. */
export const SAMPLE_PHOTO_ID = "0190f4c2-6b1e-7a3c-9d2e-1f2a3b4c5d6e";
const SAMPLE_PHOTO_LINK = `https://hasriramli.com/foto/${SAMPLE_PHOTO_ID}`;

const THUMB = { width: PHOTO_SIZE.width / 3, height: PHOTO_SIZE.height / 3 };

/**
 * Pratinjau bingkai: jendela foto diisi warna polos bertuliskan "Foto tamu". Dipakai di layar booth
 * (pilihan bingkai) dan di admin.
 */
export function FrameThumb({
  frame,
  event,
  qr = SAMPLE_PHOTO_LINK,
  className,
}: {
  frame: BoothFrame;
  event: BoothEvent | null | undefined;
  qr?: string | null;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    void loadFrameAssets().then(() => {
      const thumb = ref.current?.getContext("2d");
      const full = document.createElement("canvas");
      full.width = PHOTO_SIZE.width;
      full.height = PHOTO_SIZE.height;
      const ctx = full.getContext("2d");
      if (cancelled || !thumb || !ctx) return;
      const { x, y, w, h } = FRAME_SPECS[frame].window;
      ctx.fillStyle = WARNA.diBg.mute;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = WARNA.mute;
      ctx.font = '400 52px "Albert Sans Variable", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Foto tamu", x + w / 2, y + h / 2);
      // Bingkai digambar di canvas lain lalu ditumpuk, agar jendela transparannya tidak menghapus
      // kotak polos di bawahnya.
      const overlay = document.createElement("canvas");
      overlay.width = PHOTO_SIZE.width;
      overlay.height = PHOTO_SIZE.height;
      const overlayCtx = overlay.getContext("2d");
      if (!overlayCtx) return;
      drawFrame(overlayCtx, frame, frameText(event), qr);
      ctx.drawImage(overlay, 0, 0);
      // Diperkecil di sini, bukan oleh CSS, supaya huruf tipisnya tidak bergerigi.
      thumb.imageSmoothingQuality = "high";
      thumb.drawImage(full, 0, 0, THUMB.width, THUMB.height);
    });
    return () => {
      cancelled = true;
    };
  }, [frame, event, qr]);
  return (
    <canvas
      ref={ref}
      width={THUMB.width}
      height={THUMB.height}
      className={cn("aspect-[3/2] w-full rounded-md border bg-[#512f22]", className)}
      role="img"
      aria-label={`Pratinjau bingkai ${BOOTH_FRAME_LABELS[frame]}`}
    />
  );
}
