import { SECTION_KEYS, type Section } from "@wedding/shared";
import { describe, expect, it } from "vitest";
import { isHidden, listedSections, movableSections, moveSection } from "./order.js";
import { INVITATION_SECTIONS } from "./sections.js";

const saved = (keys: readonly Section["key"][] = SECTION_KEYS): Section[] =>
  keys.map((key) => ({ key, visible: true }));

describe("urutan bagian undangan", () => {
  it("memuat setiap bagian tepat satu kali", () => {
    expect([...listedSections(saved())].sort()).toEqual([...INVITATION_SECTIONS].sort());
  });

  it("menyatukan rekening dan daftar kado walau tersimpan berjauhan", () => {
    const sections = saved([
      "amplop",
      "mempelai",
      "cerita",
      "galeri",
      "acara",
      "rsvp",
      "foto",
      "faq",
      "ucapan",
      "wishlist",
    ]);
    expect(movableSections(sections)[0]).toBe("kasih");
    const moved = moveSection(sections, "kasih", 1);
    expect(moved?.slice(0, 3).map((s) => s.key)).toEqual(["mempelai", "amplop", "wishlist"]);
    expect(moved).toHaveLength(SECTION_KEYS.length);
  });

  it("menukar dua bagian tanpa mengubah yang lain dan status tampilnya", () => {
    const sections = saved().map((s) => (s.key === "cerita" ? { ...s, visible: false } : s));
    const moved = moveSection(sections, "cerita", -1);
    expect(moved?.slice(0, 2)).toEqual([
      { key: "cerita", visible: false },
      { key: "mempelai", visible: true },
    ]);
    expect(moved?.slice(2)).toEqual(sections.slice(2));
  });

  it("tidak memindahkan melewati ujung", () => {
    expect(moveSection(saved(), "mempelai", -1)).toBeNull();
    expect(moveSection(saved(), "ucapan", 1)).toBeNull();
    expect(moveSection(saved(), "sampul", 1)).toBeNull();
  });

  it("Tanda kasih baru tersembunyi bila rekening dan kado sama-sama disembunyikan", () => {
    const hide = (...keys: string[]) =>
      saved().map((s) => ({ ...s, visible: !keys.includes(s.key) }));
    expect(isHidden(hide("amplop"), "kasih")).toBe(false);
    expect(isHidden(hide("amplop", "wishlist"), "kasih")).toBe(true);
    expect(isHidden(hide("foto"), "foto")).toBe(true);
    expect(isHidden(saved(), "sampul")).toBe(false);
  });
});
