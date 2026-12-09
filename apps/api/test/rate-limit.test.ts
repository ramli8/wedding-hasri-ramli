import { describe, expect, it } from "vitest";
import { FailureLimiter, limiterKey, RequestCounter } from "../src/auth/rate-limit.js";

describe("FailureLimiter", () => {
  it("memblokir setelah batas percobaan gagal tercapai", () => {
    const limiter = new FailureLimiter({ max: 3, windowMs: 1000 });
    for (let i = 0; i < 2; i++) limiter.recordFailure("a");
    expect(limiter.isBlocked("a")).toBe(false);
    limiter.recordFailure("a");
    expect(limiter.isBlocked("a")).toBe(true);
    expect(limiter.isBlocked("b")).toBe(false);
  });

  it("melepas blokir setelah jendela waktu lewat", () => {
    let now = 0;
    const limiter = new FailureLimiter({ max: 2, windowMs: 1000 }, () => now);
    limiter.recordFailure("a");
    limiter.recordFailure("a");
    expect(limiter.isBlocked("a")).toBe(true);
    now = 1001;
    expect(limiter.isBlocked("a")).toBe(false);
  });

  it("reset menghapus catatan gagal", () => {
    const limiter = new FailureLimiter({ max: 1, windowMs: 1000 });
    limiter.recordFailure("a");
    limiter.reset("a");
    expect(limiter.isBlocked("a")).toBe(false);
  });
});

describe("RequestCounter", () => {
  it("menolak permintaan di atas batas per kunci, lalu menerima lagi di jendela berikutnya", () => {
    let now = 0;
    const counter = new RequestCounter({ max: 3, windowMs: 60_000 }, () => now);
    expect([1, 2, 3].map(() => counter.hit("a"))).toEqual([true, true, true]);
    expect(counter.hit("a")).toBe(false);
    expect(counter.hit("b")).toBe(true);
    now = 60_000;
    expect(counter.hit("a")).toBe(true);
  });
});

describe("limiterKey", () => {
  it("menggabung IPv6 ke /64, membiarkan IPv4 dan kunci lain", () => {
    expect(limiterKey("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(limiterKey("2001:db8:1:2:ffff:ffff:ffff:ffff")).toBe("2001:db8:1:2::/64");
    expect(limiterKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(limiterKey("::1")).toBe("0:0:0:0::/64");
    expect(limiterKey("::ffff:10.0.0.1")).toBe("10.0.0.1");
    expect(limiterKey("10.0.0.1")).toBe("10.0.0.1");
    expect(limiterKey("ramli@example.com")).toBe("ramli@example.com");
    expect(limiterKey("unknown")).toBe("unknown");
  });

  it("alamat IPv6 berbeda dalam satu /64 berbagi batas", () => {
    const limiter = new FailureLimiter({ max: 3, windowMs: 1000 });
    for (let i = 1; i <= 3; i++) limiter.recordFailure(`2001:db8:1:2::${i}`);
    expect(limiter.isBlocked("2001:db8:1:2::ffff")).toBe(true);
    expect(limiter.isBlocked("2001:db8:1:3::1")).toBe(false);
  });
});

describe("FailureLimiter dengan banyak kunci", () => {
  it("tidak menyapu seluruh map di setiap kegagalan", () => {
    let calls = 0;
    const limiter = new FailureLimiter({ max: 30, windowMs: 15 * 60 * 1000 }, () => {
      calls++;
      return 1_000_000;
    });
    for (let i = 0; i < 12_000; i++) limiter.recordFailure(`k-${i}`);
    calls = 0;
    limiter.recordFailure("baru-1");
    limiter.recordFailure("baru-2");
    expect(calls).toBeLessThan(20);
  });
});
