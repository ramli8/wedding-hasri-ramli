import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Logo dari Pengaturan → Situs (tanpa logo: ikon bawaan aplikasi). Ukuran dan sudutnya dari
 * `className`. Saat offline gambarnya bisa tidak termuat; tulisan "H&R" menggantikannya.
 */
export function SiteLogo({
  className,
  version,
}: {
  className?: string;
  /** Id logo saat ini, supaya logo yang baru diganti tidak tertahan cache peramban satu jam. */
  version?: string;
}) {
  const src = `/site-icon/icon-192.png${version ? `?v=${version}` : ""}`;
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === src) {
    return (
      <span
        className={cn(
          "grid shrink-0 place-items-center bg-primary font-bold text-primary-foreground",
          className,
        )}
      >
        H&amp;R
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      onError={() => setFailed(src)}
      className={cn("shrink-0 object-cover", className)}
    />
  );
}
