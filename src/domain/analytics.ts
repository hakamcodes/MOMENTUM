import { days, parse, shift } from "./dates";
import type { Data, Habit, Session } from "./types";
export type Status =
  "Completed" | "Missed" | "Pending" | "Off" | "N/A" | "Future";
export const percent = (a: number, b: number) =>
  b ? Math.round((a * 100) / b) : 0;
export function indexHabits(
  data: Pick<Data, "periods" | "logs">,
  today: string,
) {
  const byHabit = new Map<number, Data["periods"]>();
  for (const p of data.periods) {
    const list = byHabit.get(p.habit_id) ?? [];
    list.push(p);
    byHabit.set(p.habit_id, list);
  }
  const checked = new Set(
    data.logs.filter((l) => l.done).map((l) => l.habit_id + "/" + l.date),
  );
  return (h: Habit, date: string, weekday = parse(date).getDay()): Status => {
    const p = byHabit
      .get(h.id)
      ?.find((p) => p.start <= date && (!p.end || date < p.end));
    if (!p) return "N/A";
    if (!(p.mask & (1 << weekday))) return "Off";
    if (date > today) return "Future";
    if (checked.has(h.id + "/" + date)) return "Completed";
    return date === today ? "Pending" : "Missed";
  };
}
export function analyze(
  data: Pick<Data, "habits" | "periods" | "logs">,
  start: string,
  end: string,
  today: string,
  id?: number,
) {
  const status = indexHabits(data, today),
    habits = data.habits.filter(
      (h) =>
        (!id || h.id === id) &&
        data.periods.some(
          (p) =>
            p.habit_id === h.id && p.start <= end && (!p.end || p.end > start),
        ),
    );
  const summaries = habits.map((h) => ({
    habit: h,
    scheduled: 0,
    completed: 0,
    missed: [] as string[],
    pending: 0,
    current: 0,
    longest: 0,
  }));
  let scheduled = 0,
    completed = 0,
    missed = 0,
    pending = 0,
    perfect = 0,
    current = 0,
    longest = 0;
  const rows = days(start, end).map((date) => {
    let due = 0,
      done = 0;
    const weekday = parse(date).getDay();
    const cells = summaries.map((s) => {
      const v = status(s.habit, date, weekday);
      if (v === "Missed" || v === "Completed" || v === "Pending") {
        due++;
        s.scheduled++;
        if (v === "Completed") {
          done++;
          s.completed++;
          s.current++;
          s.longest = Math.max(s.longest, s.current);
        } else if (v === "Missed") {
          s.missed.push(date);
          missed++;
          s.current = 0;
        } else {
          s.pending++;
          pending++;
        }
      }
      return v;
    });
    scheduled += due;
    completed += done;
    if (due && due === done) {
      perfect++;
      current++;
      longest = Math.max(current, longest);
    } else if (due && date < today) current = 0;
    return { date, weekday, cells, due, done };
  });
  return {
    habits,
    summaries,
    rows,
    scheduled,
    completed,
    missed,
    pending,
    perfect,
    current,
    longest,
    rate: percent(completed, scheduled),
  };
}
export type Report = ReturnType<typeof analyze>;
export const hours = (mins: number) =>
  Number((mins / 60).toFixed(2)).toLocaleString();
export function practice(sessions: Session[], target: number, today: string) {
  const total = sessions.reduce((a, s) => a + s.minutes, 0),
    remaining = Math.max(0, target - total);
  const weekStart = shift(today, -((parse(today).getDay() + 6) % 7)),
    recent = shift(today, -27);
  const since = (d: string) =>
    sessions
      .filter((s) => s.date >= d && s.date <= today)
      .reduce((a, s) => a + s.minutes, 0);
  const avg = since(recent) / 28;
  const count = new Set(
    sessions
      .filter((s) => s.date >= recent && s.date <= today)
      .map((s) => s.date),
  ).size;
  return {
    total,
    remaining,
    rate: percent(total, target),
    week: since(weekStart),
    month: since(today.slice(0, 7) + "-01"),
    avg,
    estimate:
      count >= 3 && remaining && avg
        ? shift(today, Math.ceil(remaining / avg))
        : null,
  };
}
