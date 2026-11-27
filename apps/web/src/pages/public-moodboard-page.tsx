import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { Loader2, Printer } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { MoodboardView } from "@/components/moodboard/moodboard-view";
import { ThemeProvider } from "@/context/theme-provider";
import { useDocumentTitle } from "@/lib/document-title";
import { publicApi } from "../lib/public-api.js";

/**
 * Moodboard baca-saja untuk vendor (tautan dari admin, tanpa login): satu halaman panjang yang
 * tinggal digulir, enak dibuka di HP saat hari-H dan bisa dicetak.
 */
export function PublicMoodboardPage() {
  useDocumentTitle("Moodboard");
  const { token } = useParams({ from: "/moodboard/$token" });
  const query = useQuery({
    queryKey: ["public-moodboard", token],
    queryFn: () => publicApi.moodboard(token),
    retry: false,
  });

  return (
    <ThemeProvider>
      <main className="min-h-svh bg-background pb-16">
        {query.isPending && (
          <p className="flex items-center gap-2 p-6 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Memuat…
          </p>
        )}
        {query.isError && (
          <div className="mx-auto max-w-3xl p-4">
            <Alert tone="error">{query.error.message}</Alert>
          </div>
        )}
        {query.data && (
          <div className="px-4 pt-[env(safe-area-inset-top)]">
            <MoodboardView board={query.data} />
            <div className="mx-auto mt-10 flex max-w-3xl justify-center print:hidden">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer aria-hidden />
                Cetak / simpan PDF
              </Button>
            </div>
          </div>
        )}
      </main>
    </ThemeProvider>
  );
}
