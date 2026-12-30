import { z } from "zod";

/**
 * Meja buwuh (nyumbang/gawan). Perempuan membawa barang (beras, gula, mie, …) saat datang dan
 * biasanya menyerahkan amplop setelah makan; laki-laki selalu amplop. HP meja (perangkat jenis
 * `buwuh`, boleh lebih dari satu) hanya menandai amplop diterima; isinya dibuka setelah acara dan
 * nominalnya diisi admin. Catatan tetap tersimpan saat offline dan terkirim saat online.
 * Lihat docs/rancangan.md §14 "Meja buwuh".
 */

export const BUWUH_GENDERS = ["perempuan", "laki-laki"] as const;
export type BuwuhGender = (typeof BUWUH_GENDERS)[number];
/** Null = catatan lama, sebelum meja dibagi perempuan dan laki-laki. */
const genderField = z
  .enum(BUWUH_GENDERS)
  .nullish()
  .transform((value) => value ?? null);

/** Batas wajar satu pemberian uang, agar salah ketik angka nol tidak lolos. */
export const MAX_BUWUH_AMOUNT = 1_000_000_000;
/** Batas jumlah satu barang (mis. 9999 kg). */
export const MAX_BUWUH_QUANTITY = 9999;
export const MAX_BUWUH_ITEMS = 30;
export const MAX_BUWUH_CATALOG = 60;

/**
 * Barang pilihan di meja buwuh, sesuai kebiasaan di desa mempelai (barang lain lewat "Lainnya").
 * Dipakai selama admin belum mengatur daftarnya sendiri.
 */
export const DEFAULT_BUWUH_CATALOG: readonly BuwuhCatalogItem[] = [
  { name: "Gula", unit: "kg" },
  { name: "Beras", unit: "kg" },
  { name: "Mi kuning kecil", unit: "bungkus" },
  { name: "Mi kuning besar", unit: "bungkus" },
  { name: "Bihun", unit: "bungkus" },
];

const itemName = z
  .string()
  .trim()
  .min(1, "Nama barang wajib diisi")
  .max(60, "Nama barang maksimal 60 karakter");
const unitField = z.string().trim().max(20, "Satuan maksimal 20 karakter").default("");

export const buwuhCatalogItemSchema = z.object({ name: itemName, unit: unitField });
export type BuwuhCatalogItem = z.output<typeof buwuhCatalogItemSchema>;

/** Daftar barang pilihan di meja buwuh; urutan = urutan tombol. Nama tidak boleh kembar. */
export const buwuhCatalogSchema = z.object({
  items: z
    .array(buwuhCatalogItemSchema)
    .max(MAX_BUWUH_CATALOG, `Maksimal ${MAX_BUWUH_CATALOG} barang`)
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      items.forEach((item, index) => {
        const key = item.name.toLowerCase();
        if (seen.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: [index, "name"],
            message: `“${item.name}” sudah ada di daftar`,
          });
        }
        seen.add(key);
      });
    }),
});
export type BuwuhCatalogInput = z.input<typeof buwuhCatalogSchema>;
export const buwuhCatalogResponseSchema = z.object({ items: z.array(buwuhCatalogItemSchema) });
export type BuwuhCatalogResponse = z.infer<typeof buwuhCatalogResponseSchema>;

export const buwuhItemSchema = z.object({
  name: itemName,
  /** Boleh pecahan (0,5 kg); dibulatkan dua angka di belakang koma. */
  quantity: z
    .number()
    .positive("Jumlah harus lebih dari 0")
    .max(MAX_BUWUH_QUANTITY, "Jumlah terlalu besar")
    .transform((value) => Math.round(value * 100) / 100),
  unit: unitField,
});
export type BuwuhItem = z.output<typeof buwuhItemSchema>;

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .nullish()
    .transform((value) => value || null);

const amountField = z
  .number()
  .int("Uang harus bilangan bulat (rupiah)")
  .min(0)
  .max(MAX_BUWUH_AMOUNT, "Uang terlalu besar");

/** Isi satu catatan yang dicatat di meja. Amplop dan nominalnya terpisah. */
const buwuhFields = {
  name: z.string().trim().min(1, "Nama pemberi wajib diisi").max(120, "Nama maksimal 120 karakter"),
  address: optionalText(200, "Alamat"),
  gender: genderField,
  items: z
    .array(buwuhItemSchema)
    .max(MAX_BUWUH_ITEMS, `Maksimal ${MAX_BUWUH_ITEMS} barang`)
    .default([]),
};

/** Minimal ada barang atau amplop, dan laki-laki tidak pernah membawa barang. */
function requireGift(
  value: { gender: BuwuhGender | null; items: unknown[] },
  hasEnvelope: boolean,
  ctx: z.RefinementCtx,
) {
  if (value.gender === "laki-laki" && value.items.length > 0) {
    ctx.addIssue({ code: "custom", path: ["items"], message: "Laki-laki hanya amplop" });
  } else if (value.items.length === 0 && !hasEnvelope) {
    ctx.addIssue({ code: "custom", path: ["items"], message: "Pilih barang atau amplop" });
  }
}

