import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, okSchema, request, withBody } from "./api.js";
import { settleAll } from "./settle.js";

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("request", () => {
  it("ketukan ganda pada satu tombol hanya terkirim sekali", async () => {
    const fetch = vi.fn(async () => respond({ ok: true }));
    vi.stubGlobal("fetch", fetch);
    const send = (name: string) =>
      request("/v1/admin/devices", okSchema, withBody("POST", { name }));

    await Promise.all([send("HP A"), send("HP A"), send("HP B")]);
    expect(fetch).toHaveBeenCalledTimes(2);
    // Sesudah jawabannya tiba, isi yang sama adalah kiriman baru.
    await send("HP A");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("kiriman yang gagal bisa langsung diulang, dan GET tidak digabung", async () => {
    const fetch = vi
      .fn<() => Promise<Response>>()
      .mockRejectedValueOnce(new TypeError("putus"))
      .mockImplementation(async () => respond({ ok: true }));
    vi.stubGlobal("fetch", fetch);
    const send = () => request("/v1/admin/x", okSchema, withBody("POST", {}));
    await expect(send()).rejects.toBeInstanceOf(ApiError);
    await expect(send()).resolves.toEqual({ ok: true });
    await Promise.all([request("/v1/a", okSchema), request("/v1/a", okSchema)]);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});

describe("settleAll", () => {
  const fail = (status: number) => Promise.reject(new ApiError(status, "NOT_FOUND", "galat"));

  it("baris yang sudah tidak ada dianggap beres", async () => {
    const run = (id: string) => (id === "b" ? fail(404) : Promise.resolve(id));
    await expect(settleAll(["a", "b", "c"], run)).resolves.toEqual(["a", "c"]);
  });

  it("galat lain dilempar setelah sisanya dikerjakan", async () => {
    const done: string[] = [];
    const run = async (id: string) => (id === "a" ? fail(500) : done.push(id));
    await expect(settleAll(["a", "b"], run)).rejects.toMatchObject({ status: 500 });
    expect(done).toEqual(["b"]);
  });
});
