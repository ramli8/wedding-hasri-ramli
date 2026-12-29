import type { Section, SectionKey } from "@wedding/shared";
import { INVITATION_SECTIONS, type InvitationSection, SECTION_INFO } from "./sections.js";

/** Bagian di halaman Isi undangan yang memuat sebuah bagian undangan (rekening dan kado: "kasih"). */
const sectionOf = (key: SectionKey): InvitationSection =>
  INVITATION_SECTIONS.find((id) => SECTION_INFO[id].parts.some((part) => part.key === key)) ??
  "sampul";

/**
 * Bagian yang bisa diatur urutannya, sesuai urutan di undangan. Rekening dan daftar kado selalu satu
 * blok, di tempat yang lebih dulu muncul.
 */
export const movableSections = (sections: Section[]): InvitationSection[] => [
  ...new Set(sections.map((section) => sectionOf(section.key))),
];

/** Semua bagian di daftar kiri: Sampul, urutan undangan, Penutup, Musik. */
export const listedSections = (sections: Section[]): InvitationSection[] => [
  "sampul",
  ...movableSections(sections),
  "penutup",
  "musik",
];

/** Menukar sebuah bagian dengan tetangganya; rekening dan daftar kado ikut pindah bersama. */
export function moveSection(
  sections: Section[],
  id: InvitationSection,
  delta: -1 | 1,
): Section[] | null {
  const order = movableSections(sections);
  const index = order.indexOf(id);
  const other = order[index + delta];
  if (index < 0 || !other) return null;
  order[index] = other;
  order[index + delta] = id;
  return order.flatMap((target) => sections.filter((section) => sectionOf(section.key) === target));
}

/** Semua isi bagian ini disembunyikan dari undangan. */
export function isHidden(sections: Section[], id: InvitationSection): boolean {
  const parts = SECTION_INFO[id].parts;
  return (
    parts.length > 0 &&
    parts.every((part) => sections.some((section) => section.key === part.key && !section.visible))
  );
}