/**
 * Formulir admin (tambah/ubah). `amount` = isi amplop; nominal lebih dari 0 otomatis berarti amplop
 * diterima. `envelope` yang tidak dikirim berarti tanda amplopnya dibiarkan apa adanya (HP meja bisa
 * saja baru menandainya). `amount` yang tidak dikirim juga dibiarkan: admin lain bisa saja baru
 * mengisinya.
 */
export const buwuhInputSchema = z
  .object({
    ...buwuhFields,
    amount: amountField.nullable().optional(),
    envelope: z.boolean().optional(),
    note: optionalText(500, "Catatan"),
  })
  // `envelope` tidak dikirim: server yang tahu amplopnya ada atau tidak.
  .superRefine((value, ctx) =>
    requireGift(value, value.envelope !== false || (value.amount ?? 0) > 0, ctx),
  );
export type BuwuhInput = z.input<typeof buwuhInputSchema>;
export type BuwuhData = z.output<typeof buwuhInputSchema>;

/** Isi amplop yang dibuka admin setelah acara; 0 = belum dibuka. */
export const buwuhAmountSchema = z.object({ amount: amountField });
export type BuwuhAmountInput = z.input<typeof buwuhAmountSchema>;

/**
 * Satu tanda "amplop diterima". Diberi id sendiri supaya urutan kiriman tidak penting: HP mana pun
 * boleh menandai catatan siapa pun, dan mengurungkan hanya membatalkan tandanya sendiri.
 */
export const buwuhEnvelopeSchema = z.object({
  id: z.uuid(),
  /** Jam perangkat saat amplop diterima. */
  at: z.iso.datetime(),
  undone: z.boolean().default(false),
});
export type BuwuhEnvelope = z.output<typeof buwuhEnvelopeSchema>;

/** Kapan amplop diterima: tanda paling awal yang tidak diurungkan. */
export function envelopeAt(marks: readonly BuwuhEnvelope[]): string | null {
  let first: string | null = null;
  for (const mark of marks) {
    if (!mark.undone && (first === null || Date.parse(mark.at) < Date.parse(first))) {
      first = mark.at;
    }
  }
  return first;
}

/**
 * Catatan dari HP meja. `id` dibuat perangkat (uuid v7) sehingga kirim ulang tidak menggandakan.
 * `version` naik setiap kali petugas mengubah atau menghapus catatan di HP; server hanya menerima
 * versi yang lebih baru dari yang tersimpan. Catatan terhapus tetap dikirim dengan `deleted: true`.
 */
export const buwuhDeviceEntrySchema = z.discriminatedUnion("deleted", [
  z.object({
    id: z.uuid(),
    version: z.number().int().min(1),
    recordedAt: z.iso.datetime(),
    deleted: z.literal(true),
  }),
  z
    .object({
      id: z.uuid(),
      version: z.number().int().min(1),
      /** Jam perangkat saat catatan pertama dibuat. */
      recordedAt: z.iso.datetime(),
      deleted: z.literal(false),
      ...buwuhFields,
      /** Tidak ada = aplikasi versi lama (uang dicatat di meja lewat `amount`). */
      envelopes: z.array(buwuhEnvelopeSchema).max(50).optional(),
      /** Hanya dari aplikasi versi lama; sekarang nominal diisi admin. */
      amount: amountField.nullish(),
    })
    .superRefine((value, ctx) =>
      requireGift(value, !!envelopeAt(value.envelopes ?? []) || (value.amount ?? 0) > 0, ctx),
    ),
]);
export type BuwuhDeviceEntry = z.input<typeof buwuhDeviceEntrySchema>;

/** Tanda amplop pada catatan yang sudah ada, dari HP meja mana pun. */
export const buwuhEnvelopePushSchema = buwuhEnvelopeSchema.extend({ entryId: z.uuid() });
export type BuwuhEnvelopePush = z.input<typeof buwuhEnvelopePushSchema>;

export const buwuhPushRequestSchema = z.object({
  entries: z.array(buwuhDeviceEntrySchema).max(200),
  envelopes: z.array(buwuhEnvelopePushSchema).max(200).default([]),
  /** Jumlah catatan yang belum terkirim di HP (sebelum kiriman ini), untuk halaman Perangkat. */
  pending: z.number().int().min(0).default(0),
  appVersion: z.string().max(40).optional(),
});
export type BuwuhPushRequest = z.input<typeof buwuhPushRequestSchema>;

