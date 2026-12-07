const pad = (n: number) => String(n).padStart(2, "0");
export function local(d = new Date()) {
  return [
    String(d.getFullYear()).padStart(4, "0"),
    pad(d.getMonth() + 1),
    pad(d.getDate()),
  ].join("-");
}
export function parse(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}
export function valid(s: unknown): s is string {
  return (
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    local(parse(s)) === s
  );
}
export function shift(s: string, n: number) {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return local(d);
}
export function month(s: string, offset = 0) {
  const d = parse(s);
  return local(new Date(d.getFullYear(), d.getMonth() + offset, 1));
}
export function days(start: string, end: string) {
  const list: string[] = [];
  for (let s = start; s <= end; s = shift(s, 1)) {
    list.push(s);
    if (s === end) break;
  }
  return list;
}
export function label(
  s: string,
  opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
) {
  return parse(s).toLocaleDateString(undefined, opts);
}
export function target(
  kind: "days" | "date" | "time",
  date: string,
  time: string,
  count: string,
  now = Date.now(),
) {
  if (kind === "days") {
    const n = Number(count);
    if (!Number.isSafeInteger(n) || n < 1 || n > 365000)
      throw Error("Enter a positive number of days.");
    return now + n * 86400000;
  }
  if (!valid(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw Error("Choose a valid date and time.");
  const d = parse(date),
    [h, m] = time.split(":").map(Number);
  if (kind === "date") d.setHours(23, 59, 59, 999);
  else {
    d.setHours(h, m, 0, 0);
    if (d.getHours() !== h || d.getMinutes() !== m)
      throw Error("That local time does not exist on this date.");
  }
  return +d;
}
export function countdown(target: number, now: number) {
  const ms = target - now,
    minutes = Math.ceil(Math.abs(ms) / 60000),
    h = Math.floor(minutes / 60),
    d = Math.floor(h / 24);
  const duration =
    d > 7
      ? d + " days"
      : d
        ? d + "d " + (h % 24) + "h"
        : h
          ? h + "h " + (minutes % 60) + "m"
          : minutes + "m";
  return {
    label: duration + (ms <= 0 ? " overdue" : " left"),
    level:
      ms <= 0
        ? "Overdue"
        : ms < 3 * 86400000
          ? "Urgent"
          : ms <= 7 * 86400000
            ? "Upcoming"
            : "On track",
  };
}
export function nextMidnight(now: Date) {
  return (
    +new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) -
    Number(now)
  );
}
