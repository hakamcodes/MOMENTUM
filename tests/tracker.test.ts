import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixture, green } from "./sqlite";
import { analyze, practice } from "../src/domain/analytics";
import {
  days,
  local,
  nextMidnight,
  shift,
  target,
  countdown,
} from "../src/domain/dates";
import { snapshot, validate, replace } from "../src/services/backup";
import { csv, reportHtml } from "../src/services/report";
import { palette } from "../src/theme/palette";
test("habit CRUD, one-tap undo, previous-date correction and cascading removal", () => {
  const { repo: r, setDate } = fixture();
  r.habit(null, "Read", "book", green, 127);
  r.habit(1, "Books", "book", green, 127);
  r.toggle(1, "2024-02-01");
  r.toggle(1, "2024-02-01");
  assert.equal(r.read("logs").length, 1);
  assert.equal(r.read("logs")[0].done, 0);
  setDate("2024-02-03");
  r.toggle(1, "2024-02-01");
  const v = analyze(r.data(), "2024-02-01", "2024-02-04", "2024-02-03");
  assert.deepEqual(
    [v.completed, v.missed, v.pending, v.perfect, v.rate],
    [1, 1, 1, 1, 33],
  );
  assert.equal(v.rows[3].cells[0], "Future");
  r.remove("habits", 1);
  assert.equal(r.read("periods").length + r.read("logs").length, 0);
});
test("historical schedules, archive gaps and restore", () => {
  const { repo: r, setDate } = fixture("2024-02-12");
  r.habit(null, "Study", "code", green, 2);
  r.toggle(1, "2024-02-12");
  setDate("2024-02-14");
  r.habit(1, "Study", "code", green, 8);
  r.toggle(1, "2024-02-14");
  r.archiveHabit(1);
  setDate("2024-02-28");
  r.archiveHabit(1, true);
  const v = analyze(r.data(), "2024-02-01", "2024-02-29", "2024-02-28");
  assert.deepEqual(
    [v.scheduled, v.completed, v.pending, v.missed],
    [3, 2, 1, 0],
  );
  assert.equal(v.rows[0].cells[0], "N/A");
  assert.equal(v.rows[12].cells[0], "Off");
  assert.equal(v.rows[20].cells[0], "N/A");
  assert.equal(v.summaries[0].longest, 2);
  assert.throws(() => r.toggle(1, "2024-02-21"));
  validate(snapshot(r));
});
test("edits on a completed date preserve its schedule, repeated changes share one next-day period", () => {
  const { repo: r } = fixture();
  r.habit(null, "Read", "book", green, 127);
  r.toggle(1, "2024-02-01");
  r.habit(1, "Read", "book", green, 1);
  r.habit(1, "Read", "book", green, 2);
  assert.equal(r.read("periods").length, 2);
  assert.equal(
    analyze(r.data(), "2024-02-01", "2024-02-05", "2024-02-05").completed,
    1,
  );
});
test("same-day archive and restore retains a custom schedule without invented eligible days", () => {
  const { repo: r, setDate } = fixture();
  r.habit(null, "Yoga", "circle", green, 4);
  r.archiveHabit(1);
  setDate("2024-03-01");
  r.archiveHabit(1, true);
  assert.equal(r.read("periods")[0].mask, 4);
  assert.equal(
    analyze(r.data(), "2024-02-01", "2024-02-29", "2024-03-01").scheduled,
    0,
  );
});
test("scheduled streak crosses a year boundary, skips days off and leaves today open", () => {
  const { repo: r, setDate } = fixture("2023-12-25");
  r.habit(null, "Monday", "circle", green, 2);
  setDate("2024-01-15");
  for (const d of ["2023-12-25", "2024-01-01", "2024-01-08"]) r.toggle(1, d);
  let v = analyze(r.data(), "2023-12-25", "2024-01-31", "2024-01-15", 1);
  assert.deepEqual([v.current, v.longest, v.perfect, v.pending], [3, 3, 3, 1]);
  r.toggle(1, "2024-01-01");
  v = analyze(r.data(), "2023-12-25", "2024-01-31", "2024-01-15");
  assert.deepEqual([v.current, v.longest, v.missed], [1, 1, 1]);
});
test("year/month boundaries, leap year and local midnight including DST", () => {
  assert.equal(days("2024-01-01", "2024-12-31").length, 366);
  assert.equal(days("2023-02-01", "2023-02-28").length, 28);
  assert.equal(shift("2024-02-28", 1), "2024-02-29");
  for (const d of [
    new Date(2024, 1, 29, 23, 59, 59, 999),
    new Date(2024, 2, 10, 0, 0),
    new Date(2024, 10, 3, 0, 0),
  ])
    assert.equal(local(new Date(+d + nextMidnight(d))), shift(local(d), 1));
});
test("zero eligible days never produce perfect days, misses or infinite percentages", () => {
  const v = analyze(
    fixture().repo.data(),
    "2024-02-01",
    "2024-02-29",
    "2024-02-10",
  );
  assert.deepEqual(
    [v.rate, v.perfect, v.missed, v.scheduled, v.rows.length],
    [0, 0, 0, 0, 29],
  );
});
test("skill sessions, target changes, excess time, milestone ordering and deletion", () => {
  const { repo: r, setDate } = fixture();
  r.skill(null, "DSA", "", 60);
  setDate("2024-02-04");
  for (const d of ["01", "01", "02", "03"])
    r.session(null, 1, "2024-02-" + d, 15, "notes");
  assert.equal(practice(r.read("sessions"), 60, "2024-02-04").rate, 100);
  r.session(1, 1, "2024-02-01", 45, "more");
  let v = practice(r.read("sessions"), 60, "2024-02-04");
  assert.deepEqual([v.total, v.remaining, v.rate], [90, 0, 150]);
  r.skill(1, "Algorithms", "", 120);
  r.remove("sessions", 2);
  v = practice(r.read("sessions"), 120, "2024-02-04");
  assert.equal(v.total, 75);
  assert.equal(v.week, 75);
  assert.equal(v.avg, 75 / 28);
  assert.ok(v.estimate);
  assert.equal(
    practice(r.read("sessions").slice(0, 1), 120, "2024-02-04").estimate,
    null,
  );
  for (const n of [0, -2, NaN, 1.3])
    assert.throws(() => r.session(null, 1, "2024-02-02", n, ""));
  r.milestone(null, 1, "Arrays");
  r.milestone(null, 1, "Trees");
  r.move("milestones", 2, -1);
  r.checkMilestone(2);
  assert.equal(r.read("milestones")[0].done, 1);
  r.archiveSkill(1);
  r.archiveSkill(1, true);
  r.remove("skills", 1);
  assert.equal(r.read("sessions").length + r.read("milestones").length, 0);
});
test("deadline date, exact local time, fixed duration and urgency boundaries", () => {
  const now = +new Date(2024, 1, 1, 9);
  assert.equal(
    target("date", "2024-02-29", "00:00", "", now),
    +new Date(2024, 1, 29, 23, 59, 59, 999),
  );
  assert.equal(
    target("time", "2024-02-29", "14:30", "", now),
    +new Date(2024, 1, 29, 14, 30),
  );
  assert.equal(target("days", "", "", "5", now) - now, 5 * 86400000);
  for (const [n, level] of [
    [8, "On track"],
    [7, "Upcoming"],
    [3, "Upcoming"],
    [2, "Urgent"],
    [-1, "Overdue"],
  ] as const)
    assert.equal(countdown(now + n * 86400000, now).level, level);
  assert.throws(() => target("days", "", "", "-2", now));
  const { repo: r } = fixture();
  r.deadline(null, "Exam", "days", now);
  r.finishDeadline(1);
  assert.equal(r.read("deadlines")[0].done, 1);
});
test("backup round trip, duplicate-free repeat restore and rollback after a failed insert", () => {
  const { repo: r, sqlite } = fixture();
  r.habit(null, "Read", "book", green, 127);
  r.toggle(1, "2024-02-01");
  r.skill(null, "Sketch", "", 100);
  r.session(null, 1, "2024-02-01", 30, "Ink");
  r.milestone(null, 1, "Lines");
  r.deadline(null, "Show", "date", Date.now());
  r.set("theme", "dark");
  const b = JSON.parse(JSON.stringify(snapshot(r)));
  r.remove("habits", 1);
  replace(r, b);
  replace(r, b);
  assert.deepEqual(r.data(), b.data);
  const before = JSON.stringify(r.data());
  sqlite.exec(
    "CREATE TRIGGER reject_session BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT,'simulated storage failure'); END;",
  );
  assert.throws(() => replace(r, b));
  assert.equal(JSON.stringify(r.data()), before);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM habits").get()?.n, 1);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM logs").get()?.n, 1);
});
test("reject incompatible, corrupted, orphaned and overlapping backup records", () => {
  const { repo: r } = fixture();
  r.habit(null, "Read", "book", green, 127);
  r.toggle(1, "2024-02-01");
  const b = snapshot(r);
  for (const edit of [
    (c: typeof b) => {
      c.formatVersion = 99;
    },
    (c: typeof b) => {
      c.data.logs[0].habit_id = 7;
    },
    (c: typeof b) => {
      c.data.logs[0].date = "2024-02-30";
    },
    (c: typeof b) => {
      c.data.periods.push({ ...c.data.periods[0], id: 2 });
    },
    (c: typeof b) => {
      c.data.logs.push({ ...c.data.logs[0], id: 2 });
    },
  ]) {
    const c = structuredClone(b);
    edit(c);
    assert.throws(() => validate(c));
  }
  assert.throws(() => validate(null));
});
test("offline on-disk SQLite survives reopening and rejects newer migrations", () => {
  const dir = mkdtempSync(join(tmpdir(), "momentum-"));
  try {
    const path = join(dir, "momentum.db"),
      a = fixture(undefined, path);
    a.repo.habit(null, "Read", "book", green, 127);
    a.repo.toggle(1, "2024-02-01");
    a.sqlite.close();
    const b = fixture(undefined, path);
    assert.equal(b.repo.read("logs")[0].done, 1);
    b.sqlite.exec("PRAGMA user_version=99");
    b.sqlite.close();
    assert.throws(() => fixture(undefined, path), /newer/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("PDF matrix, summary, missed dates and escaped user text share actual SQLite data", () => {
  const { repo: r, setDate } = fixture();
  r.habit(null, "Read <&>", "book", green, 127);
  setDate("2024-02-03");
  r.toggle(1, "2024-02-02");
  const v = analyze(r.data(), "2024-02-01", "2024-02-03", "2024-02-03");
  const html = reportHtml(v, "today");
  assert.deepEqual(v.summaries[0].missed, ["2024-02-01"]);
  assert.match(html, /Read &lt;&amp;&gt;/);
  assert.match(
    html,
    /<td>2024-02-02<\/td><td>Fri<\/td><td>Yes<\/td><td>1\/1<\/td>/,
  );
  assert.match(html, /<p>2024-02-01<\/p>/);
  assert.match(csv(v), /"2024-02-03","Pending"/);
  assert.equal(v.rate, 33);
});
test("multi-year wide matrix includes each date in every group and every habit column", () => {
  const { repo: r } = fixture("2022-01-01");
  for (let i = 0; i < 14; i++)
    r.habit(null, "Habit " + i, "circle", green, 127);
  const v = analyze(r.data(), "2022-01-01", "2024-12-31", "2024-12-31"),
    html = reportHtml(v, "2025");
  assert.equal(v.rows.length, 1096);
  for (const d of v.rows)
    assert.equal(html.split("<td>" + d.date + "</td>").length - 1, 3);
  assert.match(html, /<th>Habit 13<\/th>/);
  assert.match(html, /Monthly breakdown/);
  assert.equal(v.summaries[13].missed.length, 1095);
});
test("explicit and system themes choose readable contrast", () => {
  const luminance = (hex: string) =>
    hex
      .slice(1)
      .match(/../g)!
      .map((s) => parseInt(s, 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
  for (const theme of ["light", "dark"]) {
    const c = palette("system", theme);
    assert.equal(c.dark, theme === "dark");
    assert.deepEqual(palette(theme, theme === "dark" ? "light" : "dark"), c);
    for (const fg of [c.text, c.muted, c.accent]) {
      const [lo, hi] = [luminance(c.bg), luminance(fg)].sort((a, b) => a - b);
      assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5);
    }
  }
});
