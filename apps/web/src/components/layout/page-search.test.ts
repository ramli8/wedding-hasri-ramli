import { describe, expect, it } from "vitest";
import { searchPages } from "./page-search";

const titles = (query: string) => searchPages(query).map((page) => page.title);

describe("searchPages", () => {
  it("menemukan halaman lewat judul, yang berawalan sama lebih dulu", () => {
    expect(titles("tamu")[0]).toBe("Tamu");
    expect(titles("pesan")[0]).toBe("Pesan WhatsApp");
  });

  it("menemukan nama menu lama", () => {
    expect(titles("rsvp")).toContain("Tamu");
    expect(titles("rekening")).toContain("Tanda kasih");
    expect(titles("wishlist")).toContain("Tanda kasih");
    expect(titles("faq")).toContain("Tanya jawab");
  });

  it("mencocokkan awal kata saja dan kosong untuk pencarian kosong", () => {
    expect(titles("ackup")).toEqual([]);
    expect(titles("  ")).toEqual([]);
  });
});
