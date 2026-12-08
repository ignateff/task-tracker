import { describe, expect, test } from "vitest";
import { formatClock } from "./clock";

// Normalized offset contract: "UTC" for zero, otherwise a sign and the hour without
// leading zeroes plus two-digit minutes only when the minutes are non-zero. A signed
// zero (`UTC+0`) and an all-zero minute suffix (`UTC+5:00`) are both violations.
const OFFSET_SHAPE = /^UTC(?:[+−][1-9]\d?(?::(?:0[1-9]|[1-5]\d))?)?$/;
const TIME_SHAPE = /^\d{2}:\d{2}:\d{2}$/;

describe("formatClock", () => {
  const instant = new Date("2026-07-01T12:34:56Z");
  test.each([
    ["Asia/Yekaterinburg", "17:34:56", "UTC+5"],
    ["Asia/Kolkata", "18:04:56", "UTC+5:30"],
    ["America/Sao_Paulo", "09:34:56", "UTC−3"],
    ["UTC", "12:34:56", "UTC"],
    ["Asia/Kathmandu", "18:19:56", "UTC+5:45"],
    ["Pacific/Marquesas", "03:04:56", "UTC−9:30"],
    ["Pacific/Chatham", "01:19:56", "UTC+12:45"],
  ])("formats %s", (timeZone, time, utcOffset) => {
    const result = formatClock(instant, timeZone);
    expect(result).toEqual({ time, timeZone, utcOffset });
    expect(result.time).toMatch(TIME_SHAPE);
    expect(result.utcOffset).toMatch(OFFSET_SHAPE);
    expect(result.utcOffset).not.toContain("GMT");
    expect(result.utcOffset).not.toContain(":00");
    expect(result.utcOffset).not.toMatch(/[+−]0\d/);
  });

  test("rejects the offset shapes the contract forbids", () => {
    for (const forbidden of ["UTC+0", "UTC−0", "UTC+5:00", "GMT+05:00", "UTC+05", "UTC+5:5"]) {
      expect(forbidden).not.toMatch(OFFSET_SHAPE);
    }
    for (const allowed of ["UTC", "UTC+5", "UTC+5:30", "UTC−3", "UTC+14", "UTC−9:30"]) {
      expect(allowed).toMatch(OFFSET_SHAPE);
    }
  });

  test("renders a negative offset with the Unicode minus sign", () => {
    const { utcOffset } = formatClock(instant, "America/Sao_Paulo");
    expect(utcOffset).toBe("UTC\u22123");
    expect(utcOffset).not.toContain("-");
  });

  test("uses midnight rather than 24 hours and handles day rollover", () => {
    expect(formatClock(new Date("2026-07-01T00:00:00Z"), "UTC").time).toBe("00:00:00");
    expect(formatClock(new Date("2026-07-01T23:59:59Z"), "Asia/Kolkata").time).toBe("05:29:59");
  });

  test.each([
    ["2026-01-15T12:00:00Z", "07:00:00", "UTC−5"],
    ["2026-07-15T12:00:00Z", "08:00:00", "UTC−4"],
  ])("uses the seasonal offset at %s", (date, time, utcOffset) => {
    expect(formatClock(new Date(date), "America/New_York")).toEqual({
      time,
      timeZone: "America/New_York",
      utcOffset,
    });
  });

  test("does not mutate its instant or retain zone state", () => {
    const timestamp = instant.getTime();
    const first = formatClock(instant, "Asia/Kolkata");
    formatClock(instant, "UTC");
    expect(formatClock(instant, "Asia/Kolkata")).toEqual(first);
    expect(instant.getTime()).toBe(timestamp);
  });

  test("rejects invalid instants and zones", () => {
    expect(() => formatClock(new Date(NaN), "UTC")).toThrow(RangeError);
    expect(() => formatClock(instant, "Invalid/Zone")).toThrow(RangeError);
  });
});
