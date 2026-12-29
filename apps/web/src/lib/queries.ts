import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_THANKS_TEMPLATE, type GroupSide, groupSideLabels } from "@wedding/shared";
import { adminApi, type GuestQuery, type ReceivedGiftFilter } from "./admin-api.js";
import { api } from "./api.js";

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: api.me,
  staleTime: 60_000,
  retry: false,
});

export const seoQuery = queryOptions({
  queryKey: ["seo"],
  queryFn: async () => (await adminApi.seo.get()).seo,
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => (await adminApi.settings.get()).settings,
});

export const eventsQuery = queryOptions({
  queryKey: ["events"],
  queryFn: async () => (await adminApi.events.list()).items,
});

export const groupsQuery = queryOptions({
  queryKey: ["groups"],
  queryFn: async () => (await adminApi.groups.list()).items,
});

export const devicesQuery = queryOptions({
  queryKey: ["devices"],
  queryFn: async () => (await adminApi.devices.list()).items,
  refetchInterval: 10_000,
});

/** Dashboard hari-H: disegarkan tiap 5 detik. */
export const dashboardQuery = queryOptions({
  queryKey: ["checkin", "dashboard"],
  queryFn: adminApi.checkins.dashboard,
  refetchInterval: 5_000,
  retry: false,
});

export const reviewQuery = queryOptions({
  queryKey: ["checkin", "review"],
  queryFn: async () => (await adminApi.checkins.review()).items,
  refetchInterval: 5_000,
  retry: false,
});

export const logQuery = (page: number) =>
  queryOptions({
    queryKey: ["checkin", "log", page],
    queryFn: () => adminApi.checkins.log(page),
    placeholderData: (previous) => previous,
  });

export const guestsQuery = (query: GuestQuery) =>
  queryOptions({
    queryKey: ["guests", query],
    queryFn: () => adminApi.guests.list(query),
    placeholderData: (previous) => previous,
  });

/** Satu tamu, untuk dialog yang tetap terbuka walau tamunya pindah tab setelah diubah. */
export const guestQuery = (id: string) =>
  queryOptions({
    queryKey: ["guests", "one", id],
    queryFn: async () => (await adminApi.guests.get(id)).guest,
  });

/** Pesan WhatsApp hari ini. Kuncinya di bawah "guests" agar ikut segar setiap pesan ditandai. */
export const sentTodayQuery = queryOptions({
  queryKey: ["guests", "sent-today"],
  queryFn: async () => (await adminApi.guests.sentToday()).count,
});

