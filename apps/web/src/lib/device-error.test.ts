import { describe, expect, it } from "vitest";
import { deviceErrorText, isStorageLost } from "./device-error.js";

describe("deviceErrorText", () => {
  it("pesan dari aplikasi sendiri tampil apa adanya", () => {
    expect(deviceErrorText(new Error("Batas waktu koreksi lewat."), "Gagal")).toBe(
      "Batas waktu koreksi lewat.",
    );
  });

  it("penyimpanan penuh diberi langkahnya, juga bila terbungkus kesalahan lain", () => {
    const quota = new DOMException("The quota has been exceeded.", "QuotaExceededError");
    const wrapped = Object.assign(new Error("Transaction aborted"), {
      name: "AbortError",
      inner: quota,
    });
    for (const err of [quota, wrapped]) {
      expect(deviceErrorText(err, "Gagal")).toContain("Penyimpanan HP penuh");
    }
  });

  it("penyimpanan yang terputus dikenali dan disuruh memuat ulang", () => {
    const lost = new DOMException("Connection to Indexed Database server lost", "UnknownError");
    expect(isStorageLost(lost)).toBe(true);
    expect(isStorageLost(Object.assign(new Error("x"), { inner: lost }))).toBe(true);
    expect(isStorageLost(new Error("Batas waktu koreksi lewat."))).toBe(false);
    expect(deviceErrorText(lost, "Gagal")).toContain("Muat ulang halaman");
  });

  it("kesalahan peramban berbahasa Inggris diganti pesan cadangan", () => {
    expect(deviceErrorText(new TypeError("x is not a function"), "Gagal")).toBe("Gagal");
    expect(deviceErrorText("aneh", "Gagal")).toBe("Gagal");
  });
});
