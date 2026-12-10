import { describe, expect, it } from "vitest";
import { addDaysISO, toWhatsAppNumber } from "./format";

describe("format helpers", () => {
  it("adds days across month ends", () => {
    expect(addDaysISO("2026-12-25", 14)).toBe("2027-01-08");
  });

  it("normalises Nigerian phone numbers for WhatsApp", () => {
    expect(toWhatsAppNumber("0803 123 4567")).toBe("2348031234567");
    expect(toWhatsAppNumber("+234 803 123 4567")).toBe("2348031234567");
    expect(toWhatsAppNumber("123")).toBeNull();
    expect(toWhatsAppNumber(null)).toBeNull();
  });
});
