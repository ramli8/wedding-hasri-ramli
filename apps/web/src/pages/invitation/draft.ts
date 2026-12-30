import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  COUPLE_ROLE_LABEL,
  type CoupleProfile,
  type CoupleRole,
  type Extras,
  type GiftsResponse,
  INVITATION_TEXT_DEFAULTS,
  INVITATION_TEXT_KEYS,
  type InvitationResponse,
  type InvitationTextKey,
  type InvitationTexts,
  type MediaRef,
  resolveInvitationTexts,
} from "@wedding/shared";
import { useState } from "react";
import { adminApi } from "../../lib/admin-api.js";
import {
  coupleQuery,
  faqsQuery,
  galleryQuery,
  giftsQuery,
  layoutQuery,
  storyQuery,
  wishesQuery,
} from "../../lib/queries.js";
import { invitationQuery } from "../ticket/undangan/data.js";
import type { InvitationSection } from "./sections.js";

export type ProfileValues = {
  fullName: string;
  nickname: string;
  parents: string;
  instagram: string;
  photo: MediaRef | null;
};
export type ExtrasValues = {
  storyInstagram: string;
  giftAddressName: string;
  giftAddress: string;
  openingPhoto: MediaRef | null;
  closingPhoto: MediaRef | null;
  storyIgPhoto: MediaRef | null;
};
export type DraftValues = {
  bride: ProfileValues;
  groom: ProfileValues;
  cover: { photo: MediaRef | null };
  extras: ExtrasValues;
  texts: InvitationTexts;
};
type Piece = keyof DraftValues;
type CoupleData = Awaited<ReturnType<typeof adminApi.invitation.couple>>["couple"];
type LayoutData = Awaited<ReturnType<typeof adminApi.invitation.layout>>;
export type Edits = { [P in Piece]?: Partial<DraftValues[P]> };

const PIECES: Piece[] = ["bride", "groom", "cover", "extras", "texts"];

const profileValues = (profile: CoupleProfile | null): ProfileValues => ({
  fullName: profile?.fullName ?? "",
  nickname: profile?.nickname ?? "",
  parents: profile?.parents ?? "",
  instagram: profile?.instagram ?? "",
  photo: profile?.photo ?? null,
});
const extrasValues = (extras: Extras): ExtrasValues => ({
  ...extras,
  storyInstagram: extras.storyInstagram ?? "",
  giftAddressName: extras.giftAddressName ?? "",
  giftAddress: extras.giftAddress ?? "",
});

const same = (a: unknown, b: unknown): boolean =>
  a === b ||
  (typeof a === "object" &&
    typeof b === "object" &&
    a !== null &&
    b !== null &&
    (a as MediaRef).id === (b as MediaRef).id);

/** Isian yang tersimpan di server, dalam bentuk formulir. */
const savedValues = (couple: CoupleData, layout: LayoutData): DraftValues => ({
  bride: profileValues(couple.bride),
  groom: profileValues(couple.groom),
  cover: { photo: layout.cover.photo },
  extras: extrasValues(layout.extras),
  texts: resolveInvitationTexts(layout.texts),
});

/** Yang tersimpan ditimpa isian yang diubah. */
export const withEdits = (saved: DraftValues, edits: Edits): DraftValues => ({
  bride: { ...saved.bride, ...edits.bride },
  groom: { ...saved.groom, ...edits.groom },
  cover: { ...saved.cover, ...edits.cover },
  extras: { ...saved.extras, ...edits.extras },
  texts: { ...saved.texts, ...edits.texts },
});

/** Bagian yang isiannya berbeda dari yang tersimpan. */
export function changedPieces(saved: DraftValues, edits: Edits): Piece[] {
  return PIECES.filter((piece) => {
    const before = saved[piece] as Record<string, unknown>;
    return Object.entries(edits[piece] ?? {}).some(([key, value]) => !same(value, before[key]));
  });
}

