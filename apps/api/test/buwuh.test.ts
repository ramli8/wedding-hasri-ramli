import { randomUUID } from "node:crypto";
import {
  type BuwuhDeviceEntry,
  type BuwuhEntry,
  type BuwuhEnvelopePush,
  type BuwuhListResponse,
  type BuwuhPullResponse,
  DEFAULT_BUWUH_CATALOG,
  type Device,
  SYNC_PROTOCOL_VERSION,
  SYNC_VERSION_HEADER,
} from "@wedding/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type adminClient, createTestContext, loggedInClient } from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

type App = ReturnType<typeof ctx.makeApp>;
let app: App;
let api: ReturnType<typeof adminClient>;

const read = async <T>(res: Response) => (await res.json()) as T;

beforeEach(async () => {
  api = await loggedInClient(ctx);
  app = ctx.makeApp();
});

async function pair(name = "HP Meja Buwuh", kind: "buwuh" | "scanner" | "booth" = "buwuh") {
  const created = await read<{ pairingCode: string; device: Device }>(
    await api.post("/devices", { name, kind }),
  );
  const paired = await app.request("/api/v1/device/pair", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [SYNC_VERSION_HEADER]: String(SYNC_PROTOCOL_VERSION),
    },
    body: JSON.stringify({ code: created.pairingCode, kind }),
  });
  expect(paired.status).toBe(200);
  const { token } = await read<{ token: string }>(paired);
  return { id: created.device.id, token };
}

const push = (
  token: string,
  entries: BuwuhDeviceEntry[],
  pending = entries.length,
  envelopes: BuwuhEnvelopePush[] = [],
) =>
  app.request("/api/v1/buwuh/push", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ entries, envelopes, pending }),
  });

