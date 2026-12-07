import { tables, type Data, type Table } from "../domain/types";
import { valid } from "../domain/dates";
import { schemaVersion } from "../db/migrations";
import type { Repository } from "../db/repository";
export const columns = {
  habits: "id name icon color created archived position updated",
  periods: "id habit_id start end mask",
  logs: "id habit_id date done updated",
  skills: "id name description target created archived updated",
  sessions: "id skill_id date minutes notes created updated",
  milestones: "id skill_id name done position",
  deadlines: "id title kind target created done",
  settings: "key value",
};
export function snapshot(repo: Repository) {
  return {
    application: "Momentum",
    formatVersion: 1,
    schemaVersion,
    createdAt: new Date().toISOString(),
    data: repo.data(),
  };
}
type Backup = ReturnType<typeof snapshot>;
const fail = (why: string): never => {
  throw Error("Invalid backup. " + why);
};
export function validate(raw: unknown): Backup {
  if (!raw || typeof raw !== "object") return fail("Expected a JSON object.");
  const b = raw as Backup;
  if (
    b.application !== "Momentum" ||
    b.formatVersion !== 1 ||
    b.schemaVersion !== schemaVersion ||
    !b.data ||
    typeof b.createdAt !== "string" ||
    !Number.isFinite(Date.parse(b.createdAt))
  )
    return fail("Unsupported format, version or timestamp.");
  const ids = new Map<Table, Set<unknown>>();
  for (const t of tables) {
    const rows = b.data[t];
    if (!Array.isArray(rows)) return fail("Missing " + t + ".");
    const seen = new Set();
    ids.set(t, seen);
    const keys = columns[t].split(" ");
    for (const obj of rows) {
      if (
        !obj ||
        typeof obj !== "object" ||
        Object.keys(obj).length !== keys.length
      )
        return fail("Malformed " + t + " row.");
      const row = obj as unknown as Record<string, unknown>;
      for (const k of keys) {
        const v = row[k];
        if (
          ["start", "end", "date", "archived"].includes(k) ||
          (k === "created" && ["habits", "skills"].includes(t))
        ) {
          if (!(v === null && ["end", "archived"].includes(k)) && !valid(v))
            return fail("Invalid calendar date.");
        } else if (
          [
            "name",
            "title",
            "icon",
            "color",
            "description",
            "notes",
            "kind",
            "key",
            "value",
          ].includes(k)
        ) {
          if (
            typeof v !== "string" ||
            (["name", "title", "key"].includes(k) && !v.trim())
          )
            return fail("Invalid text field.");
          if (k === "color" && !/^#[a-fA-F0-9]{6}$/.test(v))
            return fail("Invalid habit color.");
          if (k === "kind" && !["days", "date", "time"].includes(v))
            return fail("Unknown deadline type.");
        } else if (
          typeof v !== "number" ||
          !Number.isSafeInteger(v) ||
          v < 0 ||
          (["id", "habit_id", "skill_id", "minutes", "target", "mask"].includes(
            k,
          ) &&
            v < 1) ||
          (k === "mask" && v > 127) ||
          (k === "done" && v > 1)
        )
          return fail("Invalid numeric field.");
      }
      const key = row[t === "settings" ? "key" : "id"];
      if (seen.has(key)) return fail("Duplicate " + t + " identifier.");
      seen.add(key);
      if ("habit_id" in row && !ids.get("habits")?.has(row.habit_id))
        return fail("Missing parent habit.");
      if ("skill_id" in row && !ids.get("skills")?.has(row.skill_id))
        return fail("Missing parent skill.");
    }
  }
  const habits = new Map(b.data.habits.map((h) => [h.id, h]));
  const last = new Map<number, string | null>();
  for (const p of [...b.data.periods].sort((a, c) =>
    a.start.localeCompare(c.start),
  )) {
    const prev = last.get(p.habit_id);
    if (
      prev === null ||
      (prev && prev > p.start) ||
      (p.end && p.end <= p.start) ||
      p.start < habits.get(p.habit_id)!.created
    )
      return fail("Overlapping or invalid schedule periods.");
    last.set(p.habit_id, p.end);
  }
  for (const h of b.data.habits) {
    if (h.archived && last.get(h.id) === null)
      return fail("Archived habit has an open schedule.");
    if (!h.archived && last.get(h.id) !== null)
      return fail("Active habit has no current schedule.");
  }
  for (const h of [...b.data.habits, ...b.data.skills]) {
    if (h.archived && h.archived < h.created)
      return fail("Archive date precedes creation.");
  }
  const logKeys = new Set<string>();
  for (const l of b.data.logs) {
    const k = l.habit_id + "/" + l.date;
    if (l.date < habits.get(l.habit_id)!.created)
      return fail("Log date precedes habit creation.");
    if (logKeys.has(k)) return fail("Duplicate habit/date.");
    logKeys.add(k);
  }
  for (const s of b.data.settings) {
    if (
      (s.key === "lastBackup" && !Number.isFinite(Date.parse(s.value))) ||
      (s.key === "theme" && !["system", "light", "dark"].includes(s.value)) ||
      (s.key === "reminder" && !["on", "off"].includes(s.value)) ||
      (s.key === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.value)) ||
      (s.key.startsWith("schedule.") &&
        (!Number.isInteger(+s.value) || +s.value < 1 || +s.value > 127))
    )
      return fail("Invalid preference.");
  }
  return b;
}
export function replace(repo: Repository, backup: Backup) {
  const b = validate(backup);
  repo.change(tables, () => {
    for (const t of [...tables].reverse()) repo.db.runSync("DELETE FROM " + t);
    for (const t of tables) {
      const keys = columns[t].split(" "),
        sql =
          "INSERT INTO " +
          t +
          "(" +
          keys.join(",") +
          ") VALUES(" +
          keys.map(() => "?").join(",") +
          ")";
      for (const item of b.data[t]) {
        const row = item as unknown as Record<string, string | number | null>;
        repo.db.runSync(sql, ...keys.map((k) => row[k]));
      }
    }
    if (repo.db.getAllSync("PRAGMA foreign_key_check").length)
      throw Error("Backup relationships failed verification.");
  });
}
export function counts(data: Data) {
  return tables.map((t) => data[t].length + " " + t).join(" · ");
}
