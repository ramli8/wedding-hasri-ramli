import { INVITATION_TEXT_DEFAULTS, resolveInvitationTexts } from "@wedding/shared";
import { describe, expect, it } from "vitest";
import { changedPieces, customTexts, type DraftValues, withEdits, withoutSaved } from "./draft.js";

const photo = (id: string) => ({ id, thumb: "", large: "", width: 1, height: 1 });
const profile = (fullName: string) => ({
  fullName,
  nickname: "",
  parents: "",
  instagram: "",
  photo: photo("a"),
});
const saved: DraftValues = {
  bride: profile("Hasri"),
  groom: profile("Ramli"),
  cover: { photo: null },
  extras: {
    storyInstagram: "",
    giftAddressName: "",
    giftAddress: "",
    openingPhoto: null,
    closingPhoto: null,
    storyIgPhoto: null,
  },
  texts: resolveInvitationTexts(null),
};

describe("draf isi undangan", () => {
  it("hanya bagian yang isinya berbeda dianggap berubah", () => {
    expect(changedPieces(saved, {})).toEqual([]);
    expect(changedPieces(saved, { bride: { fullName: "Hasri", photo: photo("a") } })).toEqual([]);
    expect(
      changedPieces(saved, { groom: { photo: photo("b") }, texts: { galeriJudul: "Album" } }),
    ).toEqual(["groom", "texts"]);
    expect(changedPieces(saved, { bride: { photo: null } })).toEqual(["bride"]);
  });

  it("yang tidak diubah mengikuti server, jadi ubahan admin lain tidak terhapus", () => {
    const edits = { extras: { storyInstagram: "hasriramli" }, texts: { galeriJudul: "Album" } };
    const fromOther = {
      ...saved,
      extras: { ...saved.extras, closingPhoto: photo("baru") },
      texts: { ...saved.texts, ceritaJudul: "Awal mula" },
    };
    const sent = withEdits(fromOther, edits);
    expect(sent.extras).toMatchObject({
      storyInstagram: "hasriramli",
      closingPhoto: { id: "baru" },
    });
    expect(sent.texts).toMatchObject({ galeriJudul: "Album", ceritaJudul: "Awal mula" });
  });

  it("isian yang diketik selama menyimpan tetap menjadi draf", () => {
    const sent = { bride: { nickname: "Has", parents: "Putri" } };
    expect(withoutSaved({ bride: { nickname: "Hasri", parents: "Putri" } }, sent)).toEqual({
      bride: { nickname: "Hasri" },
    });
    expect(withoutSaved(sent, sent)).toEqual({});
  });

  it("teks bawaan dan teks kosong tidak ikut disimpan", () => {
    const texts = { ...saved.texts, galeriJudul: "Album kami", ceritaJudul: "  " };
    expect(customTexts(texts)).toEqual({ galeriJudul: "Album kami" });
    expect(customTexts({ ...saved.texts, rsvpJudul: INVITATION_TEXT_DEFAULTS.rsvpJudul })).toEqual(
      {},
    );
  });
});
