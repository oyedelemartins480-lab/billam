import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/invoices/new?welcome=1")).toBe("/invoices/new?welcome=1");
  });
  it("rejects anything that can leave the site", () => {
    for (const bad of ["//evil.example", "/\\evil.example", "/\t/evil.example", "https://evil.example", "", null]) {
      expect(safeNext(bad)).toBe("/dashboard");
    }
  });
});
