export interface ClockDisplay {
  time: string;
  timeZone: string;
  utcOffset: string;
}

/**
 * Turns an Intl `longOffset` label (`GMT`, `GMT+05:00`, `GMT-03:00`, ...) into display
 * text such as `UTC`, `UTC+5`, `UTC+5:30`, `UTC−3`. Hour zero-padding is stripped,
 * minutes are omitted when zero and otherwise kept as the two digits Intl supplies,
 * and the ASCII hyphen becomes U+2212.
 *
 * A sub-hour offset keeps its bare `0` hour so it stays distinguishable from a zero
 * offset: `GMT+00:30` (French Equatorial Africa until 1919, still in tzdata) becomes
 * `UTC+0:30` — never `UTC+0` and never a collapsed `UTC`. Only an offset that is zero
 * in both hours and minutes loses its sign and suffix.
 *
 * The clock contract covers whole-minute offsets only. Anything else throws instead of
 * guessing: historical sub-minute local-mean-time offsets (`GMT+00:17:30`, still emitted
 * by ICU for very old instants) and unknown labels (`GMT+05`) cannot be rounded to the
 * nearest minute without reporting an offset that disagrees with the displayed time.
 */
function normalizeOffset(offset: string): string {
  if (offset === "GMT") return "UTC";

  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offset);
  if (!match) throw new RangeError(`Unexpected time zone offset: ${offset}`);
  const [, sign, hours, minutes] = match;
  if (hours === "00" && minutes === "00") return "UTC";
  // `Number("05")` is `5` (padding stripped) while `Number("00")` is `0`, so a sub-hour
  // offset renders `UTC+0:30` instead of a sign-only `UTC+0`.
  const hoursWithoutPadding = String(Number(hours));
  const minutesSuffix = minutes === "00" ? "" : `:${minutes}`;
  return `UTC${sign === "-" ? "−" : "+"}${hoursWithoutPadding}${minutesSuffix}`;
}

export function formatClock(instant: Date, timeZone: string): ClockDisplay {
  // `Intl.DateTimeFormat` treats a missing `timeZone` option as "use the host zone", which
  // is exactly the silent fallback this contract forbids; a value that slipped past the
  // types (an unset stored preference, a JS caller) must fail loudly instead.
  if (typeof timeZone !== "string") {
    throw new RangeError(`Time zone must be a string, received ${String(timeZone)}`);
  }
  const formatter = new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  });
  const parts = formatter.formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): string => {
    const value = parts.find((item) => item.type === type)?.value;
    if (value === undefined) throw new RangeError(`Missing Intl part: ${type}`);
    return value;
  };
  // `hour: "2-digit"` is normally padded, but that comes from locale data; pad here so the
  // documented `HH:MM:SS` contract holds on any ICU build rather than trusting the runtime.
  const field = (type: Intl.DateTimeFormatPartTypes): string => part(type).padStart(2, "0");
  return {
    time: `${field("hour")}:${field("minute")}:${field("second")}`,
    timeZone,
    utcOffset: normalizeOffset(part("timeZoneName")),
  };
}
