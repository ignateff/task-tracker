import { describe, expect, test } from "vitest";
import { formatClock, type ClockDisplay } from "./clock";

// Normalized offset contract: "UTC" for a zero offset, otherwise a sign plus the hour
// without leading zeroes and two-digit minutes only when the minutes are non-zero. A
// signed zero (`UTC+0`) and an all-zero minute suffix (`UTC+5:00`) are both violations.
// A sub-hour offset keeps its bare `0` hour (`UTC+0:30`): the hour zero is only droppable
// once some other digit carries the magnitude, and dropping the sign as well would turn a
// real offset into the zero-offset spelling `UTC`.
const OFFSET_SHAPE = /^UTC(?:[+−](?:0:(?:0[1-9]|[1-5]\d)|[1-9]\d?(?::(?:0[1-9]|[1-5]\d))?))?$/;
const TIME_SHAPE = /^\d{2}:\d{2}:\d{2}$/;

/**
 * Reads a normalized offset label (`UTC`, `UTC+5`, `UTC−0:30`, ...) back into minutes.
 * Returns `null` for anything outside the documented shape so a caller fails loudly
 * instead of silently treating an unreadable label as a zero offset.
 */
function offsetMinutes(utcOffset: string): number | null {
  if (utcOffset === "UTC") return 0;
  const match = /^UTC([+−])(\d{1,2})(?::(\d{2}))?$/.exec(utcOffset);
  if (!match) return null;
  const [, sign, hours, minutes] = match;
  const magnitude = Number(hours) * 60 + Number(minutes ?? "0");
  return sign === "−" ? -magnitude : magnitude;
}

/**
 * Cross-checks the two display fields against each other: the printed time has to be the
 * instant shifted by exactly the printed offset. The shape assertions accept any
 * well-formed label, so without this a sign flip (`GMT-03:00` rendered as `UTC+3`) or
 * swapped hour/minute digits would only be caught for zones the fixture table happens to
 * name. Running this in the fixture table as well ties the offset parser itself to
 * known-good values before the all-zone sweep relies on it.
 */
function expectTimeToMatchOffset(instant: Date, result: ClockDisplay): void {
  const minutes = offsetMinutes(result.utcOffset);
  if (minutes === null) {
    throw new Error(`${result.timeZone} produced an unreadable offset: ${result.utcOffset}`);
  }
  const shifted = new Date(instant.getTime() + minutes * 60_000);
  expect(result.time, `${result.timeZone} ${result.utcOffset}`).toBe(
    shifted.toISOString().slice(11, 19),
  );
}

/**
 * Runs `run` against a stand-in `Intl.DateTimeFormat` that reports `parts` verbatim, so the
 * guards that only fire on hostile or unexpected ICU output can be exercised through the
 * public entry point. The real constructor is always restored, even when `run` throws.
 */
