import { describe, expect, it } from "vitest";
import { fitInside } from "./shrink-image.js";

describe("fitInside", () => {
  it("memperkecil sisi terpanjang dan menjaga rasio", () => {
    expect(fitInside(4000, 6000, 2560)).toEqual({ width: 1707, height: 2560 });
    expect(fitInside(6000, 4000, 2560)).toEqual({ width: 2560, height: 1707 });
  });

  it("tidak pernah memperbesar", () => {
    expect(fitInside(1200, 800, 2560)).toEqual({ width: 1200, height: 800 });
  });
});
