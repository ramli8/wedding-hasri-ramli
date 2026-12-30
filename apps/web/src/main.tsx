import "./lib/zod-config.js";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "./components/kit/toast.js";
import { adminApi } from "./lib/admin-api.js";
import { ApiError } from "./lib/api.js";
import { startPwa } from "./lib/pwa.js";
import { meQuery } from "./lib/queries.js";
import { undoIdsOf } from "./lib/undo.js";
import { router } from "./router.js";
import "./styles.css";

/**
 * Sesi admin habis atau dicabut (mis. kata sandi diganti di perangkat lain): kembali ke halaman
 * masuk. Tanpa ini `me` yang tersimpan di cache membuat halaman admin tetap terbuka dan setiap
 * permintaan hanya menampilkan galat 401. Salah sandi saat masuk (INVALID_CREDENTIALS) bukan sesi habis.
 */
function onUnauthenticated(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 401) return;
  if (error.code === "INVALID_CREDENTIALS") return;
  const path = window.location.pathname;
  if (!path.startsWith("/admin") || path === "/admin/masuk") return;
  queryClient.setQueryData(meQuery.queryKey, null);
  // Sesi sudah habis, isian halaman tidak bisa disimpan lagi: jangan tertahan penjaganya.
  void router.navigate({ to: "/admin/masuk", ignoreBlocker: true });
}

/** Tombol "Urungkan" di notifikasi hapus. Semua data dimuat ulang karena anaknya ikut kembali. */
async function undo(ids: string[]) {
  const results = await Promise.allSettled(ids.map(adminApi.undo));
  await queryClient.invalidateQueries();
  const failed = results.find((result) => result.status === "rejected");
  if (!failed) return toast("Dikembalikan");
  const { reason } = failed;
  toast(reason instanceof Error ? reason.message : "Gagal mengurungkan", {
    tone: "error",
    ms: 6_000,
  });
}

// Setiap mutasi yang berhasil menampilkan notifikasi (Toaster di AppLayout). Isinya aksi yang terjadi,
// lewat `meta: { toast: "Tamu dihapus" }`; tanpa meta tertulis "Tersimpan", `false` mematikannya. Jawaban hapus membawa `undoId`,
// yang memunculkan tombol "Urungkan".
const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Galat 4xx (tidak ditemukan, sesi habis, data tidak valid) tidak akan sembuh dengan mengulang.
      retry: (failures, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 3,
    },
  },
  queryCache: new QueryCache({ onError: onUnauthenticated }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      onUnauthenticated(error);
      // Aksi satu ketukan tanpa formulir (`meta: { errorToast: true }`): tidak ada tempat lain yang
      // menyebut kegagalannya, dan di HP rincian menutupi isi halaman.
      if (mutation.meta?.errorToast) toast(error.message, { tone: "error", ms: 6_000 });
    },
    onSuccess: (data, _variables, _context, mutation) => {
      const message = mutation.meta?.toast;
      if (message === false) return;
      const undoIds = undoIdsOf(data);
      toast(typeof message === "string" ? message : "Tersimpan", {
        onUndo: undoIds.length > 0 ? () => void undo(undoIds) : undefined,
      });
    },
  }),
});

startPwa(window.location.pathname);
// Dari undangan pindah ke halaman petugas atau admin tanpa memuat ulang.
router.subscribe("onResolved", ({ toLocation }) => startPwa(toLocation.pathname));

const root = document.getElementById("root");
if (!root) throw new Error("elemen #root tidak ditemukan");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} context={{ queryClient }} />
    </QueryClientProvider>
  </StrictMode>,
);
