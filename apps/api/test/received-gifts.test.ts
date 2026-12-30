import type { ReceivedGift, ReceivedGiftSummary } from "@wedding/shared";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { adminClient, createTestContext, loggedInClient } from "./helpers.js";

const ctx = createTestContext();
afterAll(() => ctx.close());

type Api = ReturnType<typeof adminClient>;
let api: Api;

const read = async <T>(res: Response) => (await res.json()) as T;

beforeEach(async () => {
  api = await loggedInClient(ctx);
});

async function add(body: Record<string, unknown>) {
  const res = await api.post("/received-gifts", body);
  return { res, gift: res.status === 201 ? (await read<{ gift: ReceivedGift }>(res)).gift : null };
}
const list = async (query = "") =>
  read<{ items: ReceivedGift[]; summary: ReceivedGiftSummary }>(
    await api.get(`/received-gifts${query}`),
  );

describe("hadiah masuk", () => {
  it("mencatat amplop, transfer, dan barang dengan tanggal bawaan hari ini (WIB)", async () => {
    const amplop = await add({ giverName: "  Pak Joko ", kind: "amplop", amount: 500_000 });
    expect(amplop.res.status).toBe(201);
    expect(amplop.gift).toMatchObject({
      giverName: "Pak Joko",
      kind: "amplop",
      amount: 500_000,
      itemDescription: null,
      thankedAt: null,
      recordedBy: "Ramli",
    });
    expect(amplop.gift?.receivedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const transfer = await add({
      giverName: "Sari",
      kind: "transfer",
      amount: 1_000_000,
      receivedOn: "2027-05-20",
      note: "BCA",
    });
    expect(transfer.gift).toMatchObject({ receivedOn: "2027-05-20", note: "BCA" });

    // Barang tidak menyimpan nominal; amplop tidak menyimpan nama barang.
    const barang = await add({
      giverName: "Budi",
      kind: "barang",
      itemDescription: "Rice cooker",
      amount: 999,
    });
    expect(barang.gift).toMatchObject({ amount: null, itemDescription: "Rice cooker" });
    const stray = await add({
      giverName: "X",
      kind: "amplop",
      amount: 10_000,
      itemDescription: "tidak dipakai",
    });
    expect(stray.gift?.itemDescription).toBeNull();

    expect((await list()).summary).toEqual({
      count: 4,
      amplopTotal: 510_000,
      transferTotal: 1_000_000,
      barangCount: 1,
      notThanked: 4,
    });
  });

  it("menolak isian yang tidak lengkap atau tidak masuk akal", async () => {
    const bad = async (body: Record<string, unknown>) => (await add(body)).res.status;
    expect(await bad({ giverName: "A", kind: "amplop" })).toBe(400);
    expect(await bad({ giverName: "A", kind: "transfer", amount: 0 })).toBe(400);
    expect(await bad({ giverName: "A", kind: "amplop", amount: -5 })).toBe(400);
    expect(await bad({ giverName: "A", kind: "amplop", amount: 1.5 })).toBe(400);
    expect(await bad({ giverName: "A", kind: "amplop", amount: 20_000_000_000 })).toBe(400);
    expect(await bad({ giverName: "A", kind: "barang" })).toBe(400);
    expect(await bad({ kind: "amplop", amount: 1000 })).toBe(400);
    expect(await bad({ giverName: "A", kind: "kripto", amount: 1000 })).toBe(400);
    expect(await bad({ giverName: "A", kind: "amplop", amount: 1000, receivedOn: "kemarin" })).toBe(
      400,
    );
    expect((await list()).summary.count).toBe(0);
  });

  it("memilih tamu terdaftar mengisi namanya, dan menolak tamu yang tidak ada", async () => {
    const guest = (
      await read<{ guest: { id: string } }>(
        await api.post("/guests", { displayName: "Bpk. Budi & Keluarga", phone: "0812-3456-7890" }),
      )
    ).guest;
    const linked = await add({ guestId: guest.id, kind: "amplop", amount: 200_000 });
    expect(linked.gift).toMatchObject({ guestId: guest.id, giverName: "Bpk. Budi & Keluarga" });
    // Nomor HP tamu tertaut ikut (untuk ucapan terima kasih); pemberi bebas tidak punya.
    expect(linked.gift?.phone).toMatch(/^\+?62812/);
    const free = await add({ giverName: "Orang Lain", kind: "amplop", amount: 1000 });
    expect(free.gift?.phone).toBeNull();

    const renamed = await add({
      guestId: guest.id,
      giverName: "Keluarga Budi",
      kind: "amplop",
      amount: 1000,
    });
    expect(renamed.gift?.giverName).toBe("Keluarga Budi");

    const ghost = await add({
      guestId: "00000000-0000-4000-8000-000000000000",
      kind: "amplop",
      amount: 1000,
    });
    expect(ghost.res.status).toBe(400);

    // Catatan tetap ada (dengan nama) saat tamunya dihapus; tamu terhapus tidak bisa dipilih lagi.
    await api.delete(`/guests/${guest.id}`);
    expect((await list()).items.find((g) => g.id === linked.gift?.id)?.giverName).toBe(
      "Bpk. Budi & Keluarga",
    );
    const archived = await add({ guestId: guest.id, kind: "amplop", amount: 1000 });
    expect(archived.res.status).toBe(400);

    // Catatan yang sudah tertaut tetap bisa diperbaiki walau tamunya sudah dihapus.
    const fixed = await api.put(`/received-gifts/${linked.gift?.id}`, {
      guestId: guest.id,
      giverName: "Bpk. Budi & Keluarga",
      kind: "amplop",
      amount: 750_000,
    });
    expect(fixed.status).toBe(200);
    expect((await read<{ gift: ReceivedGift }>(fixed)).gift.amount).toBe(750_000);
  });

  it("menyimpan HP pemberi bebas untuk ucapan terima kasih; HP tamu tertaut lebih diutamakan", async () => {
    const free = await add({
      giverName: "Pak Joko",
      giverPhone: "0812-9999-0000",
      kind: "amplop",
      amount: 1000,
    });
    expect(free.res.status).toBe(201);
    expect(free.gift).toMatchObject({ phone: "6281299990000", giverPhone: "6281299990000" });

    const bad = await api.post("/received-gifts", {
      giverName: "A",
      giverPhone: "12ab",
      kind: "amplop",
      amount: 1000,
    });
    expect(bad.status).toBe(400);
    expect(JSON.stringify(await read(bad))).toContain("Nomor HP tidak valid");

    const cleared = await api.put(`/received-gifts/${free.gift?.id}`, {
      giverName: "Pak Joko",
      giverPhone: "",
      kind: "amplop",
      amount: 1000,
    });
    expect((await read<{ gift: ReceivedGift }>(cleared)).gift).toMatchObject({
      phone: null,
      giverPhone: null,
    });

    const guest = (
      await read<{ guest: { id: string } }>(
        await api.post("/guests", { displayName: "Budi", phone: "0813-1111-2222" }),
      )
    ).guest;
    const linked = await add({
      guestId: guest.id,
      giverPhone: "0812-9999-0000",
      kind: "amplop",
      amount: 1000,
    });
    expect(linked.gift).toMatchObject({ phone: "6281311112222", giverPhone: "6281299990000" });

    // Tamu tertaut tanpa HP (hanya Instagram): nomor pada catatan yang dipakai.
    const igOnly = (
      await read<{ guest: { id: string } }>(
        await api.post("/guests", { displayName: "Sari", instagram: "@sari" }),
      )
    ).guest;
    const fallback = await add({
      guestId: igOnly.id,
      giverPhone: "0812-7777-0000",
      kind: "amplop",
      amount: 1000,
    });
    expect(fallback.gift?.phone).toBe("6281277770000");
  });

  it("menyaring menurut jenis, status terima kasih, dan pencarian; ringkasan tidak ikut tersaring", async () => {
    const a = (await add({ giverName: "Pak Joko", kind: "amplop", amount: 100_000 })).gift;
    await add({ giverName: "Bu Sari", kind: "transfer", amount: 200_000 });
    await add({ giverName: "Budi", kind: "barang", itemDescription: "Blender" });

    const thanked = await api.post(`/received-gifts/${a?.id}/thanked`, { thanked: true });
    expect((await read<{ gift: ReceivedGift }>(thanked)).gift.thankedAt).not.toBeNull();

    expect((await list("?kind=transfer")).items.map((g) => g.giverName)).toEqual(["Bu Sari"]);
    expect((await list("?thanked=true")).items.map((g) => g.giverName)).toEqual(["Pak Joko"]);
    expect((await list("?thanked=false")).items).toHaveLength(2);
    expect((await list("?q=jok")).items).toHaveLength(1);
    expect((await list("?q=blend")).items.map((g) => g.giverName)).toEqual(["Budi"]);
    const filtered = await list("?kind=barang");
    expect(filtered.items).toHaveLength(1);
    expect(filtered.summary).toMatchObject({ count: 3, notThanked: 2 });

    const undo = await api.post(`/received-gifts/${a?.id}/thanked`, { thanked: false });
    expect((await read<{ gift: ReceivedGift }>(undo)).gift.thankedAt).toBeNull();
  });

  it("mengubah (termasuk jenis) dan menghapus catatan; urutan terbaru dulu", async () => {
    const old = (
      await add({ giverName: "Lama", kind: "amplop", amount: 1000, receivedOn: "2027-05-01" })
    ).gift;
    const recent = (
      await add({ giverName: "Baru", kind: "amplop", amount: 2000, receivedOn: "2027-05-21" })
    ).gift;
    expect((await list()).items.map((g) => g.id)).toEqual([recent?.id, old?.id]);

    const changed = await api.put(`/received-gifts/${old?.id}`, {
      giverName: "Lama",
      kind: "barang",
      itemDescription: "Set piring",
      receivedOn: "2027-05-01",
    });
    expect((await read<{ gift: ReceivedGift }>(changed)).gift).toMatchObject({
      kind: "barang",
      amount: null,
      itemDescription: "Set piring",
    });
    expect(
      (await api.put(`/received-gifts/${old?.id}`, { giverName: "Lama", kind: "amplop" })).status,
    ).toBe(400);

    expect((await api.delete(`/received-gifts/${old?.id}`)).status).toBe(200);
    expect((await api.delete(`/received-gifts/${old?.id}`)).status).toBe(404);
    expect(
      (
        await api.put(`/received-gifts/${old?.id}`, {
          giverName: "x",
          kind: "barang",
          itemDescription: "y",
        })
      ).status,
    ).toBe(404);
    expect((await api.post(`/received-gifts/${old?.id}/thanked`, { thanked: true })).status).toBe(
      404,
    );
  });

  it("mengekspor CSV: angka polos, tanda terima kasih, filter yang sama, dan sel aman dari rumus", async () => {
    await add({ giverName: "Pak Joko", kind: "amplop", amount: 500_000, receivedOn: "2027-05-21" });
    await add({
      giverName: '=HYPERLINK("http://jahat")',
      kind: "transfer",
      amount: 1_250_000,
      note: "BCA, titipan Bu Tini",
      receivedOn: "2027-05-20",
    });
    const rice = (await add({ giverName: "Budi", kind: "barang", itemDescription: "Rice cooker" }))
      .gift;
    await api.post(`/received-gifts/${rice?.id}/thanked`, { thanked: true });

    const res = await api.get("/received-gifts/export.csv");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain("hadiah-masuk.csv");
    const bytes = new Uint8Array(await res.arrayBuffer());
    // BOM UTF-8 di awal agar Excel membaca huruf non-ASCII dengan benar (text() membuangnya).
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes).slice(1);
    expect(csv.startsWith("tanggal_diterima,pemberi,jenis,nominal,barang,catatan,")).toBe(true);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(4);
    expect(csv).toContain("2027-05-21,Pak Joko,Amplop (tunai),500000,,,tidak,,Ramli");
    expect(csv).toContain('"BCA, titipan Bu Tini"');
    expect(csv).toContain(",1250000,");
    // Rumus dinetralkan dengan awalan apostrof.
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).not.toMatch(/,=HYPERLINK/);
    const barangLine = lines.find((l) => l.includes("Rice cooker")) ?? "";
    expect(barangLine).toMatch(/,ya,\d{4}-\d{2}-\d{2},Ramli$/);

    const onlyTransfer = await (await api.get("/received-gifts/export.csv?kind=transfer")).text();
    expect(onlyTransfer.trim().split("\n")).toHaveLength(2);
    const notThanked = await (await api.get("/received-gifts/export.csv?thanked=false")).text();
    expect(notThanked).not.toContain("Rice cooker");
  });

  it("ekspor Excel: nominal berupa sel angka, teks apa adanya, mengikuti filter", async () => {
    await api.post("/received-gifts", {
      giverName: "=HYPERLINK(1)",
      kind: "transfer",
      amount: 1_250_000,
      receivedOn: "2027-05-21",
    });
    await api.post("/received-gifts", {
      giverName: "Bu Tini",
      kind: "barang",
      item: "Rice cooker",
    });
    const res = await api.get("/received-gifts/export.xlsx?kind=transfer");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toMatch(/hadiah-masuk-.*\.xlsx/);
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const sheet = strFromU8(files["xl/worksheets/sheet1.xml"] ?? new Uint8Array());
    expect(sheet).toContain('s="3"><v>1250000</v></c>');
    expect(sheet).toContain(">=HYPERLINK(1)<");
    expect(sheet).not.toContain("Rice cooker");
  });

  it("Instagram: dari tamu tertaut, atau diisi sendiri dan dinormalisasi", async () => {
    const guest = await read<{ guest: { id: string } }>(
      await api.post("/guests", { displayName: "Sari", instagram: "@Sari.Ok" }),
    );
    const linked = await add({ guestId: guest.guest.id, kind: "amplop", amount: 100_000 });
    expect(linked.gift).toMatchObject({ instagram: "sari.ok", giverInstagram: null });

    const free = await add({
      giverName: "Dewi",
      giverInstagram: "https://instagram.com/Dewi_A/",
      kind: "amplop",
      amount: 50_000,
    });
    expect(free.gift).toMatchObject({ instagram: "dewi_a", giverInstagram: "dewi_a" });

    const bad = await add({
      giverName: "X",
      giverInstagram: "bukan valid!",
      kind: "amplop",
      amount: 1,
    });
    expect(bad.res.status).toBe(400);
  });

  it("pesan terima kasih: bawaan null, disimpan, kosong kembali ke bawaan", async () => {
    const get = async () =>
      read<{ body: string | null }>(await api.get("/received-gifts/thanks-template"));
    expect(await get()).toEqual({ body: null });

    const saved = await api.put("/received-gifts/thanks-template", {
      body: "  Terima kasih {panggilan}  ",
    });
    expect(saved.status).toBe(200);
    expect(await read(saved)).toEqual({ body: "Terima kasih {panggilan}" });
    expect(await get()).toEqual({ body: "Terima kasih {panggilan}" });

    await api.put("/received-gifts/thanks-template", { body: "Ubah lagi" });
    expect(await get()).toEqual({ body: "Ubah lagi" });

    await api.put("/received-gifts/thanks-template", { body: "   " });
    expect(await get()).toEqual({ body: null });

    const tooLong = await api.put("/received-gifts/thanks-template", { body: "x".repeat(4001) });
    expect(tooLong.status).toBe(400);
  });

  it("memerlukan login admin", async () => {
    const anonymous = adminClient(ctx.makeApp(), "");
    expect((await anonymous.get("/received-gifts")).status).toBe(401);
    expect((await anonymous.get("/received-gifts/export.csv")).status).toBe(401);
    expect((await anonymous.get("/received-gifts/export.xlsx")).status).toBe(401);
    expect(
      (await anonymous.post("/received-gifts", { giverName: "A", kind: "amplop", amount: 1000 }))
        .status,
    ).toBe(401);
  });
});
