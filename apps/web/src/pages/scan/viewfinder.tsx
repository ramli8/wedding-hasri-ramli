import { Camera, Flashlight } from "lucide-react";
import { BigButton } from "@/components/device/controls";
import { cn } from "@/lib/utils";
import type { useCamera } from "../../lib/scan/camera.js";
import { SCAN_STATUS, type ScanStatus } from "./status-band.js";

/** Gambar kamera sepenuh tempatnya, dengan jumlah tamu masuk di pojok dan senter bila ada. */
export function Viewfinder({
  camera,
  disabled,
  checkedIn,
  guestCount,
  result,
  shown,
}: {
  camera: ReturnType<typeof useCamera>;
  disabled: boolean;
  checkedIn: number;
  guestCount: number;
  /** Hasil yang sedang tampil di bawah atau di samping kamera. */
  result?: ScanStatus;
  /** Nomor hasil: setiap berganti, kamera berkilat sesaat. */
  shown: number;
}) {
  const running = camera.state === "running";
  return (
    <div className="relative size-full overflow-hidden bg-[#1d1510] text-white [container-type:size]">
      <video
        ref={camera.videoRef}
        playsInline
        muted
        // Kamera depan dicerminkan seperti kaca agar arah gerak tangan tidak terbalik.
        className={cn(
          "size-full object-cover",
          camera.facing === "user" && "-scale-x-100",
          !running && "invisible",
        )}
      />
      {/* Dua tamu berurutan sama-sama hijau: kilatnya memberi tahu bahwa ini hasil baru. iPhone tidak
          bisa bergetar dari halaman web. */}
      {result && (
        <span
          key={shown}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 animate-[kilat_450ms_ease-out_forwards]",
            SCAN_STATUS[result].band,
          )}
        />
      )}
      {running ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          <div
            className={cn(
              "relative size-[min(72cqw,76cqh,24rem)] *:absolute *:size-11",
              result
                ? `[--tebal:9px] ${SCAN_STATUS[result].corner}`
                : "[--tebal:5px] *:border-white",
            )}
          >
            <span className="top-0 left-0 rounded-tl-[28px] border-t-(length:--tebal) border-l-(length:--tebal)" />
            <span className="top-0 right-0 rounded-tr-[28px] border-t-(length:--tebal) border-r-(length:--tebal)" />
            <span className="bottom-0 left-0 rounded-bl-[28px] border-b-(length:--tebal) border-l-(length:--tebal)" />
            <span className="right-0 bottom-0 rounded-br-[28px] border-r-(length:--tebal) border-b-(length:--tebal)" />
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 pt-12 text-center">
          <p className="max-w-xs text-base text-balance">{camera.error ?? "Kamera belum aktif"}</p>
          <BigButton
            className="bg-white text-[#2e2018] active:bg-white/85"
            onClick={() => void camera.start()}
            disabled={camera.state === "starting" || disabled}
          >
            <Camera className="size-5" aria-hidden />
            {camera.state === "starting" ? "Membuka…" : "Aktifkan kamera"}
          </BigButton>
        </div>
      )}

      <p
        className={cn(
          "absolute top-3 left-3 rounded-xl bg-[#140d08]/65 px-3.5 py-2 text-base font-medium tabular-nums",
          // Di HP kameranya mengecil saat ada hasil, dan angkanya menutupi sudut bingkai.
          result && "max-md:hidden short:hidden",
        )}
      >
        <b className="font-bold">{checkedIn}</b> dari {guestCount} tamu masuk
      </p>
      {running && camera.torch.supported && (
        <button
          type="button"
          onClick={() => void camera.toggleTorch()}
          aria-pressed={camera.torch.on}
          aria-label="Senter"
          className={cn(
            "press absolute top-3 right-3 grid size-12 place-items-center rounded-[14px]",
            camera.torch.on ? "bg-white text-[#2e2018]" : "bg-[#140d08]/65",
          )}
        >
          <Flashlight className="size-6" aria-hidden />
        </button>
      )}
    </div>
  );
}
