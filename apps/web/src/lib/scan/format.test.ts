import { describe, expect, it } from "vitest";
import { formatMoment } from "./format.js";

describe("formatMoment", () => {
  const at = Date.parse("2027-05-21T04:20:00Z");
  it("hari yang sama cukup jamnya", () => {
    expect(formatMoment(at, Date.parse("2027-05-21T07:00:00Z"))).toBe("Pukul 11.20");
  });
  it("hari lain menyebut tanggalnya, dihitung menurut WIB", () => {
    // 23.30 UTC tanggal 21 sudah tanggal 22 di WIB.
    expect(formatMoment(at, Date.parse("2027-05-21T23:30:00Z"))).toBe("21 Mei, 11.20");
  });
});