const pull = async (token: string, sinceRev = 0) => {
  const res = await app.request(`/api/v1/buwuh/entries?sinceRev=${sinceRev}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(res.status).toBe(200);
  return read<BuwuhPullResponse>(res);
};

/** Catatan dari aplikasi versi lama: uang dicatat di meja, tanpa jenis kelamin dan tanda amplop. */
const entry = (overrides: Partial<Extract<BuwuhDeviceEntry, { deleted: false }>> = {}) =>
  ({
    id: randomUUID(),
    version: 1,
    recordedAt: new Date().toISOString(),
    deleted: false,
    name: "Mbah Sarmi",
    address: "RT 02 Dusun Krajan",
    amount: 50_000,
    items: [],
    ...overrides,
  }) satisfies BuwuhDeviceEntry;

const gula = [{ name: "Gula", quantity: 3, unit: "kg" }];
const envelope = (at = new Date().toISOString()) => ({ id: randomUUID(), at, undone: false });

/** Catatan dari aplikasi sekarang. */
const giver = (
  gender: "perempuan" | "laki-laki",
  overrides: Partial<Extract<BuwuhDeviceEntry, { deleted: false }>> = {},
) =>
  ({
    id: randomUUID(),
    version: 1,
    recordedAt: new Date().toISOString(),
    deleted: false,
    name: gender === "perempuan" ? "Bu Wagiyem" : "Pak Slamet",
    address: "Dsn Krajan",
    gender,
    items: gender === "perempuan" ? gula : [],
    envelopes: gender === "perempuan" ? [] : [envelope()],
    ...overrides,
  }) satisfies BuwuhDeviceEntry;

const list = async () => read<BuwuhListResponse>(await api.get("/buwuh"));

describe("HP meja buwuh", () => {
  it("menolak token scanner dan booth, dan token buwuh di /sync", async () => {
    const scanner = await pair("HP Pintu", "scanner");
    expect((await push(scanner.token, [entry()])).status).toBe(403);
    const booth = await pair("Laptop", "booth");
    expect((await push(booth.token, [entry()])).status).toBe(403);

    const meja = await pair();
    const snapshot = await app.request("/api/v1/sync/snapshot", {
      headers: {
        authorization: `Bearer ${meja.token}`,
        [SYNC_VERSION_HEADER]: String(SYNC_PROTOCOL_VERSION),
      },
    });
    expect(snapshot.status).toBe(403);
  });

  it("mengirim daftar barang bawaan sampai admin mengaturnya", async () => {
    const meja = await pair();
    const config = async () =>
      read<{ catalog: unknown[] }>(
        await app.request("/api/v1/buwuh/config", {
          headers: { authorization: `Bearer ${meja.token}` },
        }),
      );
    expect((await config()).catalog).toEqual(DEFAULT_BUWUH_CATALOG);

    const saved = await api.put("/buwuh/catalog", {
      items: [
        { name: "Beras", unit: "kg" },
        { name: "Gula", unit: "kg" },
      ],
    });
    expect(saved.status).toBe(200);
    expect((await config()).catalog).toEqual([
      { name: "Beras", unit: "kg" },
      { name: "Gula", unit: "kg" },
    ]);

    const dup = await api.put("/buwuh/catalog", {
      items: [
        { name: "Beras", unit: "kg" },
        { name: "beras", unit: "karung" },
      ],
    });
    expect(dup.status).toBe(400);
  });

  it("menyimpan catatan, kirim ulang tidak menggandakan, dan mencatat status perangkat", async () => {
    const meja = await pair();
    const a = entry();
    const b = entry({
      name: "Pak Darto",
      amount: 0,
      items: [{ name: "Gula", quantity: 2, unit: "kg" }],
    });

    const res = await push(meja.token, [a, b], 3);
    expect(res.status).toBe(200);
    expect((await read<{ accepted: unknown[] }>(res)).accepted).toEqual([
      { id: a.id, version: 1 },
      { id: b.id, version: 1 },
    ]);
    expect((await push(meja.token, [a])).status).toBe(200);

    const { items, summary } = await list();
    expect(items).toHaveLength(2);
    expect(items.find((item) => item.id === a.id)?.deviceName).toBe("HP Meja Buwuh");
    expect(summary.amountTotal).toBe(50_000);
    expect(summary.goods).toEqual([{ name: "Gula", unit: "kg", quantity: 2, givers: 1 }]);

    const devices = await read<{ items: Device[] }>(await api.get("/devices"));
    const device = devices.items.find((d) => d.id === meja.id);
    expect(device?.lastSyncAt).not.toBeNull();
  });

  it("menolak catatan kosong dan laki-laki dengan barang", async () => {
    const meja = await pair();
    expect((await push(meja.token, [entry({ amount: 0, items: [] })])).status).toBe(400);
    expect((await push(meja.token, [giver("perempuan", { items: [] })])).status).toBe(400);
    expect((await push(meja.token, [giver("laki-laki", { envelopes: [] })])).status).toBe(400);
    expect((await push(meja.token, [giver("laki-laki", { items: gula })])).status).toBe(400);
    expect((await list()).items).toHaveLength(0);
  });

  it("menerima ubahan versi lebih baru saja, dan hapus dari HP", async () => {
    const meja = await pair();
    const a = entry();
    await push(meja.token, [a]);
    await push(meja.token, [{ ...a, version: 3, amount: 100_000 }]);
    // Versi lama yang datang terlambat tidak menimpa.
    await push(meja.token, [{ ...a, version: 2, amount: 20_000 }]);
    expect((await list()).items[0]?.amount).toBe(100_000);

    await push(meja.token, [{ id: a.id, version: 4, recordedAt: a.recordedAt, deleted: true }]);
    expect((await list()).items).toHaveLength(0);
    // Isi versi lama setelah dihapus tidak memunculkannya kembali.
    await push(meja.token, [{ ...a, version: 3 }]);
    expect((await list()).items).toHaveLength(0);
  });

  it("hapus yang tiba sebelum isinya tetap terhapus", async () => {
    const meja = await pair();
    const a = entry();
    await push(meja.token, [{ id: a.id, version: 2, recordedAt: a.recordedAt, deleted: true }]);
    await push(meja.token, [a]);
    expect((await list()).items).toHaveLength(0);
  });

  it("ubahan admin mengunci catatan dari HP", async () => {
    const meja = await pair();
    const a = entry();
    await push(meja.token, [a]);
    const edited = await api.put(`/buwuh/${a.id}`, {
      name: "Mbah Sarmini",
      address: "RT 02 Dusun Krajan",
      amount: 50_000,
      items: [],
      note: "nama dibetulkan",
    });
    expect(edited.status).toBe(200);

    const res = await push(meja.token, [{ ...a, version: 2, name: "Salah" }]);
    expect((await read<{ accepted: unknown[] }>(res)).accepted).toEqual([{ id: a.id, version: 2 }]);
    const [item] = (await list()).items;
    expect(item?.name).toBe("Mbah Sarmini");
    expect(item?.editedAt).not.toBeNull();
  });

  it("HP lain tidak bisa menimpa catatan HP pertama", async () => {
    const satu = await pair("Meja 1");
    const dua = await pair("Meja 2");
    const a = entry();
    await push(satu.token, [a]);
    await push(dua.token, [{ ...a, version: 5, name: "Penyusup" }]);
    expect((await list()).items[0]?.name).toBe("Mbah Sarmi");
  });
});

describe("amplop", () => {
  it("perempuan: barang saat datang, amplop setelah makan; laki-laki langsung amplop", async () => {
    const meja = await pair();
    const bu = giver("perempuan");
    const pak = giver("laki-laki");
    await push(meja.token, [bu, pak]);
    let { items, summary } = await list();
    expect(items.find((i) => i.id === bu.id)).toMatchObject({
      gender: "perempuan",
      items: gula,
      envelopeAt: null,
      amount: 0,
    });
    expect(items.find((i) => i.id === pak.id)).toMatchObject({
      gender: "laki-laki",
      items: [],
      envelopeAt: pak.envelopes[0]?.at,
      amount: 0,
    });
    expect(summary).toMatchObject({ count: 2, envelopes: 1, envelopesOpened: 0, amountTotal: 0 });

    const mark = envelope();
    const res = await push(meja.token, [], 1, [{ entryId: bu.id, ...mark }]);
    expect(await read<{ envelopes: string[] }>(res)).toMatchObject({ envelopes: [mark.id] });
    ({ items, summary } = await list());
    expect(items.find((i) => i.id === bu.id)?.envelopeAt).toBe(mark.at);
    expect(items.find((i) => i.id === bu.id)?.items).toEqual(gula);
    expect(summary.envelopes).toBe(2);

    // Kiriman ulang tidak menggandakan; mengurungkan mengembalikannya seperti semula.
    await push(meja.token, [], 1, [{ entryId: bu.id, ...mark }]);
    await push(meja.token, [], 1, [{ entryId: bu.id, ...mark, undone: true }]);
    await push(meja.token, [], 1, [{ entryId: bu.id, ...mark }]);
    expect((await list()).items.find((i) => i.id === bu.id)?.envelopeAt).toBeNull();
  });

  it("tanda amplop untuk catatan yang belum dikenal tidak diakui", async () => {
    const meja = await pair();
    const res = await push(meja.token, [], 1, [{ entryId: randomUUID(), ...envelope() }]);
    expect((await read<{ envelopes: string[] }>(res)).envelopes).toEqual([]);
  });

  it("mengurungkan amplop tidak pernah membuat catatan kosong", async () => {
    const meja = await pair();
    const pak = giver("laki-laki");
    await push(meja.token, [pak]);
    const [mark] = pak.envelopes;
    if (!mark) throw new Error("tanpa amplop");
    const res = await push(meja.token, [], 1, [{ entryId: pak.id, ...mark, undone: true }]);
    expect(res.status).toBe(200);
    expect((await list()).items[0]?.envelopeAt).toBe(mark.at);
  });
});

describe("dua HP", () => {
  it("nama dari HP 1 bisa ditandai amplopnya di HP 2, tanpa nominal", async () => {
    const satu = await pair("Meja 1");
    const dua = await pair("Meja 2");
    const bu = giver("perempuan");
    await push(satu.token, [bu]);

    const first = await pull(dua.token);
    expect(first.entries).toEqual([
      {
        id: bu.id,
        deleted: false,
        name: bu.name,
        address: bu.address,
        gender: "perempuan",
        items: gula,
        envelopes: [],
        version: 1,
        recordedAt: bu.recordedAt,
        own: false,
      },
    ]);
    expect(first.more).toBe(false);
    expect((await pull(satu.token)).entries[0]).toMatchObject({ own: true });

    const mark = envelope();
    await push(dua.token, [], 1, [{ entryId: bu.id, ...mark }]);
    await api.put(`/buwuh/${bu.id}/amount`, { amount: 75_000 });
    const next = await pull(satu.token, first.rev);
    expect(next.entries).toHaveLength(1);
    expect(next.entries[0]).toMatchObject({ id: bu.id, envelopes: [mark] });
    expect(JSON.stringify(next)).not.toContain("75000");
    expect((await pull(satu.token, next.rev)).entries).toEqual([]);
  });

  it("urungkan di satu HP tidak menghapus amplop yang diterima HP lain", async () => {
    const satu = await pair("Meja 1");
    const dua = await pair("Meja 2");
    const bu = giver("perempuan");
    await push(satu.token, [bu]);
    const salah = envelope("2027-05-21T05:00:00.000Z");
    const benar = envelope("2027-05-21T05:01:00.000Z");
    await push(satu.token, [], 1, [{ entryId: bu.id, ...salah }]);
    await push(dua.token, [], 1, [{ entryId: bu.id, ...benar }]);
    await push(satu.token, [], 1, [{ entryId: bu.id, ...salah, undone: true }]);
    expect((await list()).items[0]?.envelopeAt).toBe(benar.at);
  });

  it("hapus dan pengembaliannya sampai ke HP lain", async () => {
    const satu = await pair("Meja 1");
    const dua = await pair("Meja 2");
    const bu = giver("perempuan");
    await push(satu.token, [bu]);
    const { rev } = await pull(dua.token);
    const { undoId } = await read<{ undoId: string }>(await api.delete(`/buwuh/${bu.id}`));
    const gone = await pull(dua.token, rev);
    expect(gone.entries).toEqual([{ id: bu.id, deleted: true }]);
    await api.post(`/undo/${undoId}`);
    expect((await pull(dua.token, gone.rev)).entries[0]).toMatchObject({
      id: bu.id,
      deleted: false,
    });
  });

  it("amplop dari HP 2 mengembalikan catatan yang sementara itu dihapus HP 1", async () => {
    const satu = await pair("Meja 1");
    const dua = await pair("Meja 2");
    const bu = giver("perempuan");
    await push(satu.token, [bu]);
    await push(satu.token, [{ id: bu.id, version: 2, recordedAt: bu.recordedAt, deleted: true }]);
    await push(dua.token, [], 1, [{ entryId: bu.id, ...envelope() }]);
    expect((await list()).items[0]).toMatchObject({ id: bu.id, name: bu.name });
  });

  it("penanda tarikan yang lebih baru dari server mengulang dari awal", async () => {
    const meja = await pair();
    await push(meja.token, [giver("perempuan")]);
    const { rev } = await pull(meja.token);
    expect((await pull(meja.token, rev + 100)).entries).toHaveLength(1);
  });
});

describe("nominal admin", () => {
  it("tidak tertimpa ubahan HP, dan tidak mengunci barang atau amplop", async () => {
    const satu = await pair("Meja 1");
    const dua = await pair("Meja 2");
    const bu = giver("perempuan");
    await push(satu.token, [bu]);
    const mark = envelope();
    await push(dua.token, [], 1, [{ entryId: bu.id, ...mark }]);
    const saved = await api.put(`/buwuh/${bu.id}/amount`, { amount: 150_000 });
    expect(saved.status).toBe(200);
    expect((await read<{ entry: BuwuhEntry }>(saved)).entry).toMatchObject({
      amount: 150_000,
      envelopeAt: mark.at,
      editedAt: null,
    });

    const beras = [{ name: "Beras", quantity: 5, unit: "kg" }];
    await push(satu.token, [{ ...bu, version: 2, items: beras, envelopes: [] }]);
    await push(dua.token, [], 1, [{ entryId: bu.id, ...mark, undone: true }]);
    expect((await list()).items[0]).toMatchObject({
      items: beras,
      amount: 150_000,
      envelopeAt: mark.at,
    });
    // Catatan yang amplopnya sudah dibuka tidak bisa dihapus dari HP.
    const { rev } = await pull(satu.token);
    await push(satu.token, [{ id: bu.id, version: 3, recordedAt: bu.recordedAt, deleted: true }]);
    expect((await list()).items).toHaveLength(1);
    expect((await pull(satu.token, rev)).entries[0]).toMatchObject({ id: bu.id, deleted: false });
  });

  it("amplop dari HP tetap masuk walau isinya sudah diubah admin", async () => {
    const meja = await pair();
    const bu = giver("perempuan");
    await push(meja.token, [bu]);
    await api.put(`/buwuh/${bu.id}`, {
      name: "Bu Wagiyem Krajan",
      address: bu.address,
      gender: "perempuan",
      items: gula,
    });
    const mark = envelope();
    const { rev } = await pull(meja.token);
    await push(meja.token, [{ ...bu, version: 2, name: "Salah", envelopes: [mark] }]);
    expect((await list()).items[0]).toMatchObject({
      name: "Bu Wagiyem Krajan",
      envelopeAt: mark.at,
    });
    expect((await pull(meja.token, rev)).entries[0]).toMatchObject({ name: "Bu Wagiyem Krajan" });
  });

  it("formulir admin: isi berubah mengunci HP, nominal dan catatan saja tidak", async () => {
    const meja = await pair();
    const bu = giver("perempuan");
    await push(meja.token, [bu]);
    const form = { name: bu.name, address: bu.address, gender: "perempuan", items: gula };
    const put = async (body: unknown) =>
      (await read<{ entry: BuwuhEntry }>(await api.put(`/buwuh/${bu.id}`, body))).entry;

    expect(await put({ ...form, amount: 20_000, note: "amplop putih" })).toMatchObject({
      amount: 20_000,
      note: "amplop putih",
      editedAt: null,
    });
    expect((await put({ ...form, amount: 0, envelope: false })).envelopeAt).toBeNull();
    expect((await put({ ...form, envelope: true })).envelopeAt).not.toBeNull();
    expect((await put({ ...form, address: "Dsn Wetan" })).editedAt).not.toBeNull();

    // Perempuan yang amplopnya tidak ditandai di meja: nominalnya langsung diisi admin, bisa dikosongkan.
    await put({ ...form, amount: 0, envelope: false });
    const setAmount = async (amount: number) => {
      expect((await api.put(`/buwuh/${bu.id}/amount`, { amount })).status).toBe(200);
      return (await list()).items.find((item) => item.id === bu.id);
    };
    expect(await setAmount(50_000)).toMatchObject({
      amount: 50_000,
      envelopeAt: expect.any(String),
    });
    expect(await setAmount(0)).toMatchObject({ amount: 0, envelopeAt: null });

    const empty = { ...form, items: [], envelope: false };
    expect((await api.put(`/buwuh/${bu.id}`, empty)).status).toBe(400);
    const pak = { ...form, gender: "laki-laki", amount: 10_000 };
    expect((await api.put(`/buwuh/${bu.id}`, pak)).status).toBe(400);
  });
});

describe("aplikasi versi lama", () => {
  it("uang yang dicatat di meja menjadi amplop dengan nominalnya", async () => {
    const meja = await pair();
    const a = entry();
    await push(meja.token, [a]);
    expect((await list()).items[0]).toMatchObject({
      gender: null,
      amount: 50_000,
      envelopeAt: a.recordedAt,
    });
    // Salah pilih: diganti menjadi barang.
    await push(meja.token, [{ ...a, version: 2, amount: 0, items: gula }]);
    expect((await list()).items[0]).toMatchObject({ amount: 0, envelopeAt: null, items: gula });
  });

  it("kiriman tanpa kolom baru tetap diterima", async () => {
    const meja = await pair();
    const { id, version, recordedAt, name } = entry();
    const res = await app.request("/api/v1/buwuh/push", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${meja.token}` },
      body: JSON.stringify({
        entries: [{ id, version, recordedAt, name, address: null, amount: 5_000, deleted: false }],
        pending: 1,
      }),
    });
    expect(res.status).toBe(200);
    expect((await list()).items[0]?.amount).toBe(5_000);
  });

  it("nominal yang sudah dibetulkan admin tidak ditimpa", async () => {
    const meja = await pair();
    const a = entry();
    await push(meja.token, [a]);
    await api.put(`/buwuh/${a.id}/amount`, { amount: 60_000 });
    await push(meja.token, [{ ...a, version: 2, amount: 20_000 }]);
    expect((await list()).items[0]).toMatchObject({ amount: 60_000, envelopeAt: a.recordedAt });
  });
});

