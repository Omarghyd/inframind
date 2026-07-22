import { describe, expect, it } from "vitest";
import { cn, formatDate, monthsUntil } from "./utils";

describe("cn", () => {
  it("merges class names and resolves tailwind conflicts", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", false && "text-lg", "font-bold")).toBe("text-sm font-bold");
  });
});

describe("formatDate", () => {
  it("returns a placeholder for null/undefined", () => {
    expect(formatDate(null)).toBe("Not set");
    expect(formatDate(undefined)).toBe("Not set");
  });

  it("formats a date string as a short en-GB date", () => {
    const input = "2026-03-05";
    const expected = new Date(input).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" });
    expect(formatDate(input)).toBe(expected);
  });

  it("formats a Date instance the same way as an equivalent string", () => {
    expect(formatDate(new Date("2026-03-05T00:00:00Z"))).toBe(formatDate("2026-03-05"));
  });
});

describe("monthsUntil", () => {
  it("returns null when no date is given", () => {
    expect(monthsUntil(null)).toBeNull();
    expect(monthsUntil(undefined)).toBeNull();
  });

  it("returns a positive number of months for a future date", () => {
    const future = new Date();
    future.setMonth(future.getMonth() + 6);
    expect(monthsUntil(future)).toBeGreaterThan(0);
  });

  it("returns a negative number of months for a past date", () => {
    const past = new Date();
    past.setMonth(past.getMonth() - 6);
    expect(monthsUntil(past)).toBeLessThan(0);
  });
});
