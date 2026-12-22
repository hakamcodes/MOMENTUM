import { migrate, type Store } from "./migrations";
import { tables, type Data, type Table, type Deadline } from "../domain/types";
import { local, shift, valid } from "../domain/dates";
import { indexHabits } from "../domain/analytics";
const required = (s: string) => {
  if (!s.trim()) throw Error("Enter a name.");
  return s.trim();
};
const positive = (n: number) => {
  if (!Number.isSafeInteger(n) || n < 1)
    throw Error("Enter a positive duration in whole minutes.");
  return n;
};
export class Repository {
  private listeners = new Set<() => void>();
  private cache: Partial<Data> = {};
  revision = 0;
  constructor(
    public db: Store,
    private today = () => local(),
  ) {
    migrate(db);
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  version = () => this.revision;
  read<K extends Table>(table: K): Data[K] {
    if (!this.cache[table])
      Object.assign(this.cache, {
        [table]: this.db.getAllSync(
          "SELECT * FROM " +
            table +
            (table === "habits" || table === "milestones"
              ? " ORDER BY position,id"
              : ""),
        ),
      });
    return this.cache[table] as Data[K];
  }
  habitReportData() {
    return {
      habits: this.read("habits"),
      periods: this.read("periods"),
      logs: this.read("logs"),
    };
  }
  data(): Data {
    return Object.fromEntries(
      tables.map((t) => [t, this.read(t)]),
    ) as unknown as Data;
  }
  change(affected: readonly Table[], fn: () => void) {
    this.db.withTransactionSync(fn);
    for (const t of affected) delete this.cache[t];
    this.revision++;
    for (const cb of this.listeners) cb();
  }
  setting(key: string, fallback = "") {
    return this.read("settings").find((x) => x.key === key)?.value ?? fallback;
  }
  set(key: string, value: string) {
    this.change(["settings"], () =>
      this.db.runSync(
        "INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        key,
        value,
      ),
    );
  }
  logsOn(date: string) {
    return this.db.getAllSync<Data["logs"][number]>(
      "SELECT * FROM logs WHERE date=?",
      date,
    );
  }
  private schedule(id: number, mask: number | null) {
    // A completed day keeps its eligibility when its habit is edited or archived.
    const today = this.today();
    const checked = this.logsOn(today).some(
      (log) => log.habit_id === id && log.done,
    );
    const date = checked ? shift(today, 1) : today;
    this.db.runSync(
      "DELETE FROM periods WHERE habit_id=? AND start>=?",
      id,
      date,
    );
    this.db.runSync(
      "UPDATE periods SET end=? WHERE habit_id=? AND start<? AND (end IS NULL OR end>?)",
      date,
      id,
      date,
      date,
    );
    if (mask !== null)
      this.db.runSync(
        "INSERT INTO periods(habit_id,start,mask) VALUES(?,?,?)",
        id,
        date,
        mask,
      );
  }
  habit(
    id: number | null,
    name: string,
    icon: string,
    color: string,
    mask: number,
  ) {
    if (!Number.isInteger(mask) || mask < 1 || mask > 127)
      throw Error("Choose at least one weekday.");
    this.change(["habits", "periods"], () => {
      if (id === null) {
        const result = this.db.runSync(
          "INSERT INTO habits(name,icon,color,created,position,updated) SELECT ?,?,?,?,COALESCE(MAX(position),0)+1,? FROM habits",
          required(name),
          icon,
          color,
          this.today(),
          Date.now(),
        );
        this.schedule(result.lastInsertRowId, mask);
      } else {
        this.db.runSync(
          "UPDATE habits SET name=?,icon=?,color=?,updated=? WHERE id=?",
          required(name),
          icon,
          color,
          Date.now(),
          id,
        );
        if (
          this.read("periods").find((p) => p.habit_id === id && !p.end)
            ?.mask !== mask
        )
          this.schedule(id, mask);
      }
    });
  }
  archiveHabit(id: number, restore = false) {
    const date = this.today();
    const last = this.read("periods")
      .filter((p) => p.habit_id === id)
      .sort((a, b) => b.start.localeCompare(a.start))[0];
    this.change(["habits", "periods", "settings"], () => {
      if (!restore && last)
        this.db.runSync(
          "INSERT OR REPLACE INTO settings VALUES(?,?)",
          "schedule." + id,
          String(last.mask),
        );
      this.schedule(
        id,
        restore
          ? Number(this.setting("schedule." + id, String(last?.mask ?? 127)))
          : null,
      );
      this.db.runSync(
        "UPDATE habits SET archived=?,updated=? WHERE id=?",
        restore ? null : date,
        Date.now(),
        id,
      );
    });
  }
  toggle(id: number, date: string) {
    const h = this.read("habits").find((h) => h.id === id);
    if (
      !valid(date) ||
      !h ||
      !["Completed", "Missed", "Pending"].includes(
        indexHabits(
          { periods: this.read("periods"), logs: this.logsOn(date) },
          this.today(),
        )(h, date),
      )
    )
      throw Error("This habit is not scheduled on that date.");
    this.change(["logs"], () =>
      this.db.runSync(
        "INSERT INTO logs(habit_id,date,done,updated) VALUES(?,?,1,?) ON CONFLICT(habit_id,date) DO UPDATE SET done=1-done,updated=excluded.updated",
        id,
        date,
        Date.now(),
      ),
    );
  }
  remove(
    table: "habits" | "skills" | "deadlines" | "sessions" | "milestones",
    id: number,
  ) {
    this.change(tables, () => {
      this.db.runSync("DELETE FROM " + table + " WHERE id=?", id);
      if (table === "habits")
        this.db.runSync("DELETE FROM settings WHERE key=?", "schedule." + id);
    });
  }
  move(table: "habits" | "milestones", id: number, delta: number) {
    const all = this.read(table);
    const item = all.find((x) => x.id === id);
    if (!item) return;
    const list = all.filter((x) =>
      "skill_id" in item
        ? "skill_id" in x && x.skill_id === item.skill_id
        : "archived" in x && !x.archived,
    );
    const i = list.findIndex((x) => x.id === id),
      j = i + delta;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    this.change([table], () =>
      list.forEach((x, n) =>
        this.db.runSync(
          "UPDATE " + table + " SET position=? WHERE id=?",
          n,
          x.id,
        ),
      ),
    );
  }
  skill(id: number | null, name: string, description: string, target: number) {
    this.change(["skills"], () =>
      id === null
        ? this.db.runSync(
            "INSERT INTO skills(name,description,target,created,updated) VALUES(?,?,?,?,?)",
            required(name),
            description,
            positive(target),
            this.today(),
            Date.now(),
          )
        : this.db.runSync(
            "UPDATE skills SET name=?,description=?,target=?,updated=? WHERE id=?",
            required(name),
            description,
            positive(target),
            Date.now(),
            id,
          ),
    );
  }
  archiveSkill(id: number, restore = false) {
    this.change(["skills"], () =>
      this.db.runSync(
        "UPDATE skills SET archived=?,updated=? WHERE id=?",
        restore ? null : this.today(),
        Date.now(),
        id,
      ),
    );
  }
  session(
    id: number | null,
    skill: number,
    date: string,
    minutes: number,
    notes: string,
  ) {
    if (!valid(date) || date > this.today())
      throw Error("Select today or an earlier session date.");
    this.change(["sessions"], () =>
      id === null
        ? this.db.runSync(
            "INSERT INTO sessions(skill_id,date,minutes,notes,created,updated) VALUES(?,?,?,?,?,?)",
            skill,
            date,
            positive(minutes),
            notes,
            Date.now(),
            Date.now(),
          )
        : this.db.runSync(
            "UPDATE sessions SET date=?,minutes=?,notes=?,updated=? WHERE id=? AND skill_id=?",
            date,
            positive(minutes),
            notes,
            Date.now(),
            id,
            skill,
          ),
    );
  }
  milestone(id: number | null, skill: number, name: string) {
    this.change(["milestones"], () =>
      id === null
        ? this.db.runSync(
            "INSERT INTO milestones(skill_id,name,done,position) SELECT ?,?,0,COALESCE(MAX(position),0)+1 FROM milestones WHERE skill_id=?",
            skill,
            required(name),
            skill,
          )
        : this.db.runSync(
            "UPDATE milestones SET name=? WHERE id=?",
            required(name),
            id,
          ),
    );
  }
  checkMilestone(id: number) {
    this.change(["milestones"], () =>
      this.db.runSync("UPDATE milestones SET done=1-done WHERE id=?", id),
    );
  }
  deadline(
    id: number | null,
    title: string,
    kind: Deadline["kind"],
    target: number,
  ) {
    if (!Number.isSafeInteger(target)) throw Error("Invalid deadline.");
    this.change(["deadlines"], () =>
      id === null
        ? this.db.runSync(
            "INSERT INTO deadlines(title,kind,target,created,done) VALUES(?,?,?,?,0)",
            required(title),
            kind,
            target,
            Date.now(),
          )
        : this.db.runSync(
            "UPDATE deadlines SET title=?,kind=?,target=? WHERE id=?",
            required(title),
            kind,
            target,
            id,
          ),
    );
  }
  finishDeadline(id: number) {
    this.change(["deadlines"], () =>
      this.db.runSync("UPDATE deadlines SET done=1 WHERE id=?", id),
    );
  }
}
