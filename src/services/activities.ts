import type { Repository } from "../db/repository";
import { parse, shift } from "../domain/dates";
import type { Data } from "../domain/types";

export function saveActivity(
  repo: Repository,
  id: number | null,
  input: string,
) {
  const name = input.trim();
  if (!name) throw Error("Enter an activity name.");
  repo.change(["activities"], () => {
    if (id === null)
      repo.db.runSync("INSERT INTO activities(name) VALUES(?)", name);
    else repo.db.runSync("UPDATE activities SET name=? WHERE id=?", name, id);
  });
}
export function startActivity(repo: Repository, id: number, now = Date.now()) {
  repo.change(["intervals"], () =>
    repo.db.runSync(
      "INSERT OR IGNORE INTO intervals(activity_id,name,started) SELECT id,name,? FROM activities WHERE id=?",
      now,
      id,
    ),
  );
}
export function stopActivity(
  repo: Repository,
  interval: number,
  now = Date.now(),
) {
  repo.change(["intervals"], () =>
    repo.db.runSync(
      "UPDATE intervals SET stopped=max(started,?) WHERE id=? AND stopped IS NULL",
      now,
      interval,
    ),
  );
}
export function dailyTotals(
  intervals: Data["intervals"],
  date: string,
  now: number,
) {
  const start = parse(date).setHours(0, 0, 0, 0);
  const end = parse(shift(date, 1)).setHours(0, 0, 0, 0);
  const totals = new Map<string, number>();
  for (const interval of intervals) {
    const ms =
      Math.min(interval.stopped ?? now, end) -
      Math.max(interval.started, start);
    if (ms > 0)
      totals.set(interval.name, (totals.get(interval.name) ?? 0) + ms);
  }
  return totals;
}
