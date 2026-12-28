import {
  DEFAULT_PORTION_CONFIG,
  estimatePortions,
  suggestedTasks,
  workdaysBefore,
} from "@wedding/shared";
import { describe, expect, it } from "vitest";

const row = (status: string | null, pax: number | null = null, isRombongan = false) => ({
  status,
  pax,
  isRombongan,
});

describe("estimatePortions", () => {
  it("menjumlahkan yang hadir, perkiraan yang belum menjawab, dan panitia", () => {
    const rows = [
      row("hadir", 1),
      row("hadir", 1),
      row("hadir", 12, true), // rombongan: jumlah dari RSVP, tidak dikali dua
      row("tidak_hadir", 0),
      row("ragu", 1),
      row(null),
      row(null, null, true),
    ];
    expect(estimatePortions(rows, { ...DEFAULT_PORTION_CONFIG, extraPeople: 40 })).toEqual({
      comingPeople: 16,
      undecidedPeople: 6, // 3 × 2 × 85% = 5,1
      extraPeople: 40,
      total: 62,
      undecidedGroups: 1,
    });
  });

  it("tanpa tamu nol, dan sisa pecahan biner tidak menambah satu porsi", () => {
    expect(estimatePortions([], DEFAULT_PORTION_CONFIG).total).toBe(0);
    const ten = Array.from({ length: 10 }, () => row("hadir", 1));
    const config = { peoplePerGuest: 1.1, unansweredPercent: 0, extraPeople: 0 };
    expect(estimatePortions(ten, config).total).toBe(11);
  });
});

describe("tugas siap pakai", () => {
  const akadAt = "2027-05-21T00:00:00Z"; // 07.00 WIB
  const mainAt = "2027-05-22T03:00:00Z";

  it("hari kerja melewati akhir pekan, libur nasional, dan cuti bersama", () => {
    expect(workdaysBefore("2027-05-21", 1)).toBe("2027-05-14");
    expect(workdaysBefore("2027-05-21", 10)).toBe("2027-04-30");
    expect(workdaysBefore("2027-02-19", 5)).toBe("2027-02-12");
  });

  it("berkas nikah dari tanggal akad, sisanya dari resepsi", () => {
    const tasks = suggestedTasks({ akadAt, mainAt, now: Date.parse("2026-12-23T05:00:00Z") });
    const due = (title: string) => tasks.find((t) => t.title === title)?.dueOn;
    expect(due("Daftar nikah di KUA atau Simkah")).toBe("2027-04-21");
    expect(tasks.find((t) => t.title.startsWith("Daftar nikah"))?.note).toContain("30 April 2027");
    expect(due("Pesan katering")).toBe("2027-01-22");
    expect(due("Kirim ucapan terima kasih")).toBe("2027-05-29");
    expect(new Set(tasks.map((t) => t.title)).size).toBe(tasks.length);
    expect(tasks.every((t) => t.dueOn !== null)).toBe(true);
  });

  it("tenggat yang sudah lewat dan acara tanpa tanggal dikosongkan", () => {
    const late = suggestedTasks({ akadAt, mainAt, now: Date.parse("2027-05-10T05:00:00Z") });
    expect(late.find((t) => t.title === "Pesan katering")?.dueOn).toBeNull();
    expect(late.find((t) => t.title === "Gladi bersih")?.dueOn).toBe("2027-05-20");
    expect(suggestedTasks({ akadAt: null, mainAt: null }).every((t) => t.dueOn === null)).toBe(
      true,
    );
  });
});
