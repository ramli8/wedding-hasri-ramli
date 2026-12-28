import { z } from "zod";

/**
 * Anggapan perkiraan porsi. Bawaan mengikuti patokan umum katering di Indonesia: tamu datang berdua
 * dan sekitar 80–90% undangan hadir.
 */
export const portionConfigSchema = z.object({
  /** Orang per tamu biasa (tamu + pasangan). Tamu rombongan memakai jumlah dari RSVP-nya. */
  peoplePerGuest: z
    .number({ error: "Isi dengan angka" })
    .min(1, "Minimal 1 orang")
    .max(10, "Maksimal 10 orang"),
  /** Dari yang belum menjawab atau belum pasti, berapa persen yang dianggap datang. */
  unansweredPercent: z
    .number({ error: "Isi dengan angka" })
    .int("Isi dengan angka bulat")
    .min(0, "Minimal 0")
    .max(100, "Maksimal 100"),
  /** Panitia, keluarga, dan vendor yang ikut makan tetapi tidak ada di daftar tamu. */
  extraPeople: z
    .number({ error: "Isi dengan angka" })
    .int("Isi dengan angka bulat")
    .min(0, "Minimal 0")
    .max(5000, "Maksimal 5.000 orang"),
});
export type PortionConfig = z.infer<typeof portionConfigSchema>;
export const portionConfigResponseSchema = z.object({ portions: portionConfigSchema });

export const DEFAULT_PORTION_CONFIG: PortionConfig = {
  peoplePerGuest: 2,
  unansweredPercent: 85,
  extraPeople: 0,
};

type PortionRow = { status: string | null; pax: number | null; isRombongan: boolean };

/**
 * Perkiraan porsi dari jawaban RSVP. Tiap bagian dibulatkan ke atas, jadi totalnya sama dengan
 * jumlah angka yang ditampilkan.
 */
export function estimatePortions(rows: readonly PortionRow[], config: PortionConfig) {
  let coming = 0;
  let undecided = 0;
  // Jumlah orang rombongan baru diketahui setelah menjawab; sebelum itu dihitung seperti tamu biasa.
  let undecidedGroups = 0;
  for (const row of rows) {
    if (row.status === "hadir") {
      coming += row.isRombongan ? (row.pax ?? 1) : config.peoplePerGuest;
    } else if (row.status !== "tidak_hadir") {
      undecided += 1;
      if (row.isRombongan) undecidedGroups += 1;
    }
  }
  // Dibulatkan dulu ke 6 desimal: 1,1 × 10 tidak boleh menjadi 12 karena sisa pecahan biner.
  const up = (value: number) => Math.ceil(Number(value.toFixed(6)));
  const comingPeople = up(coming);
  const undecidedPeople = up((undecided * config.peoplePerGuest * config.unansweredPercent) / 100);
  return {
    comingPeople,
    undecidedPeople,
    extraPeople: config.extraPeople,
    total: comingPeople + undecidedPeople + config.extraPeople,
    undecidedGroups,
  };
}
