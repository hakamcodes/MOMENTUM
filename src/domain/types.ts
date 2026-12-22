export interface Habit {
  id: number;
  name: string;
  icon: string;
  color: string;
  created: string;
  archived: string | null;
  position: number;
  updated: number;
}
export interface Period {
  id: number;
  habit_id: number;
  start: string;
  end: string | null;
  mask: number;
}
export interface Log {
  id: number;
  habit_id: number;
  date: string;
  done: number;
  updated: number;
}
export interface Skill {
  id: number;
  name: string;
  description: string;
  target: number;
  created: string;
  archived: string | null;
  updated: number;
}
export interface Session {
  id: number;
  skill_id: number;
  date: string;
  minutes: number;
  notes: string;
  created: number;
  updated: number;
}
export interface Milestone {
  id: number;
  skill_id: number;
  name: string;
  done: number;
  position: number;
}
export interface Deadline {
  id: number;
  title: string;
  kind: "days" | "date" | "time";
  target: number;
  created: number;
  done: number;
}
export interface Setting {
  key: string;
  value: string;
}
export interface Data {
  activities: { id: number; name: string }[];
  intervals: {
    id: number;
    activity_id: number;
    name: string;
    started: number;
    stopped: number | null;
  }[];
  letters: {
    id: number;
    body: string;
    date: string;
    hidden: number;
    created: number;
  }[];
  photos: { id: number; letter_id: number; jpeg: string }[];
  habits: Habit[];
  periods: Period[];
  logs: Log[];
  skills: Skill[];
  sessions: Session[];
  milestones: Milestone[];
  deadlines: Deadline[];
  settings: Setting[];
}
export const tables = [
  "habits",
  "periods",
  "logs",
  "skills",
  "sessions",
  "milestones",
  "deadlines",
  "settings",
  "activities",
  "intervals",
  "letters",
  "photos",
] as const;
export type Table = (typeof tables)[number];