describe("admin buwuh", () => {
  it("tambah, ubah, hapus, rekap, dan ekspor Excel", async () => {
    const created = await api.post("/buwuh", {
      name: "Bu Lastri",
      address: "Dusun Wetan",
      amount: 0,
      items: [
        { name: "Beras", quantity: 2.5, unit: "kg" },
        { name: "Mie kuning", quantity: 3, unit: "bungkus" },
      ],
    });
    expect(created.status).toBe(201);
    const { entry: saved } = await read<{ entry: { id: string } }>(created);
    await api.post("/buwuh", {
      name: "Pak Kasno",
      items: [{ name: "beras", quantity: 5, unit: "KG" }],
    });
    await api.post("/buwuh", { name: "Pak Darmo", amount: 30_000 });

    const { summary } = await list();
    expect(summary.count).toBe(3);
    expect(summary.amountTotal).toBe(30_000);
    expect(summary.goods[0]).toEqual({ name: "Beras", unit: "kg", quantity: 7.5, givers: 2 });

    expect((await api.post("/buwuh", { name: "Kosong", amount: 0, items: [] })).status).toBe(400);
    const both = await api.post("/buwuh", {
      name: "Bu Siti",
      gender: "perempuan",
      amount: 10_000,
      items: gula,
    });
    expect(both.status).toBe(201);
    expect((await read<{ entry: BuwuhEntry }>(both)).entry.envelopeAt).not.toBeNull();
    expect((await list()).summary).toMatchObject({ envelopes: 2, envelopesOpened: 2 });

    // Formulir Ubah yang tidak menyentuh nominal tidak menghapus isian admin lain.
    const { entry: siti } = await read<{ entry: BuwuhEntry }>(
      await api.put(`/buwuh/${(await list()).items.find((e) => e.name === "Bu Siti")?.id}`, {
        name: "Bu Siti Aminah",
        gender: "perempuan",
        items: gula,
      }),
    );
    expect(siti).toMatchObject({ name: "Bu Siti Aminah", amount: 10_000 });
    expect(siti.envelopeAt).not.toBeNull();

    const xlsx = await api.get("/buwuh/export.xlsx");
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers.get("content-type")).toContain("spreadsheetml");

    expect((await api.delete(`/buwuh/${saved.id}`)).status).toBe(200);
    expect((await list()).summary.count).toBe(3);
    expect((await api.delete(`/buwuh/${saved.id}`)).status).toBe(404);
  });

  it("perlu login admin", async () => {
    const res = await ctx.makeApp().request("/api/v1/admin/buwuh");
    expect(res.status).toBe(401);
  });
});
