import { Camera } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { useCamera } from "../../lib/scan/camera.js";
import { paintsPreview } from "../../lib/scan/preview.js";
import { RESULT, type ResultKind } from "./result-sheet.js";

/** Gambar kamera di kartu bersudut bulat; garis tepinya berwarna selama hasil scan tampil. */
export function Viewfinder({
  camera,
  disabled,
  result,
  shown,
  children,
}: {
  camera: ReturnType<typeof useCamera>;
  disabled: boolean;
  /** Hasil yang sedang tampil di bawah atau di samping kamera. */
  result?: ResultKind;
  /** Nomor hasil: setiap berganti, kamera berkilat sesaat. */
  shown: number;
  /** Pemberitahuan di atas gambar. */
  children: ReactNode;
}) {
  const running = camera.state === "running";
  const picture = cn(
    "size-full",
    // Kamera depan dicerminkan seperti kaca agar arah gerak tangan tidak terbalik.
    camera.facing === "user" && "-scale-x-100",
    !running && "invisible",
  );
  return (
    <div className="relative size-full overflow-hidden rounded-[2.25rem] bg-[#1d1713] text-white [container-type:size]">
      <video ref={camera.videoRef} playsInline muted className={cn(picture, "object-cover")} />
      {paintsPreview() && (
        <canvas ref={camera.previewRef} aria-hidden className={cn(picture, "absolute inset-0")} />
      )}
      {/* Dua tamu berurutan sama-sama hijau: kilatnya memberi tahu bahwa ini hasil baru. iPhone tidak
          bisa bergetar dari halaman web. */}
      {result && (
        <span
          key={shown}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 animate-[kilat_450ms_ease-out_forwards]",
            RESULT[result].flash,
          )}
        />
      )}
      {running ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="relative size-[min(70cqw,66cqh,27.5rem)] *:absolute *:size-[min(2.75rem,35%)] *:border-white">
            <span className="top-0 left-0 rounded-tl-[1.75rem] border-t-5 border-l-5" />
            <span className="top-0 right-0 rounded-tr-[1.75rem] border-t-5 border-r-5" />
            <span className="bottom-0 left-0 rounded-bl-[1.75rem] border-b-5 border-l-5" />
            <span className="right-0 bottom-0 rounded-br-[1.75rem] border-r-5 border-b-5" />
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6 pt-12 text-center">
          <p className="max-w-xs text-lg text-balance">{camera.error ?? "Kamera belum aktif"}</p>
          <button
            type="button"
            className="press inline-flex min-h-16 items-center gap-2.5 rounded-full bg-white px-7 text-[1.1875rem] font-semibold text-result-ink disabled:opacity-50"
            onClick={() => void camera.start()}
            disabled={camera.state === "starting" || disabled}
          >
            <Camera className="size-5" aria-hidden />
            {camera.state === "starting" ? "Membuka…" : "Aktifkan kamera"}
          </button>
        </div>
      )}
      {result && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute -inset-px rounded-[calc(2.25rem+1px)] border-9",
            RESULT[result].ring,
          )}
        />
      )}
      {children}
    </div>
  );
}
