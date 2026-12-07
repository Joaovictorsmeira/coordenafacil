function parts(date: Date, timezone: string) {
  const values = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (key: Intl.DateTimeFormatPartTypes) =>
    values.find((p) => p.type === key)?.value ?? "";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}
export function schoolDay(date: Date, timezone: string) {
  return parts(date, timezone).day;
}
export function dateInput(date: Date, timezone: string) {
  const value = parts(date, timezone);
  return `${value.day}T${value.time}`;
}
export function inputToIso(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const target = Date.parse(`${value}Z`);
  if (!Number.isFinite(target)) return null;
  let guess = target;
  // Resolve the school's offset at the chosen date, including daylight-saving changes.
  for (let attempt = 0; attempt < 4; attempt++) {
    const local = Date.parse(`${dateInput(new Date(guess), timezone)}Z`);
    guess += target - local;
    if (dateInput(new Date(guess), timezone) === value) return new Date(guess).toISOString();
  }
  return null;
}
export function returnDay(now: Date, days: number, timezone: string) {
  const base = new Date(`${schoolDay(now, timezone)}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}
export function formatMoment(value: string, timezone: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: timezone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
export function formatDay(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "short" }).format(
    new Date(`${value}T12:00:00Z`),
  );
}
