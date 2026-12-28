import { expect, test } from "vitest";
import { INVITATION_PATH } from "./invitation-path.js";

test("undangan umum dan undangan berkode tidak disimpan offline", () => {
  for (const path of ["/", "/?fbclid=abc", "/u/GE6KWU", "/u/GE6KWU/undangan", "/u/GE6KWU?a=1"])
    expect(INVITATION_PATH.test(path), path).toBe(true);
});

test("halaman petugas dan admin tetap disimpan offline", () => {
  for (const path of [
    "/scan",
    "/scan/pasang",
    "/booth",
    "/buwuh",
    "/layar",
    "/admin",
    "/admin/undangan",
  ])
    expect(INVITATION_PATH.test(path), path).toBe(false);
});
