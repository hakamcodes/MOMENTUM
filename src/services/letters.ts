import type { Repository } from "../db/repository";
import { local, valid } from "../domain/dates";

export function sealLetter(
  repo: Repository,
  body: string,
  date: string,
  hidden: boolean,
  photos: string[],
  now = Date.now(),
) {
  if (!body.trim()) throw Error("Write your letter before saving.");
  if (!valid(date) || date <= local(new Date(now)))
    throw Error("Choose a future date.");
  if (photos.length > 3) throw Error("Choose up to three photos.");
  repo.change(["letters", "photos"], () => {
    const result = repo.db.runSync(
      "INSERT INTO letters(body,date,hidden,created) VALUES(?,?,?,?)",
      body.trim(),
      date,
      Number(hidden),
      now,
    );
    for (const photo of photos)
      repo.db.runSync(
        "INSERT INTO photos(letter_id,jpeg) VALUES(?,?)",
        result.lastInsertRowId,
        photo,
      );
  });
}
export function deleteLetter(repo: Repository, id: number, today = local()) {
  repo.change(["letters", "photos"], () => {
    repo.db.runSync("DELETE FROM letters WHERE id=? AND date<=?", id, today);
  });
}
