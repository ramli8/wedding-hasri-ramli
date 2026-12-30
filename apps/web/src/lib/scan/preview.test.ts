import { describe, expect, it } from "vitest";
import { coverCrop } from "./preview.js";

describe("coverCrop", () => {
  it("gambar tegak di kotak yang lebih pendek: lebarnya utuh, atas bawah terpotong sama", () => {
    expect(coverCrop({ width: 720, height: 1280 }, { width: 360, height: 500 })).toEqual({
      x: 0,
      y: 140,
      width: 720,
      height: 1000,
    });
  });

  it("gambar mendatar di kotak tegak: tingginya utuh, kiri kanan terpotong sama", () => {
    expect(coverCrop({ width: 1280, height: 720 }, { width: 360, height: 720 })).toEqual({
      x: 460,
      y: 0,
      width: 360,
      height: 720,
    });
  });
});
