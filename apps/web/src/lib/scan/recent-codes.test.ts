import { describe, expect, it } from "vitest";
import { DISMISSED_MS, RecentCodes, SAME_CODE_COOLDOWN_MS } from "./recent-codes.js";

describe("RecentCodes", () => {
  it("QR yang terus terlihat hanya dibaca sekali, berapa pun lamanya", () => {
    const codes = new RecentCodes();
    expect(codes.next(["A"], 0)).toBe("A");
    for (let t = 120; t < 20_000; t += 120) expect(codes.next(["A"], t)).toBeNull();
  });

  it("QR yang sama dibaca lagi setelah disingkirkan cukup lama", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    codes.next(["A"], 1_000);
    expect(codes.next([], 2_000)).toBeNull();
    expect(codes.next(["A"], 2_500)).toBeNull();
    codes.next([], 2_500 + SAME_CODE_COOLDOWN_MS);
    expect(codes.next(["A"], 2_600 + SAME_CODE_COOLDOWN_MS)).toBe("A");
  });

  it("QR yang disingkirkan lalu terus diarahkan lagi akhirnya terbaca", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    codes.next([], 120);
    for (let t = 1_800; t < SAME_CODE_COOLDOWN_MS; t += 120)
      expect(codes.next(["A"], t)).toBeNull();
    expect(codes.next(["A"], SAME_CODE_COOLDOWN_MS)).toBe("A");
  });

  it("HP yang tersendat tidak membuat QR yang tetap terlihat dibaca lagi", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    expect(codes.next(["A"], 10_000)).toBeNull();
    expect(codes.next(["A"], 12_000)).toBeNull();
  });

  it("pembacaan yang meleset sebentar tetap dianggap QR yang belum disingkirkan", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    for (let t = 1_000; t < 20_000; t += 1_000) expect(codes.next(["A"], t)).toBeNull();
  });

  it("hasil yang ditutup: QR yang tetap terlihat terbaca lagi, tetapi tidak seketika", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    for (let t = 120; t < 5_000; t += 120) codes.refresh(["A"], t);
    codes.dismiss(5_000);
    for (let t = 5_040; t < 5_000 + DISMISSED_MS; t += 120) expect(codes.next(["A"], t)).toBeNull();
    expect(codes.next(["A"], 5_000 + DISMISSED_MS)).toBe("A");
    // Setelah terbaca lagi, aturan biasa berlaku.
    for (let t = 6_600; t < 12_000; t += 120) expect(codes.next(["A"], t)).toBeNull();
  });

  it("menutup hasil tidak membuka QR tamu lain yang masih terlihat", () => {
    const codes = new RecentCodes();
    codes.next(["A", "B"], 0);
    codes.next(["A", "B"], 120);
    codes.dismiss(200);
    const read: (string | null)[] = [];
    for (let t = 240; t < 4_000; t += 120) read.push(codes.next(["A", "B"], t));
    expect(read.filter(Boolean)).toEqual(["B"]);
  });

  it("setelah kamera sempat mati, QR lama langsung bisa dibaca lagi", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    codes.resume(1_000);
    expect(codes.next(["A"], 1_120)).toBeNull();
    codes.resume(60_000);
    expect(codes.next(["A"], 60_120)).toBe("A");
  });

  it("dua QR yang terlihat bersamaan dibaca bergantian, masing-masing sekali", () => {
    const codes = new RecentCodes();
    expect(codes.next(["A", "B"], 0)).toBe("A");
    expect(codes.next(["A", "B"], 120)).toBe("B");
    expect(codes.next(["B", "A"], 240)).toBeNull();
    expect(codes.next(["A", "B", "C"], 360)).toBe("C");
  });

  it("selama pembacaan ditahan, kode baru tidak ikut diingat", () => {
    const codes = new RecentCodes();
    codes.next(["A"], 0);
    codes.refresh(["A", "B"], 2_900);
    codes.refresh(["A", "B"], 5_800);
    expect(codes.next(["A"], 6_000)).toBeNull();
    expect(codes.next(["A", "B"], 6_120)).toBe("B");
  });
});
