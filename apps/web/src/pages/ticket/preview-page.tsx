import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { mainEvent, type TicketResponse } from "@wedding/shared";
import { useEffect, useRef, useState } from "react";
import { Isi } from "./invitation-page.js";
import { PREVIEW_READY, type PreviewMessage, type PreviewTarget } from "./preview-message.js";
import { claimsQuery, DataCtx, giftsQuery, toUndangan } from "./undangan/data.js";
import { uploadsKey } from "./undangan/foto-tamu.js";
import { ticketQuery } from "./undangan/rsvp.js";
import "./undangan/undangan.css";

/** Memuat huruf O yang tidak ada di abjad kode tamu, jadi tidak pernah sama dengan tamu sungguhan. */
const SAMPLE_CODE = "CONTOH";
/** Data contoh dianggap baru selama pratinjau terbuka, sehingga tidak pernah diminta ke server. */
const NEVER_STALE = { updatedAt: Date.now() + 365 * 24 * 60 * 60 * 1000 };

/** Bagian yang dituju di halaman; `usai` menggantikan Konfirmasi kehadiran di tempat yang sama. */
const elementId = (target: PreviewTarget) =>
  target === "usai" ? "rsvp" : target === "penutup-usai" ? "penutup" : target;

function sampleTicket({ events }: PreviewMessage["invitation"]): TicketResponse {
  const main = mainEvent(events);
  return {
    guest: { code: SAMPLE_CODE, displayName: "Nama tamu", isRombongan: false, groupName: null },
    couple: null,
    events: events.map((event) => ({
      ...event,
      checkinEnabled: event.id === main?.id,
      hasRsvp: event.id === main?.id,
      session: null,
      rsvp: null,
    })),
  };
}

/**
 * Pratinjau di halaman Isi undangan (`/admin/pratinjau-undangan`, di dalam iframe): undangan seperti
 * yang dilihat tamu, dari isian yang belum disimpan. Isinya datang lewat postMessage dari halaman
 * admin di alamat yang sama. Tombol-tombolnya mati, jadi tidak ada yang terkirim ke server.
 */
export function PreviewInvitationPage() {
  const [message, setMessage] = useState<PreviewMessage | null>(null);
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const embedded = window.parent !== window;

  useEffect(() => {
    if (!embedded) return;
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data?.type === "isi-undangan") setMessage(event.data as PreviewMessage);
    };
    window.addEventListener("message", receive);
    window.parent.postMessage(PREVIEW_READY, location.origin);
    return () => window.removeEventListener("message", receive);
  }, [embedded]);

  const target = message?.target;
  useScrollTo(target);

  if (!embedded) return <Navigate to="/" replace />;
  if (!message || !target) return <main className="und" aria-busy="true" />;

  client.setQueryData(
    ticketQuery(SAMPLE_CODE).queryKey,
    sampleTicket(message.invitation),
    NEVER_STALE,
  );
  client.setQueryData(giftsQuery(SAMPLE_CODE).queryKey, message.gifts, NEVER_STALE);
  client.setQueryData(claimsQuery(SAMPLE_CODE).queryKey, { claims: [] }, NEVER_STALE);
  client.setQueryData(uploadsKey(SAMPLE_CODE), { items: [], remaining: 20 }, NEVER_STALE);

  const over = target === "usai" || target === "penutup-usai";
  return (
    <QueryClientProvider client={client}>
      <DataCtx.Provider value={{ ...toUndangan(message.invitation), mulai: true, usai: over }}>
        {/* `key`: sampul muncul lagi setiap bagian Sampul dibuka. */}
        <Isi
          key={target === "sampul" ? "sampul" : "isi"}
          contoh={{ kode: SAMPLE_CODE, sampul: target === "sampul" }}
        />
      </DataCtx.Provider>
    </QueryClientProvider>
  );
}

/**
 * Menggulir ke bagian yang sedang diubah. Diulang beberapa kali karena foto di atasnya masih
 * dimuat dan menggeser halaman; berhenti begitu admin menggulir sendiri.
 */
function useScrollTo(target: PreviewTarget | undefined) {
  const first = useRef(true);
  useEffect(() => {
    if (!target || target === "sampul") return;
    const go = () => {
      const el = document.getElementById(elementId(target));
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY });
    };
    const timers = [0, 250, 700, 1500, first.current ? 3000 : 1500].map((ms) => setTimeout(go, ms));
    first.current = false;
    const stop = () => timers.forEach(clearTimeout);
    window.addEventListener("wheel", stop, { passive: true, once: true });
    window.addEventListener("touchstart", stop, { passive: true, once: true });
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
    };
  }, [target]);
}
