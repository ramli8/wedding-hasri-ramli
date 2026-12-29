import { describe, expect, it } from "vitest";
import { RecentCodes, SAME_CODE_COOLDOWN_MS } from "./recent-codes.js";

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