function withStubFormatToParts(parts: Intl.DateTimeFormatPart[], run: () => void): void {
  const RealDateTimeFormat = Intl.DateTimeFormat;
  class StubDateTimeFormat {
    formatToParts(): Intl.DateTimeFormatPart[] {
      return parts;
    }
  }
  Intl.DateTimeFormat = StubDateTimeFormat as unknown as typeof Intl.DateTimeFormat;
  try {
    run();
  } finally {
    Intl.DateTimeFormat = RealDateTimeFormat;
  }
}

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
    // Two-digit hour with zero minutes: the hour must not be zero-padded and the
    // minutes suffix must still be dropped, so `UTC+14` and never `UTC+14:00`.
    ["Pacific/Kiritimati", "02:34:56", "UTC+14"],
    // `Etc/GMT+5` carries a POSIX-style inverted sign and really is UTC−5, so the module
    // must report the offset tzdata resolves for the instant rather than "correcting" a
    // sign that looks wrong against the zone name.
    ["Etc/GMT+5", "07:34:56", "UTC−5"],
    // The only widely used negative sub-hour offset: the bare-`0`-hour exemption belongs
    // to offsets whose hour is zero, so a non-zero hour must never grow extra padding.
    ["America/St_Johns", "10:04:56", "UTC−2:30"],
  ])("formats %s", (timeZone, time, utcOffset) => {
    const result = formatClock(instant, timeZone);
    expect(result).toEqual({ time, timeZone, utcOffset });
    expect(result.time).toMatch(TIME_SHAPE);
    expect(result.utcOffset).toMatch(OFFSET_SHAPE);
    expect(result.utcOffset).not.toContain("GMT");
    expect(result.utcOffset).not.toContain(":00");
    expect(result.utcOffset).not.toMatch(/[+−]0\d/);
    expectTimeToMatchOffset(instant, result);
  });

  test("rejects the offset shapes the contract forbids", () => {
    for (const forbidden of [
      "UTC+0",
      "UTC−0",
      "UTC+0:00",
      "UTC+5:00",
      "GMT+05:00",
      "UTC+05",
      "UTC+5:5",
      "UTC+014",
    ]) {
      expect(forbidden).not.toMatch(OFFSET_SHAPE);
    }
    for (const allowed of [
      "UTC",
      "UTC+5",
      "UTC+5:30",
      "UTC−3",
      "UTC+14",
      "UTC−9:30",
      "UTC+0:30",
      "UTC−0:30",
    ]) {
      expect(allowed).toMatch(OFFSET_SHAPE);
    }
  });

  test("keeps a sub-hour offset distinct from a zero offset", () => {
    // French Equatorial Africa really did run on +00:30 until 1919 and ICU still reports
    // `GMT+00:30` for that window, so the whole-minute contract has to render it. The
    // bare `0` hour is what distinguishes the offset from the zero-offset spelling `UTC`.
    const result = formatClock(new Date("1916-07-01T12:00:00Z"), "Africa/Douala");
    expect(result).toEqual({
      time: "12:30:00",
      timeZone: "Africa/Douala",
      utcOffset: "UTC+0:30",
    });
    expect(result.utcOffset).toMatch(OFFSET_SHAPE);
    expect(result.utcOffset).not.toBe("UTC");
  });

  test.each([
    // `Asia/Taipei` ran on +08:06 local mean time before 1896 and `America/Bahia_Banderas`
    // on -07:01 before 1922; ICU still reports both, so the whole-minute contract has to
    // render minutes whose leading zero carries the value (`:06`, `:01`) without ever
    // shortening them to a single digit.
    ["1850-01-15T12:00:00Z", "Asia/Taipei", "20:06:00", "UTC+8:06"],
    ["1850-01-15T12:00:00Z", "America/Bahia_Banderas", "04:59:00", "UTC−7:01"],
  ])("keeps leading zeroes in offset minutes for %s in %s", (date, timeZone, time, utcOffset) => {
    const result = formatClock(new Date(date), timeZone);
    expect(result).toEqual({ time, timeZone, utcOffset });
    expect(result.utcOffset).toMatch(OFFSET_SHAPE);
    expect(result.utcOffset).not.toMatch(/:[0-9]$/);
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

  test("returns an independent result object on every call", () => {
    // "Retains no mutable per-call state" also means the caller owns what it is handed. The
    // repeated-call assertions above only prove that each call computes the right *values*; a
    // module-level cache (a tempting optimization, since a formatter is built per call) would
    // still pass them while handing two consumers the very same object, so one consumer's
    // later mutation would silently rewrite another's displayed time. KB-007 holds a result
    // across renders, which is exactly when that aliasing would surface.
    const first = formatClock(instant, "UTC");
    const second = formatClock(instant, "UTC");
    expect(second).not.toBe(first);
    first.time = "99:99:99";
    first.utcOffset = "mangled";
    expect(formatClock(instant, "UTC")).toEqual({
      time: "12:34:56",
      timeZone: "UTC",
      utcOffset: "UTC",
    });
  });

  test("never starts timers or schedules work", () => {
    // Purity has a "no timers" clause beyond "no host clock": the formatter is a pure mapping
    // from (instant, zone) to display text, so a `setTimeout`/`setInterval`/`queueMicrotask`
    // inside it would hand a future caller a pending callback it never asked for. Absence is
    // only observable by making the scheduling functions throw: a stubbed-out call would
    // otherwise complete silently and this test would pass no matter what the module did.
    const realSetTimeout = globalThis.setTimeout;
    const realSetInterval = globalThis.setInterval;
    const realQueueMicrotask = globalThis.queueMicrotask;
    const reject = (name: string) => () => {
      throw new Error(`formatClock must not schedule work (${name})`);
    };
    globalThis.setTimeout = reject("setTimeout") as unknown as typeof globalThis.setTimeout;
    globalThis.setInterval = reject("setInterval") as unknown as typeof globalThis.setInterval;
    globalThis.queueMicrotask = reject(
      "queueMicrotask",
    ) as unknown as typeof globalThis.queueMicrotask;
    try {
      expect(formatClock(instant, "Asia/Kolkata")).toEqual({
        time: "18:04:56",
        timeZone: "Asia/Kolkata",
        utcOffset: "UTC+5:30",
      });
    } finally {
      globalThis.setTimeout = realSetTimeout;
      globalThis.setInterval = realSetInterval;
      globalThis.queueMicrotask = realQueueMicrotask;
    }
  });

  test("requests the documented Intl configuration and nothing else", () => {
    // The rendered values alone cannot pin the *requested* localization: several locales and
    // both 24-hour spellings produce the same `HH:MM:SS` text on this runtime. Recording the
    // constructor call is what pins `ru-RU` plus a 24-hour `longOffset` formatter for the
    // supplied zone — and that there is exactly one of them, which is also the proof that no
    // zone-less formatter is built to discover the device zone.
    const RealDateTimeFormat = Intl.DateTimeFormat;
    const requests: Array<{ locale?: Intl.LocalesArgument; options?: Intl.DateTimeFormatOptions }> =
      [];
    class RecordingDateTimeFormat extends RealDateTimeFormat {
      constructor(locale?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
        super(locale, options);
        requests.push({ locale, options });
      }
    }
    // The subclass only records the request; it is not a full `DateTimeFormatConstructor`
    // (it skips the static `supportedLocalesOf`), so the assignment is cast.
    Intl.DateTimeFormat = RecordingDateTimeFormat as unknown as typeof Intl.DateTimeFormat;
    let result: ReturnType<typeof formatClock>;
    try {
      result = formatClock(instant, "Asia/Kolkata");
    } finally {
      Intl.DateTimeFormat = RealDateTimeFormat;
    }
    expect(result).toEqual({
      time: "18:04:56",
      timeZone: "Asia/Kolkata",
      utcOffset: "UTC+5:30",
    });
    expect(requests).toHaveLength(1);
    const request = requests[0];
    expect(request.locale).toBe("ru-RU");
    const options = request.options ?? {};
    expect(options.timeZone).toBe("Asia/Kolkata");
    expect([options.hour, options.minute, options.second]).toEqual([
      "2-digit",
      "2-digit",
      "2-digit",
    ]);
    expect(options.timeZoneName).toBe("longOffset");
    // Both spellings request the same 24-hour clock; `h23` is the documented one to avoid
    // `ru-RU` rendering `24:00:00` for a midnight instant.
    expect(options.hourCycle === "h23" || options.hour12 === false).toBe(true);
  });

  test("never reads the host clock", () => {
    // The instant is the only time input. If the implementation consulted `Date.now()` the
    // clock would be right only on the millisecond it ran, so the host clock is made to throw
    // here: any read fails loudly instead of silently drifting with the wall clock.
    //
    // Guarding `Date.now` alone would leave the other way to read the host clock open: a
    // zero-argument `new Date()` (or a bare `Date()` call) silently supplies the current
    // instant, which is the one input the caller was supposed to control. The constructor is
    // therefore replaced with a subclass that only tolerates explicit arguments, so a
    // mutation that reached for the wall clock fails here rather than rendering "now" as
    // though the caller had passed it in.
    const RealDate = Date;
    const realNow = RealDate.now;
    RealDate.now = () => {
      throw new Error("formatClock must not read the host clock");
    };
    class GuardedDate extends RealDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) {
          throw new Error("formatClock must not construct the host clock");
        }
        // Only an explicit-argument construction is allowed through; the shape of the
        // arguments is irrelevant because the contract never builds a date of its own.
        super(...(args as [number, number]));
      }
    }
    globalThis.Date = GuardedDate as unknown as DateConstructor;
    try {
      expect(formatClock(instant, "Asia/Yekaterinburg")).toEqual({
        time: "17:34:56",
        timeZone: "Asia/Yekaterinburg",
        utcOffset: "UTC+5",
      });
    } finally {
      RealDate.now = realNow;
      globalThis.Date = RealDate;
    }
  });

  test("rejects invalid instants and zones", () => {
    expect(() => formatClock(new Date(NaN), "UTC")).toThrow(RangeError);
    expect(() => formatClock(instant, "Invalid/Zone")).toThrow(RangeError);
    expect(() => formatClock(instant, "")).toThrow(RangeError);
  });

  test("echoes the requested zone label verbatim, whatever form Intl accepts", () => {
    // The label reports what the caller asked for, not what tzdata calls the zone, because
    // KB-007 puts it on screen next to the time. Two plausible "hardening" changes would
    // break that silently and are therefore pinned here: canonicalizing the label through
    // `resolvedOptions().timeZone` (`Etc/UTC` and `utc` both resolve to `UTC`, so the user's
    // choice would be renamed), and validating the input against an IANA-shaped allowlist
    // (which would reject identifiers Intl accepts: the lowercase `utc` spelling and the
    // ECMA-402 offset identifier `+05:00`).
    const cases = [
      ["Etc/UTC", "12:34:56", "UTC"],
      ["utc", "12:34:56", "UTC"],
      ["+05:00", "17:34:56", "UTC+5"],
    ] as const;
    for (const [timeZone, time, utcOffset] of cases) {
      const result = formatClock(instant, timeZone);
      expect(result).toEqual({ time, timeZone, utcOffset });
      expect(result.timeZone).toBe(timeZone);
      expectTimeToMatchOffset(instant, result);
    }
    // Identically offset spellings stay distinguishable only while the label is echoed
    // rather than re-derived from tzdata.
    expect(formatClock(instant, "Etc/UTC").timeZone).not.toBe(formatClock(instant, "UTC").timeZone);
  });

  test("never falls back to the host zone for a missing zone", () => {
    // `Intl` reads an absent `timeZone` option as the host zone, so a value that escaped the
    // types (an unset stored preference, a JS caller) would silently render the local time of
    // whatever machine runs this. That is precisely the fallback the contract forbids, so it
    // has to throw rather than produce a plausible-looking clock.
    expect(() => formatClock(instant, undefined as unknown as string)).toThrow(RangeError);
    expect(() => formatClock(instant, null as unknown as string)).toThrow(RangeError);
  });

  test("keeps every supported zone inside the documented output shape", () => {
    // The shape contract has to describe whatever this runtime's tzdata can actually emit,
    // not just the hand-picked fixtures above: enumerate every zone the runtime knows at
    // one instant so a long-offset label shape nobody predicted fails here instead of
    // reaching callers. Only shape and label echo are asserted, so tzdata revisions that
    // move an offset cannot make this test lie about the contract.
    const zones = ["UTC", ...Intl.supportedValuesOf("timeZone")];
    expect(zones.length).toBeGreaterThan(400);
    for (const timeZone of zones) {
      const result = formatClock(instant, timeZone);
      expect(result.time, timeZone).toMatch(TIME_SHAPE);
      expect(result.utcOffset, timeZone).toMatch(OFFSET_SHAPE);
      expect(result.timeZone, timeZone).toBe(timeZone);
      // Shape and label can both be right while the pair still disagrees: the offset has to
      // describe the same instant as the printed time, checked against the runtime's own
      // arithmetic rather than a fixture table, so a tzdata update cannot make this lie.
      expectTimeToMatchOffset(instant, result);
    }
  });

  test("rejects offsets finer than a minute instead of rounding them", () => {
    // Liberia really did run on -00:44:30 until January 1972 and ICU still reports it.
    // Rounding to `UTC−0:44` would contradict the displayed time, so the documented
    // whole-minute contract refuses the instant rather than reporting a wrong offset.
    expect(() => formatClock(new Date("1971-06-01T00:00:00Z"), "Africa/Monrovia")).toThrow(
      RangeError,
    );
    // After Liberia switched to UTC the same zone formats normally.
    expect(formatClock(new Date("1972-06-01T00:00:00Z"), "Africa/Monrovia")).toEqual({
      time: "00:00:00",
      timeZone: "Africa/Monrovia",
      utcOffset: "UTC",
    });
  });

  test("pads Intl fields so HH:MM:SS holds on any locale dataset", () => {
    // `hour: "2-digit"` is a *request*, and whether ICU honours it is locale data, not a
    // guarantee: some datasets return `5` for the hour. The module promises zero-padded
    // fields regardless, so an unpadded part has to come back padded rather than as `5:4:6`.
    withStubFormatToParts(
      [
        { type: "hour", value: "5" },
        { type: "minute", value: "4" },
        { type: "second", value: "6" },
        { type: "timeZoneName", value: "GMT+05:00" },
      ],
      () => {
        expect(formatClock(instant, "Asia/Yekaterinburg")).toEqual({
          time: "05:04:06",
          timeZone: "Asia/Yekaterinburg",
          utcOffset: "UTC+5",
        });
      },
    );
  });

  test("never reports a zero offset when the offset part is missing", () => {
    // A hand-written UTC offset would be the worst possible failure mode: the displayed time
    // would come from one zone and the offset label from another. Every required field has
    // to be present, and an absent offset must throw instead of defaulting to `UTC`.
    withStubFormatToParts(
      [
        { type: "hour", value: "12" },
        { type: "minute", value: "34" },
        { type: "second", value: "56" },
      ],
      () => {
        expect(() => formatClock(instant, "UTC")).toThrow(RangeError);
        expect(() => formatClock(instant, "UTC")).toThrow(/timeZoneName/);
      },
    );
    withStubFormatToParts([{ type: "hour", value: "12" }], () => {
      expect(() => formatClock(instant, "UTC")).toThrow(RangeError);
    });
  });

  test("rejects an offset label it cannot normalize", () => {
    // `normalizeOffset` understands exactly `GMT` and `GMT±HH:MM`. Anything else — a shorter
    // label from another ICU version, a `UTC`-spelled label, a sub-minute offset — has no
    // documented display form, so it must throw rather than be passed through or guessed.
    for (const value of ["GMT+05", "UTC+05:00", "GMT-00:44:30", ""]) {
      withStubFormatToParts(
        [
          { type: "hour", value: "12" },
          { type: "minute", value: "34" },
          { type: "second", value: "56" },
          { type: "timeZoneName", value },
        ],
        () => {
          expect(() => formatClock(instant, "UTC"), value).toThrow(RangeError);
        },
      );
    }
  });
});
