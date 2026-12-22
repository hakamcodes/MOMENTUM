import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./sqlite";
import {
  dailyTotals,
  saveActivity,
  startActivity,
  stopActivity,
} from "../src/services/activities";
import { sealLetter, deleteLetter } from "../src/services/letters";
import { snapshot, replace, validate } from "../src/services/backup";

test("overnight activity, restart and rename preserve daily totals", () => {
  const { repo } = fixture();
  const start = +new Date(2025, 0, 1, 23);
  saveActivity(repo, null, "Sleep");
  startActivity(repo, 1, start);
  const restored = fixture().repo;
  replace(restored, snapshot(repo));
  saveActivity(restored, 1, "Rest");
  stopActivity(restored, 1, start + 7200000);
  startActivity(restored, 1, start + 10800000);
  assert.deepEqual(
    [
      ...dailyTotals(
        restored.read("intervals"),
        "2025-01-01",
        start + 14400000,
      ),
    ],
    [["Sleep", 3600000]],
  );
  assert.deepEqual(
    [
      ...dailyTotals(
        restored.read("intervals"),
        "2025-01-02",
        start + 14400000,
      ),
    ],
    [
      ["Sleep", 3600000],
      ["Rest", 3600000],
    ],
  );
});
test("sealed letters and photos restore and delete together only when due", () => {
  const { repo } = fixture();
  sealLetter(
    repo,
    "hello",
    "2025-02-01",
    true,
    ["aGVsbG8="],
    +new Date(2025, 0, 1),
  );
  const restored = fixture().repo;
  replace(restored, snapshot(repo));
  deleteLetter(restored, 1, "2025-01-31");
  assert.equal(restored.read("letters")[0].body, "hello");
  assert.equal(restored.read("photos")[0].jpeg, "aGVsbG8=");
  deleteLetter(restored, 1, "2025-02-01");
  assert.equal(restored.read("letters").length, 0);
  assert.equal(restored.read("photos").length, 0);
});
test("original backup imports with empty new tables", () => {
  const b = snapshot(fixture().repo);
  const { activities, intervals, letters, photos, ...legacy } = b.data;
  assert.deepEqual(
    validate({ ...b, schemaVersion: 1, data: legacy }).data,
    b.data,
  );
});
