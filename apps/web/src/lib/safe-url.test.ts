import { describe, expect, it } from "vitest";
import { safeHref } from "./safe-url";

describe("safeHref", () => {
  it("meneruskan tautan http dan https", () => {
    expect(safeHref("https://maps.google.com/?q=a")).toBe("https://maps.google.com/?q=a");
    expect(safeHref("http://contoh.com")).toBe("http://contoh.com/");
  });

  it("menolak skema yang bisa menjalankan skrip atau membuka aplikasi lain", () => {
    for (const url of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      " javascript:alert(1)",
      "java\tscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "blob:https://contoh.com/x",
      "intent://x#Intent;end",
    ]) {
      expect(safeHref(url), url).toBeUndefined();
    }
  });

  it("menolak nilai kosong, relatif, dan tidak valid", () => {
    for (const url of [null, undefined, "", "/admin", "//jahat.example", "bukan url"]) {
      expect(safeHref(url), String(url)).toBeUndefined();
    }
  });
});
