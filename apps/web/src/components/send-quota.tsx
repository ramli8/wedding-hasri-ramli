import { useQuery } from "@tanstack/react-query";
import { WA_DAILY_LIMIT } from "@wedding/shared";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/kit/button";
import { sentTodayQuery } from "../lib/queries.js";

/**
 * Hitungan pesan WhatsApp hari ini untuk akun admin ini. `blocked` = batas aman tercapai dan admin
 * belum memilih tetap mengirim; pilihannya hanya berlaku selama dialognya terbuka.
 */
export function useSendQuota() {
  const query = useQuery(sentTodayQuery);
  const [overridden, setOverridden] = useState(false);
  const reached = query.data !== undefined && query.data >= WA_DAILY_LIMIT;
  return {
    count: query.data,
    reached,
    blocked: reached && !overridden,
    override: () => setOverridden(true),
  };
}

export function SendQuotaNotice({ quota }: { quota: ReturnType<typeof useSendQuota> }) {
  if (quota.count === undefined) return null;
  if (!quota.reached) {
    return (
      <p className="text-sm text-muted-foreground tabular-nums">
        WhatsApp hari ini: {quota.count} dari {WA_DAILY_LIMIT}
      </p>
    );
  }
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
    >
      <p className="flex min-w-0 flex-1 basis-60 items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Sudah {quota.count} pesan WhatsApp hari ini. Lanjutkan besok supaya nomor tidak dianggap
          spam dan diblokir.
        </span>
      </p>
      {quota.blocked && (
        <Button size="sm" variant="outline" onClick={quota.override}>
          Tetap kirim
        </Button>
      )}
    </div>
  );
}
