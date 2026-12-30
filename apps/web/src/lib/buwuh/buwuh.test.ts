import {
  type BuwuhPullResponse,
  type BuwuhPushRequest,
  DEFAULT_BUWUH_CATALOG,
} from "@wedding/shared";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addEntry,
  BUWUH_EDIT_WINDOW_MS,
  buwuhDb,
  canEdit,
  countPending,
  deleteEntry,
  getBuwuhMeta,
  getCatalog,
  PendingEntriesError,
  pairBuwuh,
  pendingEntries,
  releaseBuwuh,
  setBuwuhMeta,
  updateEntry,
  visibleEntries,
} from "./db.js";
import { goodsCell, goodsColumns, goodsTotals, otherGoods } from "./goods-table.js";
import { syncBuwuh } from "./sync.js";

const gula = [{ name: "Gula", quantity: 3, unit: "kg" }];
const draft = (name = "Mbah Sarmi", address: string | null = "Dusun Krajan") => ({
  name,
  address,
  gender: "perempuan" as const,
  items: gula,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const fetchMock = vi.fn<typeof fetch>();

type Pushed = BuwuhPushRequest & { envelopes: { id: string }[] };

/** Server tiruan: menerima semua kiriman dan mengirim `pulled` sekali. */
function serve(pulled: BuwuhPullResponse["entries"] = [], onPush?: (body: Pushed) => unknown) {
  const pushes: Pushed[] = [];
  fetchMock.mockImplementation(async (url, init) => {
    if (String(url).endsWith("/config")) return json({ catalog: [{ name: "Gula", unit: "kg" }] });
    if (String(url).includes("/entries")) {
      const since = Number(new URL(String(url), "http://x").searchParams.get("sinceRev"));
      return json({ entries: since < 5 ? pulled : [], rev: 5, more: false });
    }
    const body = JSON.parse(String(init?.body)) as Pushed;
    pushes.push(body);
    const answer = await onPush?.(body);
    if (answer instanceof Response) return answer;
    return json({
      accepted: body.entries.map((e) => ({ id: e.id, version: e.version })),
      envelopes: body.envelopes.map((e) => e.id),
    });
  });
  return pushes;
}

beforeEach(async () => {
  await buwuhDb.entries.clear();
  await buwuhDb.meta.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("penyimpanan meja buwuh", () => {
  it("catatan baru antre, ubahan menaikkan versi, hapus catatan belum terkirim langsung hilang", async () => {
    const id = await addEntry(draft());
    expect(await countPending()).toBe(1);
    await updateEntry(id, draft("Mbah Sarmini"));
    const [row] = await pendingEntries();
    expect(row?.version).toBe(2);
    expect(row?.name).toBe("Mbah Sarmini");

    await deleteEntry(id);
    expect(await buwuhDb.entries.count()).toBe(0);
  });

  it("hapus catatan yang sudah terkirim tetap antre sebagai hapus", async () => {
    const id = await addEntry(draft());
    await buwuhDb.entries.update(id, { syncedVersion: 1 });
    await deleteEntry(id);
    expect(await visibleEntries()).toHaveLength(0);
    const [row] = await pendingEntries();
    expect(row).toMatchObject({ id, deleted: true, version: 2 });
  });

  it("catatan hanya bisa diubah di HP selama 10 menit, kecuali ditolak server", () => {
    const recordedAt = new Date(1_000_000).toISOString();
    const row = { recordedAt, own: true };
    expect(canEdit(row, 1_000_000 + BUWUH_EDIT_WINDOW_MS - 1)).toBe(true);
    expect(canEdit(row, 1_000_000 + BUWUH_EDIT_WINDOW_MS)).toBe(false);
    expect(canEdit({ ...row, syncError: "Nama wajib diisi" }, 9e12)).toBe(true);
    expect(canEdit({ ...row, own: false }, 1_000_000)).toBe(false);
  });

  it("menolak lepas HP selama ada catatan belum terkirim", async () => {
    await pairBuwuh({ token: "t", deviceId: "d", deviceName: "Meja" });
    await addEntry(draft());
    await expect(releaseBuwuh()).rejects.toBeInstanceOf(PendingEntriesError);
    expect(await buwuhDb.entries.count()).toBe(1);
    expect(await getBuwuhMeta("auth")).toBeDefined();
  });

  it("memakai daftar barang bawaan sebelum pernah sinkron", async () => {
    expect(await getCatalog()).toEqual(DEFAULT_BUWUH_CATALOG);
    expect((await getCatalog()).map((item) => item.name)).toEqual([
      "Gula",
      "Beras",
      "Mi kuning kecil",
      "Mi kuning besar",
      "Bihun",
    ]);
  });
});

/**
 * Aplikasi versi lama bisa menandai dan mengurungkan amplop di catatan yang sudah ada. Tandanya mungkin
 * masih tersimpan di HP, jadi tetap harus terkirim dan tidak boleh tertimpa.
 */
const markEnvelope = (id: string) =>
  buwuhDb.entries
    .where("id")
    .equals(id)
    .modify((row) => {
      const at = new Date().toISOString();
      row.envelopes.push({ id: crypto.randomUUID(), at, undone: false, sent: false });
    });
const undoEnvelope = (id: string) =>
  buwuhDb.entries
    .where("id")
    .equals(id)
    .modify((row) => {
      row.envelopes = row.envelopes.map((mark) => ({ ...mark, undone: true, sent: false }));
    });

describe("sinkron meja buwuh", () => {
  beforeEach(() => pairBuwuh({ token: "tok", deviceId: "d", deviceName: "Meja" }));

  it("mengirim antrean dan menandai versi yang diterima", async () => {
    const id = await addEntry(draft());
    const pushes = serve();
    await syncBuwuh();
    expect(await countPending()).toBe(0);
    expect(await getCatalog()).toEqual([{ name: "Gula", unit: "kg" }]);
    expect((await buwuhDb.entries.get(id))?.syncedVersion).toBe(1);
    // Nominal tidak pernah dikirim dari HP.
    expect(pushes[0]?.entries[0]).not.toHaveProperty("amount");
  });

  it("amplop setelah makan dikirim sendiri, tanpa mengirim ulang barangnya", async () => {
    const id = await addEntry(draft());
    const pushes = serve();
    await syncBuwuh();
    await markEnvelope(id);
    await syncBuwuh();
    expect(pushes[1]?.entries).toEqual([]);
    expect(pushes[1]?.envelopes).toMatchObject([{ entryId: id, undone: false }]);
    expect(await countPending()).toBe(0);
    await undoEnvelope(id);
    await syncBuwuh();
    expect(pushes[2]?.envelopes).toMatchObject([{ entryId: id, undone: true }]);
    expect(await countPending()).toBe(0);
  });

  it("diurungkan saat kiriman masih berjalan tetap dikirim lagi", async () => {
    const id = await addEntry(draft());
    await markEnvelope(id);
    const pushes = serve([], async () => {
      if (pushes.length === 1) await undoEnvelope(id);
    });
    await syncBuwuh();
    expect(await countPending()).toBe(1);
    await syncBuwuh();
    expect(pushes[1]?.envelopes).toMatchObject([{ entryId: id, undone: true }]);
    expect(await countPending()).toBe(0);
  });

  it("dihapus saat jawaban server tidak sampai: hapusnya tetap dikirim", async () => {
    const id = await addEntry(draft());
    serve([], () => {
      throw new TypeError("Failed to fetch");
    });
    await syncBuwuh();
    await deleteEntry(id);
    const pushes = serve();
    await syncBuwuh();
    expect(pushes[0]?.entries).toMatchObject([{ id, deleted: true, version: 2 }]);
  });

  it("server dipulihkan dari cadangan lama: catatan HP ini yang hilang dikirim lagi", async () => {
    const id = await addEntry(draft());
    serve();
    await syncBuwuh();
    expect(await countPending()).toBe(0);

    await setBuwuhMeta("pullRev", 40);
    const pushes = serve();
    await syncBuwuh();
    expect(await countPending()).toBe(1);
    await syncBuwuh();
    expect(pushes[0]?.entries).toMatchObject([{ id, name: "Mbah Sarmi" }]);
    expect(await countPending()).toBe(0);
  });

  it("tanpa internet catatan tetap antre", async () => {
    await addEntry(draft());
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await syncBuwuh();
    expect(await countPending()).toBe(1);
  });

  it("token ditolak disimpan sebagai alasan, catatan tetap ada", async () => {
    await addEntry(draft());
    fetchMock.mockResolvedValue(
      json({ error: { code: "DEVICE_REVOKED", message: "Perangkat ini sudah dicabut" } }, 401),
    );
    await syncBuwuh();
    expect(await getBuwuhMeta("authError")).toBe("Perangkat ini sudah dicabut");
    expect(await countPending()).toBe(1);
  });

  it("satu catatan ditolak tidak menahan catatan lain", async () => {
    const bad = await addEntry(draft("Rusak"), { now: 1 });
    const good = await addEntry(draft("Baik"), { now: 2 });
    serve([], (body) =>
      body.entries.some((e) => !e.deleted && e.name === "Rusak")
        ? json({ error: { code: "VALIDATION_ERROR", message: "Data tidak valid" } }, 400)
        : undefined,
    );
    await syncBuwuh();
    expect((await buwuhDb.entries.get(good))?.syncedVersion).toBe(1);
    expect((await buwuhDb.entries.get(bad))?.syncError).toBe("Data tidak valid");
    // Putaran berikutnya tidak mengirim ulang yang rusak sebelum diperbaiki.
    fetchMock.mockClear();
    await syncBuwuh();
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/push"))).toHaveLength(0);
  });

  it("isian ditolak server ditandai di catatan", async () => {
    const id = await addEntry(draft());
    await setBuwuhMeta("catalog", []);
    serve([], () =>
      json({ error: { code: "VALIDATION_ERROR", message: "Nama wajib diisi" } }, 400),
    );
    await syncBuwuh();
    expect((await buwuhDb.entries.get(id))?.syncError).toBe("Nama wajib diisi");
    expect(await countPending()).toBe(1);
  });
});

describe("catatan HP lain", () => {
  beforeEach(() => pairBuwuh({ token: "tok", deviceId: "d", deviceName: "Meja" }));

  const remote = (overrides: object = {}) => ({
    id: "01980000-0000-7000-8000-000000000001",
    deleted: false as const,
    name: "Bu Wagiyem",
    address: "Dsn Krajan",
    gender: "perempuan" as const,
    items: gula,
    envelopes: [],
    version: 1,
    recordedAt: "2027-05-21T03:00:00.000Z",
    own: false,
    ...overrides,
  });

  it("ditarik, bisa ditandai amplopnya, tetapi isinya tidak bisa diubah", async () => {
    const pushes = serve([remote()]);
    await syncBuwuh();
    const [row] = await visibleEntries();
    expect(row).toMatchObject({ name: "Bu Wagiyem", own: false });
    expect(await countPending()).toBe(0);
    if (!row) throw new Error("tidak tertarik");
    expect(canEdit(row, Date.parse(row.recordedAt))).toBe(false);
    await markEnvelope(row.id);
    await syncBuwuh();
    expect(pushes[0]?.envelopes).toMatchObject([{ entryId: row.id }]);
  });

  it("tarikan tidak menimpa ubahan dan amplop yang belum terkirim", async () => {
    const id = await addEntry(draft());
    serve();
    await syncBuwuh();
    await setBuwuhMeta("pullRev", 0);
    const lain = {
      id: "01980000-0000-7000-8000-0000000000aa",
      at: "2027-05-21T05:00:00.000Z",
      undone: false,
    };
    // Ubahan dibuat tepat saat putaran sinkron berjalan, setelah antreannya dibaca.
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith("/config")) return json({ catalog: [] });
      await updateEntry(id, draft("Mbah Sarmini"));
      await markEnvelope(id);
      return json({
        entries: [remote({ id, name: "Mbah Sarmi", own: true, envelopes: [lain] })],
        rev: 6,
        more: false,
      });
    });
    await syncBuwuh();
    const row = await buwuhDb.entries.get(id);
    expect(row).toMatchObject({ name: "Mbah Sarmini", version: 2, syncedVersion: 1 });
    expect(row?.envelopes).toHaveLength(2);
    expect(await countPending()).toBe(1);
  });

  it("dihapus di admin: hilang dari HP, kecuali masih ada yang belum terkirim", async () => {
    const a = remote();
    serve([a]);
    await syncBuwuh();
    await setBuwuhMeta("pullRev", 0);
    serve([{ id: a.id, deleted: true }]);
    await syncBuwuh();
    expect(await buwuhDb.entries.count()).toBe(0);
  });
});

describe("naik dari versi lama", () => {
  it("catatan belum terkirim dan uangnya tidak hilang", async () => {
    const uang = "01980000-0000-7000-8000-000000000011";
    const barang = "01980000-0000-7000-8000-000000000012";
    buwuhDb.close();
    await Dexie.delete("wedding-buwuh");
    const old = new Dexie("wedding-buwuh");
    old.version(1).stores({ entries: "id, recordedAt", meta: "key" });
    const base = { address: "Dsn Krajan", recordedAt: "2027-05-21T03:00:00.000Z", deleted: false };
    await old.table("entries").bulkAdd([
      {
        ...base,
        id: uang,
        name: "Pak A",
        amount: 50_000,
        items: [],
        version: 2,
        syncedVersion: 1,
      },
      { ...base, id: barang, name: "Bu B", amount: 0, items: gula, version: 1, syncedVersion: 1 },
    ]);
    await old.table("meta").bulkAdd([
      { key: "auth", value: { token: "tok", deviceId: "d", deviceName: "Meja" } },
      { key: "mode", value: "uang" },
    ]);
    old.close();

    await buwuhDb.open();
    expect(await getBuwuhMeta("auth")).toMatchObject({ token: "tok" });
    expect(await countPending()).toBe(1);
    const pushes = serve();
    await syncBuwuh();
    expect(pushes[0]?.entries).toMatchObject([
      {
        id: uang,
        version: 2,
        amount: 50_000,
        gender: null,
        envelopes: [{ id: uang, at: base.recordedAt, undone: false }],
      },
    ]);
    expect(await countPending()).toBe(0);
    expect(await buwuhDb.entries.get(barang)).toMatchObject({ items: gula, envelopes: [] });
  });
});

describe("tabel barang", () => {
  const catalog = [
    { name: "Gula", unit: "kg" },
    { name: "Beras", unit: "kg" },
    { name: "Bihun", unit: "bungkus" },
  ];
  const beras = { name: "beras", quantity: 0.5, unit: "karung" };
  const telur = { name: "Telur", quantity: 2, unit: "kg" };

  it("kolomnya barang yang pernah diterima, urut daftar barang", () => {
    const names = goodsColumns([{ items: [beras, telur] }, { items: gula }], catalog);
    expect(names.map((column) => column.name)).toEqual(["Gula", "Beras"]);
  });

  it("isi sel: jumlah, satuan hanya bila berbeda dari kolomnya, kosong bila tidak ada", () => {
    const [kolomGula, kolomBeras] = catalog;
    if (!kolomGula || !kolomBeras) throw new Error("kolom");
    expect(goodsCell([{ name: "Gula", quantity: 5, unit: "kg" }], kolomGula)).toBe("5");
    expect(goodsCell([beras], kolomBeras)).toBe("0,5 karung");
    expect(goodsCell([beras], kolomGula)).toBe("");
    const dua = [{ name: "Beras", quantity: 17.5, unit: "kg" }, beras];
    expect(goodsCell(dua, kolomBeras)).toBe("17,5 + 0,5 karung");
  });

  it("barang di luar daftar tetap terlihat", () => {
    expect(otherGoods([beras, telur], catalog)).toEqual([telur]);
  });

  it("total urut daftar barang, satuan berbeda ditulis berdampingan", () => {
    const kg = { name: "Beras", quantity: 17.5, unit: "kg" };
    const manis = { name: "Gula", quantity: 6, unit: "kg" };
    expect(goodsTotals([kg, telur, beras, manis], catalog)).toEqual([
      ["Gula", "6 kg"],
      ["Beras", "17,5 kg + 0,5 karung"],
    ]);
  });
});
