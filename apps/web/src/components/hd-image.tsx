import type { MediaRef } from "@wedding/shared";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Foto HD yang terasa cepat: `thumb` (beberapa KB) tampil buram lebih dulu, lalu `large` asli
 * memudar masuk setelah selesai diunduh. Resolusi foto tidak pernah diturunkan.
 */
export function HdImage({
  media,
  className,
  eager,
}: {
  media: MediaRef;
  className?: string;
  eager?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // Foto yang sudah ada di cache bisa selesai sebelum onLoad terpasang. Pemanggil memberi `key`
  // per foto, jadi ganti foto = komponen baru.
  useEffect(() => {
    setLoaded(!!ref.current?.complete && ref.current.naturalWidth > 0);
  }, []);
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {!loaded && (
        <img
          src={media.thumb}
          alt=""
          aria-hidden
          className="absolute inset-0 size-full scale-110 object-cover blur-md"
        />
      )}
      <img
        ref={ref}
        src={media.large}
        alt=""
        width={media.width}
        height={media.height}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={cn(
          "relative size-full object-cover transition-opacity duration-500",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}
