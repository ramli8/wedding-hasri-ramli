import { describe, expect, it } from "vitest";
import { buatIcs, googleCalendarUrl } from "./kalender.js";

const a = {
  id: "resepsi",
  judul: "Resepsi Hasri & Ramli",
  mulai: "2027-05-21T04:00:00Z",
  selesai: "2027-05-21T07:00:00Z",
  tempat: "Gedung Graha Bunga, Jl. Mawar No. 12; Jakarta",
  catatan: "Baris satu\nbaris dua",
};

describe("kalender", () => {
  it("tautan Google memakai waktu UTC dan teks yang di-encode", () => {
    const u = new URL(googleCalendarUrl(a));
    expect(u.hostname).toBe("calendar.google.com");
    expect(u.searchParams.get("action")).toBe("TEMPLATE");
    expect(u.searchParams.get("dates")).toBe("20270521T040000Z/20270521T070000Z");
    expect(u.searchParams.get("text")).toBe("Resepsi Hasri & Ramli");
  });

  it(".ics sah: CRLF, waktu UTC, teks bebas di-escape", () => {
    const ics = buatIcs(a, new Date("2026-12-02T00:00:00Z"));
    const baris = ics.split("\r\n");
    expect(baris[0]).toBe("BEGIN:VCALENDAR");
    expect(baris).toContain("DTSTART:20270521T040000Z");
    expect(baris).toContain("DTEND:20270521T070000Z");
    expect(baris).toContain("DTSTAMP:20261202T000000Z");
    expect(baris).toContain("LOCATION:Gedung Graha Bunga\\, Jl. Mawar No. 12\\; Jakarta");
    expect(baris).toContain("DESCRIPTION:Baris satu\\nbaris dua");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});
