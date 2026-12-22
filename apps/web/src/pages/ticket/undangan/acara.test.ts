import { describe, expect, it } from "vitest";
import { type AcaraTamu, entriKalender, jamAcara } from "./acara.js";
import { buatIcs, googleCalendarUrl } from "./kalender.js";

// Admin hanya mengisi tanggal, disimpan 00.00 WIB.
const acara = (name: string, isi: Partial<AcaraTamu> = {}): AcaraTamu => ({
  id: name,
  name,
  startsAt: "2027-05-20T17:00:00.000Z",
  endsAt: null,
  venueName: "Gedung",
  address: null,
  mapsUrl: null,
  ...isi,
});
const sesi = (mulai: number, selesai: number | null) => ({
  startsAt: new Date(Date.UTC(2027, 4, 21, mulai - 7)).toISOString(),
  endsAt: selesai === null ? null : new Date(Date.UTC(2027, 4, 21, selesai - 7)).toISOString(),
});
const tanggalGoogle = (events: AcaraTamu[]) => {
  const a = entriKalender(events, "Hasri & Ramli");
  if (!a) throw new Error("tanpa entri");
  return { a, dates: new URL(googleCalendarUrl(a)).searchParams.get("dates") };
};

describe("jam acara di undangan", () => {
  it("tidak pernah menampilkan 00.00: jam diambil dari kelompok tamu", () => {
    expect(jamAcara(acara("Resepsi", { session: sesi(11, 13) }))).toBe("11.00–13.00 WIB");
    expect(jamAcara(acara("Resepsi", { session: sesi(11, null) }))).toBe(
      "11.00 WIB – sampai selesai",
    );
    expect(jamAcara(acara("Resepsi", { session: null }))).toBe("Bebas, datang kapan saja");
    expect(jamAcara(acara("Resepsi"))).toBeNull(); // pengunjung umum
  });

  it("kalender memakai jam kelompok, dari acara paling awal sampai paling akhir", () => {
    const { a, dates } = tanggalGoogle([
      acara("Akad", { session: sesi(8, 10) }),
      acara("Resepsi", { session: sesi(11, null) }),
    ]);
    expect(dates).toBe("20270521T010000Z/20270521T060000Z");
    expect(a.catatan).toContain("Akad: 08.00–10.00 WIB.");
  });

  it("tanpa jam pasti: acara seharian pada tanggal WIB, bukan tengah malam", () => {
    const { a, dates } = tanggalGoogle([
      acara("Akad", { session: sesi(8, 10) }),
      acara("Resepsi", { session: null }),
    ]);
    expect(dates).toBe("20270521/20270522");
    const baris = buatIcs(a).split("\r\n");
    expect(baris).toContain("DTSTART;VALUE=DATE:20270521");
    expect(baris).toContain("DTEND;VALUE=DATE:20270522");
  });
});
