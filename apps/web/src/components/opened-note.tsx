import { Mail, MailOpen } from "lucide-react";
import { formatDateTime } from "../lib/datetime.js";

/** Baris kecil "Dibuka …" / "Belum dibuka". Kosong bila undangannya belum pernah dikirim. */
export function OpenedNote({ sent, openedAt }: { sent: boolean; openedAt: string | null }) {
  if (!sent && !openedAt) return null;
  const Icon = openedAt ? MailOpen : Mail;
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <Icon className="size-3 shrink-0" aria-hidden />
      {openedAt ? `Dibuka ${formatDateTime(openedAt)}` : "Belum dibuka"}
    </span>
  );
}
