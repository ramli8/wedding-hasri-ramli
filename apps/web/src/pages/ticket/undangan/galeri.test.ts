import { describe, expect, it } from "vitest";
import { selKosong, susunGaleri } from "./galeri.js";

describe("bento galeri", () => {
  it.each([2, 4])("tidak menyisakan ruang kosong untuk 1 sampai 80 foto (%i kolom)", (kolom) => {
    for (let n = 1; n <= 80; n++) {
      const foto = susunGaleri(n, kolom);
      expect(foto, `${n} foto`).toHaveLength(n);
      expect(selKosong(foto, kolom), `${n} foto`).toBe(0);
    }
  });

  it("jumlah kelipatan 15 memakai pola aslinya, sisanya hanya mengubah foto terakhir", () => {
    const pola = susunGaleri(30, 4);
    expect(pola[0]).toEqual({ w: 2, h: 2 });
    expect(pola[2]).toEqual({ w: 1, h: 2 });
    expect(susunGaleri(20, 4).slice(0, 16)).toEqual(pola.slice(0, 16));
  });
});
