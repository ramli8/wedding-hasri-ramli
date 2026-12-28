import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WARNA } from "./warna.js";

const css = readFileSync(`${import.meta.dirname}/warna.css`, "utf8");
/** Nilai token di blok latar cokelat (0) atau kartu putih (1). */
const token = (blok: 0 | 1, nama: string) =>
  css.split(".u-kartu {")[blok]?.match(new RegExp(`--${nama}: ([^;]+);`))?.[1];

describe("warna canvas", () => {
  it("sama dengan token di warna.css", () => {
    const { diBg, ...kartu } = WARNA;
    expect(kartu).toEqual({
      bg: token(0, "bg"),
      paper: token(0, "paper"),
      ink: token(0, "tinta"),
      mute: token(1, "mute"),
      daun: token(1, "daun"),
    });
    expect(diBg).toEqual({
      ink: token(0, "ink"),
      ink2: token(0, "ink-2"),
      mute: token(0, "mute"),
      daun: token(0, "daun"),
    });
  });
});
