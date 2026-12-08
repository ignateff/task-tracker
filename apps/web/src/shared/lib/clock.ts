export interface ClockDisplay {
  time: string;
  timeZone: string;
  utcOffset: string;
}

/**
 * Turns an Intl `longOffset` label (`GMT`, `GMT+05:00`, `GMT-03:00`, ...) into display
 * text such as `UTC`, `UTC+5`, `UTC+5:30`, `UTC−3`. Hour zero-padding is stripped,
 * minutes are omitted when zero and otherwise kept as the two digits Intl supplies,
 * and the ASCII hyphen becomes U+2212. Unrecognized labels throw instead of guessing.
 */
function normalizeOffset(offset: string): string {
  if (offset === "GMT") return "UTC";

  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offset);
  if (!match) throw new RangeError(`Unexpected time zone offset: ${offset}`);
  const [, sign, hours, minutes] = match;
  if (hours === "00" && minutes === "00") return "UTC";
  return `UTC${sign === "-" ? "−" : "+"}${Number(hours)}${minutes === "00" ? "" : `:${minutes}`}`;
}

export function formatClock(instant: Date, timeZone: string): ClockDisplay {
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
  return {
    time: `${part("hour")}:${part("minute")}:${part("second")}`,
    timeZone,
    utcOffset: normalizeOffset(part("timeZoneName")),
  };
}
