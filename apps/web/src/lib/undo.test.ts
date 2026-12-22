import { describe, expect, it } from "vitest";
import { undoIdsOf } from "./undo";

describe("undoIdsOf", () => {
  it("mengambil id dari satu atau beberapa jawaban hapus", () => {
    expect(undoIdsOf({ ok: true, undoId: "a" })).toEqual(["a"]);
    expect(
      undoIdsOf([
        { ok: true, undoId: "a" },
        { ok: true, undoId: "b" },
      ]),
    ).toEqual(["a", "b"]);
  });

  it("kosong untuk jawaban lain", () => {
    for (const data of [undefined, null, "x", 3, [], { ok: true }, { ok: true, undoId: null }]) {
      expect(undoIdsOf(data)).toEqual([]);
    }
  });
});