/** Menandai data sebagai usang setelah perubahan. Tamu ikut karena menampilkan kelompok/acara. */
export function useRefresh() {
  const queryClient = useQueryClient();
  return (
    ...keys: (
      | "settings"
      | "booth"
      | "buwuh"
      | "seserahan"
      | "panitia"
      | "rundown"
      | "moodboard"
      | "vip"
      | "layar"
      | "doorprize"
      | "voice"
      | "guest-uploads"
      | "seo"
      | "events"
      | "home"
      | "rsvp"
      | "groups"
      | "guests"
      | "devices"
      | "checkin"
      | "guestbook"
      | "invitation"
      | "received-gifts"
      | "vendors"
    )[]
  ) => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

export const rsvpQuery = (eventId?: string) =>
  queryOptions({
    queryKey: ["rsvp", eventId ?? null],
    queryFn: () => adminApi.rsvps.list(eventId),
    refetchInterval: 15_000,
    retry: false,
  });

export const boothConfigQuery = queryOptions({
  queryKey: ["booth", "config"],
  queryFn: () => adminApi.booth.config(),
});

export const boothPhotosQuery = (page: number) =>
  queryOptions({
    queryKey: ["booth", "photos", page],
    queryFn: () => adminApi.booth.photos(page),
    placeholderData: (previous) => previous,
    // Foto masuk dari booth selama acara berlangsung.
    refetchInterval: 30_000,
  });

export const guestbookQuery = (query: { page: number; hidden?: boolean; q?: string }) =>
  queryOptions({
    queryKey: ["guestbook", query],
    queryFn: () => adminApi.guestbook.list(query),
    placeholderData: (previous) => previous,
  });

export const coupleQuery = queryOptions({
  queryKey: ["invitation", "couple"],
  queryFn: async () => (await adminApi.invitation.couple()).couple,
});

export const storyQuery = queryOptions({
  queryKey: ["invitation", "story"],
  queryFn: async () => (await adminApi.invitation.story()).items,
});

export const galleryQuery = queryOptions({
  queryKey: ["invitation", "gallery"],
  queryFn: async () => (await adminApi.invitation.gallery()).items,
});

export const giftsQuery = queryOptions({
  queryKey: ["invitation", "gifts"],
  queryFn: async () => (await adminApi.invitation.gifts()).items,
});

export const faqsQuery = queryOptions({
  queryKey: ["invitation", "faqs"],
  queryFn: async () => (await adminApi.invitation.faqs()).items,
});

export const wishesQuery = queryOptions({
  queryKey: ["invitation", "wishes"],
  queryFn: async () => (await adminApi.invitation.wishes()).items,
});

export const layoutQuery = queryOptions({
  queryKey: ["invitation", "layout"],
  queryFn: () => adminApi.invitation.layout(),
});

/** Isi pesan terima kasih yang tersimpan; bawaan bila belum diubah. */
export const thanksTemplateQuery = queryOptions({
  queryKey: ["received-gifts", "thanks-template"],
  queryFn: async () =>
    (await adminApi.receivedGifts.thanksTemplate()).body ?? DEFAULT_THANKS_TEMPLATE,
});

export const receivedGiftsQuery = (query: ReceivedGiftFilter) =>
  queryOptions({
    queryKey: ["received-gifts", query],
    queryFn: () => adminApi.receivedGifts.list(query),
    placeholderData: (previous) => previous,
  });

export const vendorsQuery = queryOptions({
  queryKey: ["vendors"],
  queryFn: () => adminApi.vendors.overview(),
});

export const homeQuery = queryOptions({
  queryKey: ["home"],
  queryFn: () => adminApi.home(),
  refetchInterval: 30_000,
  retry: false,
});

export const buwuhQuery = queryOptions({
  queryKey: ["buwuh", "list"],
  queryFn: () => adminApi.buwuh.list(),
  // Catatan masuk dari HP meja selama acara berlangsung.
  refetchInterval: 20_000,
});

export const buwuhCatalogQuery = queryOptions({
  queryKey: ["buwuh", "catalog"],
  queryFn: () => adminApi.buwuh.catalog(),
});

export const buwuhAddressesQuery = queryOptions({
  queryKey: ["buwuh", "addresses"],
  queryFn: () => adminApi.buwuh.addresses(),
});

export const seserahanQuery = queryOptions({
  queryKey: ["seserahan"],
  queryFn: () => adminApi.seserahan.list(),
});

export const panitiaQuery = queryOptions({
  queryKey: ["panitia"],
  queryFn: () => adminApi.panitia.get(),
  // Panitia mencentang tugas dari HP mereka.
  refetchInterval: 30_000,
});

export const rundownQuery = queryOptions({
  queryKey: ["rundown"],
  queryFn: () => adminApi.rundown.get(),
});

export const moodboardQuery = queryOptions({
  queryKey: ["moodboard"],
  queryFn: () => adminApi.moodboard.get(),
});

export const vipQuery = queryOptions({
  queryKey: ["vip"],
  queryFn: () => adminApi.vip.get(),
  // Pemberitahuan tamu VIP datang di semua halaman admin; jarang dicek bila belum ada tamu VIP.
  refetchInterval: (query) => (query.state.data?.vipCount ? 10_000 : 60_000),
});

export const layarQuery = queryOptions({
  queryKey: ["layar"],
  queryFn: () => adminApi.layar.getPortions(),
});

export const doorprizeQuery = queryOptions({
  queryKey: ["doorprize"],
  queryFn: () => adminApi.doorprize.list(),
  // Tamu terus masuk selama acara; jumlah peserta undian ikut bertambah.
  refetchInterval: 30_000,
});

export const guestUploadsQuery = (page: number) =>
  queryOptions({
    queryKey: ["guest-uploads", page],
    queryFn: () => adminApi.guestUploads.list(page),
    placeholderData: (previous) => previous,
    // Foto masuk selama acara berlangsung.
    refetchInterval: 30_000,
  });

export const voiceQuery = queryOptions({
  queryKey: ["voice"],
  queryFn: () => adminApi.voice.list(),
});

/** Label pihak (Hasri / Ramli / Bersama) dari nama panggilan di profil mempelai. */
export function useSideLabels(): Record<GroupSide, string> {
  const couple = useQuery(coupleQuery);
  return groupSideLabels(couple.data);
}
