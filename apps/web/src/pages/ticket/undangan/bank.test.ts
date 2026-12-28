import { describe, expect, it } from "vitest";
import { logoBank } from "./bank.js";

describe("logo bank", () => {
  it("mengenali nama yang diketik admin dengan berbagai cara", () => {
    for (const [nama, berkas] of [
      ["BNI", "bni"],
      ["Bank BRI", "bri"],
      ["Bank Rakyat Indonesia", "bri"],
      ["bank mandiri", "mandiri"],
      ["GoPay", "gopay"],
      ["Go-Pay", "gopay"],
    ] as const) {
      expect(logoBank(nama)?.src).toContain(berkas);
    }
  });

  it("tidak menebak bank lain", () => {
    for (const nama of ["BCA", "BSI", "Brilian", "DANA", ""]) expect(logoBank(nama)).toBeNull();
  });
});
