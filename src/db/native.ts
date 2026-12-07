import { openDatabaseSync } from "expo-sqlite";
import { Repository } from "./repository";
let instance: Repository | undefined;
export function repository() {
  return (instance ??= new Repository(openDatabaseSync("momentum.db")));
}
