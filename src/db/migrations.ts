export interface Store {
  execSync(sql: string): void;
  runSync(
    sql: string,
    ...args: (string | number | null)[]
  ): { lastInsertRowId: number };
  getAllSync<T>(sql: string, ...args: (string | number | null)[]): T[];
  withTransactionSync(fn: () => void): void;
}
export const schemaVersion = 2;
const pk = "INTEGER PRIMARY KEY AUTOINCREMENT",
  name = "TEXT NOT NULL CHECK(length(trim(name))>0)",
  bit = "INTEGER NOT NULL CHECK(done IN (0,1))",
  habit = "INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE",
  skill = "INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE";
const migrations = [
  `
CREATE TABLE habits(id ${pk},name ${name}, icon TEXT NOT NULL,color TEXT NOT NULL,created TEXT NOT NULL,archived TEXT,position INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE periods(id ${pk},habit_id ${habit},start TEXT NOT NULL,end TEXT,mask INTEGER NOT NULL CHECK(mask BETWEEN 1 AND 127),UNIQUE(habit_id,start),CHECK(end IS NULL OR start<end));
CREATE TABLE logs(id ${pk},habit_id ${habit},date TEXT NOT NULL,done ${bit},updated INTEGER NOT NULL,UNIQUE(habit_id,date));
CREATE INDEX logs_date ON logs(date);
CREATE TABLE skills(id ${pk},name ${name},description TEXT NOT NULL,target INTEGER NOT NULL CHECK(target>0),created TEXT NOT NULL,archived TEXT,updated INTEGER NOT NULL);
CREATE TABLE sessions(id ${pk},skill_id ${skill},date TEXT NOT NULL,minutes INTEGER NOT NULL CHECK(minutes>0),notes TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX sessions_by_skill ON sessions(skill_id,date);
CREATE TABLE milestones(id ${pk},skill_id ${skill},name ${name},done ${bit},position INTEGER NOT NULL);
CREATE INDEX milestones_by_skill ON milestones(skill_id,position);
CREATE TABLE deadlines(id ${pk},title TEXT NOT NULL CHECK(length(trim(title))>0),kind TEXT NOT NULL CHECK(kind IN ('days','date','time')),target INTEGER NOT NULL,created INTEGER NOT NULL,done ${bit});
CREATE TABLE settings(key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL);`,
  `CREATE TABLE activities(id ${pk},name ${name});
CREATE TABLE intervals(id ${pk},activity_id INTEGER NOT NULL REFERENCES activities(id),name ${name},started INTEGER NOT NULL,stopped INTEGER CHECK(stopped>=started));
CREATE UNIQUE INDEX running_activity ON intervals(activity_id) WHERE stopped IS NULL;
CREATE TABLE letters(id ${pk},body TEXT NOT NULL,date TEXT NOT NULL,hidden INTEGER NOT NULL CHECK(hidden IN (0,1)),created INTEGER NOT NULL);
CREATE TABLE photos(id ${pk},letter_id INTEGER NOT NULL REFERENCES letters(id) ON DELETE CASCADE,jpeg TEXT NOT NULL);`,
];
export function migrate(db: Store) {
  db.execSync(
    "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;",
  );
  const version = db.getAllSync<{ user_version: number }>(
    "PRAGMA user_version",
  )[0].user_version;
  if (version > schemaVersion)
    throw Error("This database requires a newer Momentum version.");
  for (let i = version; i < migrations.length; i++)
    db.withTransactionSync(() =>
      db.execSync(migrations[i] + "PRAGMA user_version=" + (i + 1)),
    );
}