/** Isian yang sudah terkirim dibuang; yang diketik lagi selama menyimpan tetap menjadi draf. */
export function withoutSaved(edits: Edits, sent: Edits): Edits {
  const rest: Record<string, object> = {};
  for (const piece of PIECES) {
    const before = (sent[piece] ?? {}) as Record<string, unknown>;
    const left = Object.entries(edits[piece] ?? {}).filter(
      ([key, value]) => !(key in before && same(value, before[key])),
    );
    if (left.length > 0) rest[piece] = Object.fromEntries(left);
  }
  return rest as Edits;
}

/** Hanya teks yang berbeda dari bawaan yang disimpan; dikosongkan berarti kembali ke bawaan. */
export function customTexts(texts: InvitationTexts): Record<string, string> {
  return Object.fromEntries(
    INVITATION_TEXT_KEYS.filter((key) => {
      const text = texts[key].trim();
      return text !== "" && text !== INVITATION_TEXT_DEFAULTS[key];
    }).map((key) => [key, texts[key]]),
  );
}

/** Galat simpan beserta tempat isiannya, supaya halaman bisa membuka bagian itu. */
export class DraftError extends Error {
  constructor(
    message: string,
    readonly section: InvitationSection,
    readonly role?: CoupleRole,
  ) {
    super(message);
  }
}

const errorAt = (piece: Piece, changed: Edits): [InvitationSection, CoupleRole?] => {
  if (piece === "bride" || piece === "groom") return ["mempelai", piece];
  if (piece !== "extras") return ["sampul"];
  const keys = Object.keys(changed.extras ?? {});
  if (keys.includes("storyInstagram")) return ["cerita"];
  return keys.some((key) => key.startsWith("gift")) ? ["kasih"] : ["sampul"];
};

async function savePiece(piece: Piece, values: DraftValues) {
  if (piece === "bride" || piece === "groom") {
    const { photo, ...profile } = values[piece];
    return adminApi.invitation.saveCouple(piece, { ...profile, photoMediaId: photo?.id ?? null });
  }
  if (piece === "cover")
    return adminApi.invitation.saveCover({ photoMediaId: values.cover.photo?.id ?? null });
  if (piece === "texts") return adminApi.invitation.saveTexts(customTexts(values.texts));
  const { openingPhoto, closingPhoto, storyIgPhoto, ...extras } = values.extras;
  return adminApi.invitation.saveExtras({
    ...extras,
    openingPhotoMediaId: openingPhoto?.id ?? null,
    closingPhotoMediaId: closingPhoto?.id ?? null,
    storyIgPhotoMediaId: storyIgPhoto?.id ?? null,
  });
}

/** Profil untuk pratinjau: null bila belum diisi sama sekali, seperti di undangan. */
function previewProfile(
  role: CoupleRole,
  values: ProfileValues,
  fallback: string | undefined,
): CoupleProfile | null {
  const { fullName, nickname, parents, instagram, photo } = values;
  if (!fullName && !nickname && !parents && !instagram && !photo) return null;
  return {
    role,
    fullName: fullName.trim() || fallback || COUPLE_ROLE_LABEL[role],
    nickname: nickname.trim() || null,
    parents: parents.trim() || null,
    instagram: instagram.trim() || null,
    photo,
  };
}

/**
 * Isi undangan yang sedang diubah: data tersimpan ditimpa isian yang belum disimpan. Dipegang satu
 * tempat untuk semua bagian, sehingga berpindah bagian tidak membuang isian dan satu tombol Simpan
 * menyimpan semuanya. Butir daftar (cerita, foto, rekening, kado, pertanyaan) tersimpan sendiri
 * lewat dialognya.
 */
