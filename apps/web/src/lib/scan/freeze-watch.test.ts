import { afterEach, describe, expect, it, vi } from "vitest";
import { FreezeWatch } from "./freeze-watch.js";

function setup(pixels: () => string | null) {
  let frame = () => {};
  const video = {
    requestVideoFrameCallback: (callback: () => void) => {
      frame = callback;
      return 0;
    },
  } as unknown as HTMLVideoElement;
  const clock = vi.spyOn(performance, "now");
  const watch = new FreezeWatch(video, pixels);
  return {
    watch,
    frameAt: (at: number) => {
      clock.mockReturnValue(at);
      frame();
    },
  };
}

describe("FreezeWatch", () => {
  afterEach(() => vi.restoreAllMocks());

  it("gambar yang terus datang tidak pernah dianggap beku", () => {
    const { watch, frameAt } = setup(() => "sama");
    for (let t = 0; t < 30_000; t += 100) {
      frameAt(t);
      expect(watch.isFrozen(t + 50)).toBe(false);
    }
  });

  it("tidak ada gambar baru dan isinya persis sama: beku", () => {
    const { watch, frameAt } = setup(() => "sama");
    frameAt(0);
    expect(watch.isFrozen(2_900)).toBe(false);
    expect(watch.isFrozen(3_000)).toBe(false);
    expect(watch.isFrozen(3_500)).toBe(false);
    expect(watch.isFrozen(4_000)).toBe(true);
  });

  it("isinya masih berubah: kameranya hidup walau peramban tidak mengabari", () => {
    let n = 0;
    const { watch, frameAt } = setup(() => String(n++));
    frameAt(0);
    for (let t = 3_000; t < 30_000; t += 500) expect(watch.isFrozen(t)).toBe(false);
  });

  it("peramban tanpa pemberitahuan gambar tidak diawasi", () => {
    const watch = new FreezeWatch({} as HTMLVideoElement, () => "sama");
    expect(watch.isFrozen(60_000)).toBe(false);
    expect(watch.isFrozen(70_000)).toBe(false);
  });

  it("hitungan dimulai lagi setelah pembacaan ditahan", () => {
    const { watch, frameAt } = setup(() => "sama");
    frameAt(0);
    watch.reset(10_000);
    expect(watch.isFrozen(12_900)).toBe(false);
    expect(watch.isFrozen(13_000)).toBe(false);
    expect(watch.isFrozen(14_000)).toBe(true);
  });
});
