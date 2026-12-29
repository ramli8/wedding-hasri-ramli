import { useBlocker } from "@tanstack/react-router";
import { useEffect, useId } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DIALOG_TITLE } from "./dialog";

/** Formulir di halaman (bukan dialog) yang isiannya berubah dan belum disimpan. */
const unsaved = new Set<string>();

/** Ada isian halaman yang belum disimpan? Dipakai dialog Keluar. */
export const hasUnsaved = () => unsaved.size > 0;

/**
 * Menandai formulir halaman yang isiannya belum disimpan. Selama `dirty`, pindah halaman, tombol
 * Kembali, dan menutup tab ditanyakan dulu oleh `UnsavedGuard`. Formulir di dalam `Dialog` tidak
 * memakai ini: dialognya sudah menjaga isiannya sendiri.
 */
export function useUnsaved(dirty: boolean) {
  const id = useId();
  useEffect(() => {
    if (!dirty) return;
    unsaved.add(id);
    return () => {
      unsaved.delete(id);
    };
  }, [id, dirty]);
}

/** Semua bagian Isi undangan berbagi satu draf, jadi berpindah di antaranya tidak membuang apa pun. */
const inEditor = (pathname: string) => /^\/admin\/undangan(\/|$)/.test(pathname);

/** Dipasang sekali di AppLayout. */
export function UnsavedGuard() {
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) =>
      hasUnsaved() && !(inEditor(current.pathname) && inEditor(next.pathname)),
    enableBeforeUnload: hasUnsaved,
    withResolver: true,
  });

  return (
    <AlertDialog
      open={blocker.status === "blocked"}
      onOpenChange={(open) => !open && blocker.reset?.()}
    >
      <AlertDialogContent>
        <AlertDialogHeader className="text-start">
          <AlertDialogTitle className={DIALOG_TITLE}>Buang perubahan?</AlertDialogTitle>
          <AlertDialogDescription>
            Isian di halaman ini belum disimpan dan akan hilang bila ditinggalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Lanjut mengisi</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={() => blocker.proceed?.()}
          >
            Buang
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