export function useInvitationDraft() {
  const queryClient = useQueryClient();
  const base = useQuery(invitationQuery);
  const couple = useQuery(coupleQuery);
  const layout = useQuery(layoutQuery);
  const story = useQuery(storyQuery);
  const gallery = useQuery(galleryQuery);
  const faqs = useQuery(faqsQuery);
  const gifts = useQuery(giftsQuery);
  const wishes = useQuery(wishesQuery);
  const [edits, setEdits] = useState<Edits>({});

  const loaded = [base, couple, layout, story, gallery, faqs, gifts, wishes];
  // Gagal menyegarkan (sinyal putus, server dimulai ulang) tidak menutup isian yang sedang diketik.
  const error = loaded.find((query) => query.isError && query.data === undefined)?.error ?? null;

  const saved: DraftValues | null =
    couple.data && layout.data ? savedValues(couple.data, layout.data) : null;
  const values = saved && withEdits(saved, edits);
  const changed = saved ? changedPieces(saved, edits) : [];

  const change = <P extends Piece>(piece: P, patch: Partial<DraftValues[P]>) =>
    setEdits((current) => ({ ...current, [piece]: { ...current[piece], ...patch } }));

  const refreshAll = () =>
    Promise.all(
      [["invitation"], invitationQuery.queryKey].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );

  const save = useMutation({
    mutationFn: async () => {
      if (!values) return {};
      for (const role of ["bride", "groom"] as const) {
        if (changed.includes(role) && !values[role].fullName.trim())
          throw new DraftError("Nama lengkap wajib diisi", "mempelai", role);
      }
      const sent = edits;
      // Tiap bagian dikirim utuh, jadi isian yang tidak diubah diambil dari server saat itu juga:
      // salinan lama di halaman ini akan menghapus ubahan (dan foto) dari admin lain.
      const [freshCouple, freshLayout] = await Promise.all([
        queryClient.fetchQuery({ ...coupleQuery, staleTime: 0, retry: false }),
        queryClient.fetchQuery({ ...layoutQuery, staleTime: 0, retry: false }),
      ]);
      const fresh = savedValues(freshCouple, freshLayout);
      const latest = withEdits(fresh, sent);
      for (const piece of changedPieces(fresh, sent)) {
        try {
          await savePiece(piece, latest);
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : "Belum tersimpan. Coba lagi.";
          throw new DraftError(message, ...errorAt(piece, sent));
        }
      }
      return sent;
    },
    meta: { toast: "Isi undangan disimpan" },
    onSuccess: async (sent) => {
      await refreshAll();
      setEdits((current) => withoutSaved(current, sent));
    },
    // Bagian yang sempat tersimpan sebelum galat ikut disegarkan, jadi tidak dikirim dua kali.
    // Tidak ditunggu: saat sinyal putus, pesan galatnya harus langsung tampil.
    onError: () => void refreshAll(),
  });

  const ready =
    values &&
    base.data &&
    layout.data &&
    story.data &&
    gallery.data &&
    faqs.data &&
    gifts.data &&
    wishes.data;
  const invitation: InvitationResponse | null = ready
    ? {
        ...base.data,
        couple: {
          bride: previewProfile("bride", values.bride, base.data.names?.bride),
          groom: previewProfile("groom", values.groom, base.data.names?.groom),
        },
        story: story.data,
        gallery: gallery.data,
        faqs: faqs.data,
        cover: values.cover,
        sections: layout.data.sections,
        musicUrl: layout.data.music?.url ?? null,
        storyInstagram: values.extras.storyInstagram.trim() || null,
        storyIgPhoto: values.extras.storyIgPhoto,
        openingPhoto: values.extras.openingPhoto,
        closingPhoto: values.extras.closingPhoto,
        texts: customTexts(values.texts),
      }
    : null;
  const previewGifts: GiftsResponse | null = ready
    ? {
        gifts: gifts.data,
        wishes: wishes.data.map(({ claims: _, ...wish }) => wish),
        address: values.extras.giftAddress.trim()
          ? {
              name: values.extras.giftAddressName.trim() || null,
              address: values.extras.giftAddress.trim(),
            }
          : null,
      }
    : null;

  return {
    error,
    values,
    change,
    setText: (key: InvitationTextKey, text: string) => change("texts", { [key]: text }),
    dirty: changed.length > 0,
    save,
    layout: layout.data ?? null,
    story: story.data ?? null,
    gallery: gallery.data ?? null,
    faqs: faqs.data ?? null,
    gifts: gifts.data ?? null,
    wishes: wishes.data ?? null,
    events: base.data?.events ?? null,
    invitation,
    previewGifts,
  };
}
export type InvitationDraft = ReturnType<typeof useInvitationDraft>;