export const buwuhPushResponseSchema = z.object({
  /**
   * Versi yang kini dianggap tersimpan per catatan. Catatan yang sudah diubah admin dikunci: versi
   * kiriman tetap diakui agar HP berhenti mengirim ulang, tetapi isinya tidak menimpa.
   */
  accepted: z.array(z.object({ id: z.uuid(), version: z.number() })),
  /** Id tanda amplop yang sudah diproses. Catatan yang tidak dikenal server tidak diakui. */
  envelopes: z.array(z.uuid()).default([]),
});
export type BuwuhPushResponse = z.infer<typeof buwuhPushResponseSchema>;

/** Pengaturan untuk HP meja: daftar barang. */
export const buwuhDeviceConfigSchema = z.object({
  catalog: z.array(buwuhCatalogItemSchema),
});
export type BuwuhDeviceConfig = z.infer<typeof buwuhDeviceConfigSchema>;

/**
 * Catatan untuk HP meja: semua pemberi dari semua HP, supaya nama yang dicatat di satu HP bisa dicari
 * dan ditandai amplopnya di HP lain. Nominal tidak pernah ikut.
 */
export const buwuhPulledEntrySchema = z.discriminatedUnion("deleted", [
  z.object({ id: z.uuid(), deleted: z.literal(true) }),
  z.object({
    id: z.uuid(),
    deleted: z.literal(false),
    name: z.string(),
    address: z.string().nullable(),
    gender: z.enum(BUWUH_GENDERS).nullable(),
    items: z.array(buwuhItemSchema),
    envelopes: z.array(buwuhEnvelopeSchema),
    version: z.number(),
    recordedAt: z.string(),
    /** Dicatat di HP ini: isinya boleh diubah di sini. */
    own: z.boolean(),
  }),
]);
export type BuwuhPulledEntry = z.infer<typeof buwuhPulledEntrySchema>;

export const buwuhPullQuerySchema = z.object({
  sinceRev: z.coerce.number().int().min(0).default(0),
});

export const buwuhPullResponseSchema = z.object({
  entries: z.array(buwuhPulledEntrySchema),
  /** Dikirim lagi sebagai `sinceRev` pada tarikan berikutnya. */
  rev: z.number(),
  /** Masih ada sisa; tarik lagi. */
  more: z.boolean(),
});
export type BuwuhPullResponse = z.infer<typeof buwuhPullResponseSchema>;

// --- Admin ---------------------------------------------------------------------------------------

export const buwuhEntrySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  address: z.string().nullable(),
  /** Null = catatan lama. */
  gender: z.enum(BUWUH_GENDERS).nullable(),
  items: z.array(buwuhItemSchema),
  /** Kapan amplop diterima; null = tidak ada amplop. */
  envelopeAt: z.string().nullable(),
  /** Isi amplop; 0 = belum dibuka. */
  amount: z.number(),
  note: z.string().nullable(),
  /** Nama HP meja yang mencatat; null = dicatat admin atau perangkatnya sudah dihapus. */
  deviceName: z.string().nullable(),
  recordedAt: z.string(),
  /** Terisi bila admin pernah mengubah isinya (HP meja tidak bisa lagi menimpanya). */
  editedAt: z.string().nullable(),
});
export type BuwuhEntry = z.infer<typeof buwuhEntrySchema>;

export const buwuhGoodsTotalSchema = z.object({
  name: z.string(),
  unit: z.string(),
  quantity: z.number(),
  /** Banyaknya pemberi barang ini. */
  givers: z.number(),
});
export type BuwuhGoodsTotal = z.infer<typeof buwuhGoodsTotalSchema>;

export const buwuhSummarySchema = z.object({
  /** Banyaknya pemberi. */
  count: z.number(),
  /** Amplop yang diterima, dan yang nominalnya sudah diisi. */
  envelopes: z.number(),
  envelopesOpened: z.number(),
  amountTotal: z.number(),
  /** Total per barang+satuan, yang terbanyak pemberinya lebih dulu. */
  goods: z.array(buwuhGoodsTotalSchema),
});
export type BuwuhSummary = z.infer<typeof buwuhSummarySchema>;

export const buwuhListResponseSchema = z.object({
  items: z.array(buwuhEntrySchema),
  summary: buwuhSummarySchema,
});
export type BuwuhListResponse = z.infer<typeof buwuhListResponseSchema>;
export const buwuhResponseSchema = z.object({ entry: buwuhEntrySchema });

/** Jumlah barang dengan koma Indonesia: 5 atau 0,5. */
export const formatBuwuhQuantity = (quantity: number) =>
  quantity.toLocaleString("id-ID", { maximumFractionDigits: 2 });

/** "Beras 5 kg, Gula pasir 2 kg" */
export function formatBuwuhItems(items: readonly BuwuhItem[]): string {
  return items
    .map((item) => {
      const qty = formatBuwuhQuantity(item.quantity);
      return `${item.name} ${qty}${item.unit ? ` ${item.unit}` : ""}`;
    })
    .join(", ");
}
