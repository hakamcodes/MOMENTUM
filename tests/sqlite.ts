import { DatabaseSync } from "node:sqlite";
import type { Store } from "../src/db/migrations";
import { Repository } from "../src/db/repository";
export function fixture(date = "2024-02-01", path = ":memory:") {
  const sqlite = new DatabaseSync(path);
  const store: Store = {
    execSync(sql) {
      sqlite.exec(sql);
    },
    runSync(sql, ...params) {
      const res = sqlite.prepare(sql).run(...params);
      return { lastInsertRowId: Number(res.lastInsertRowid) };
    },
    getAllSync<T>(sql: string, ...params: (string | number | null)[]) {
      return sqlite
        .prepare(sql)
        .all(...params)
        .map((x) => ({ ...x })) as T[];
    },
    withTransactionSync(fn) {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        fn();
        sqlite.exec("COMMIT");
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return {
    repo: new Repository(store, () => date),
    sqlite,
    setDate(d: string) {
      date = d;
    },
  };
}
export const green = "#337252";
