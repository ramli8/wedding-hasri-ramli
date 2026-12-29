import { describe, expect, it } from "vitest";
import { isActive, mainNav, navGroups } from "./sidebar-data.js";

const activeTitles = (pathname: string) =>
  [...mainNav, ...navGroups.flatMap((group) => group.items)]
    .filter((link) => isActive(pathname, link))
    .map((link) => link.title);

describe("isActive", () => {
  it("mengabaikan garis miring di akhir alamat", () => {
    for (const path of ["/admin", "/admin/", "/admin//"])
      expect(activeTitles(path)).toEqual(["Beranda"]);
    expect(activeTitles("/admin/tamu/")).toEqual(["Tamu"]);
  });

  it("menyalakan menu induk di subhalamannya, tanpa Beranda", () => {
    expect(activeTitles("/admin/undangan/galeri")).toEqual(["Isi undangan"]);
    expect(activeTitles("/admin/photobooth")).toEqual(["Photobooth"]);
  });
});
