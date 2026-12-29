import type { Event } from "@wedding/shared";
import { describe, expect, it } from "vitest";
import { lacksLink, renderGuestText } from "./message.js";

const event = { name: "Resepsi", startsAt: "2027-05-21T03:00:00.000Z", venueName: null } as Event;
const settings = {
  siteName: null,
  brideName: "Hasri",
  groomName: "Ramli",
  publicBaseUrl: "https://contoh.com",
};
const render = (template: string, saved: typeof settings | null) =>
  renderGuestText(template, {
    guest: { displayName: "Budi", code: "ABC234" },
    event,
    group: null,
    settings: saved,
  });

describe("lacksLink", () => {
  it("menandai pesan bertautan yang disusun tanpa alamat situs", () => {
    expect(lacksLink(render("Buka {link}", null))).toBe(true);
    expect(lacksLink(render("Buka {link}", settings))).toBe(false);
  });

  it("membiarkan pesan yang memang tidak memakai tautan", () => {
    expect(lacksLink(render("Simpan tanggalnya, {panggilan}", null))).toBe(false);
  });
});
