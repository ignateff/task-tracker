export interface ClockDisplay {
  time: string;
  timeZone: string;
  utcOffset: string;
}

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
