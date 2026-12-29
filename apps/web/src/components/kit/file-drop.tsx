import { type DragEvent, useEffect, useRef, useState } from "react";

const hasFiles = (event: { dataTransfer: DataTransfer | null }) =>
  event.dataTransfer?.types.includes("Files") ?? false;

/** Cocok dengan atribut `accept` sebuah <input type="file">: "image/*", "image/png", ".xlsx". */
export function matchesAccept(file: { name: string; type: string }, accept: string): boolean {
  return accept
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule);
      if (rule.endsWith("/*")) return file.type.startsWith(rule.slice(0, -1));
      return file.type === rule;
    });
}

/**
 * Menjadikan sebuah elemen tempat menjatuhkan berkas dari komputer: pasang `drop` pada elemennya
 * dan pakai `over` untuk menyorotnya selama berkas berada di atasnya. Berkas yang jenisnya tidak
 * cocok dengan `accept` dilaporkan lewat `onReject`.
 */
export function useFileDrop({
  accept,
  multiple,
  disabled,
  onFiles,
  onReject,
}: {
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  onReject?: (file: File) => void;
}) {
  const [over, setOver] = useState(false);
  // dragenter dan dragleave juga datang dari anak-anak elemennya.
  const depth = useRef(0);
  const active = (event: DragEvent) => !disabled && hasFiles(event);

  const drop = {
    onDragEnter: (event: DragEvent) => {
      if (!active(event)) return;
      event.preventDefault();
      depth.current += 1;
      setOver(true);
    },
    onDragOver: (event: DragEvent) => {
      if (!active(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: (event: DragEvent) => {
      if (!active(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setOver(false);
    },
    onDrop: (event: DragEvent) => {
      if (!active(event)) return;
      event.preventDefault();
      depth.current = 0;
      setOver(false);
      const files = [...event.dataTransfer.files];
      const wrong = files.find((file) => !matchesAccept(file, accept));
      const good = files.filter((file) => matchesAccept(file, accept));
      if (wrong) onReject?.(wrong);
      if (good.length > 0) onFiles(multiple ? good : good.slice(0, 1));
    },
  };
  return { over, drop };
}

/**
 * Berkas yang dijatuhkan di luar tempatnya dibuka peramban dan menggantikan halaman admin, berikut
 * isian yang belum disimpan. Dipasang sekali di AppLayout untuk mencegahnya.
 */
export function useFileDropGuard() {
  useEffect(() => {
    const guard = (event: globalThis.DragEvent) => {
      if (!hasFiles(event) || event.defaultPrevented) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", guard);
    window.addEventListener("drop", guard);
    return () => {
      window.removeEventListener("dragover", guard);
      window.removeEventListener("drop", guard);
    };
  }, []);
}
