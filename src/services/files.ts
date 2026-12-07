import * as FS from "expo-file-system/legacy";
import * as Picker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { local } from "../domain/dates";
import { snapshot, validate, replace } from "./backup";
import type { Repository } from "../db/repository";
export function stamp(now = new Date()) {
  return (
    local(now) +
    "_" +
    [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((n) => String(n).padStart(2, "0"))
      .join("")
  );
}
export async function saveFile(uri: string, name: string, type: string) {
  const dir =
    await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!dir.granted) return false;
  const dest = await FS.StorageAccessFramework.createFileAsync(
    dir.directoryUri,
    name,
    type,
  );
  try {
    const content = await FS.readAsStringAsync(uri, {
      encoding: FS.EncodingType.Base64,
    });
    await FS.writeAsStringAsync(dest, content, {
      encoding: FS.EncodingType.Base64,
    });
    return true;
  } catch (e) {
    await FS.deleteAsync(dest, { idempotent: true }).catch(() => {});
    throw e;
  }
}
export async function shareFile(uri: string, mimeType: string) {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("Android sharing is unavailable. Use Save to folder.");
  await Sharing.shareAsync(uri, { mimeType });
}
export async function textFile(name: string, content: string) {
  const uri = FS.cacheDirectory + name;
  await FS.writeAsStringAsync(uri, content);
  return uri;
}
export async function backup(repo: Repository, share: boolean) {
  const name = "Momentum_Backup_" + stamp() + ".json",
    uri = await textFile(name, JSON.stringify(snapshot(repo)));
  if (share) {
    await shareFile(uri, "application/json");
    return false;
  }
  if (await saveFile(uri, name, "application/json")) {
    repo.set("lastBackup", new Date().toISOString());
    return true;
  }
  return false;
}
export async function pickBackup() {
  const result = await Picker.getDocumentAsync({
    type: "*/*",
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  return validate(JSON.parse(await FS.readAsStringAsync(result.assets[0].uri)));
}
export const recoveryUri = FS.documentDirectory + "Momentum_Recovery.json";
export async function restore(
  repo: Repository,
  b: ReturnType<typeof validate>,
) {
  validate(b);
  const revision = repo.version();
  const payload = JSON.stringify(snapshot(repo)),
    temp = recoveryUri + ".tmp";
  await FS.writeAsStringAsync(temp, payload);
  const readback = await FS.readAsStringAsync(temp);
  if (readback !== payload) throw Error("Recovery backup verification failed.");
  validate(JSON.parse(readback));
  await FS.copyAsync({ from: temp, to: recoveryUri });
  if ((await FS.readAsStringAsync(recoveryUri)) !== payload)
    throw Error("Could not save the recovery backup.");
  if (repo.version() !== revision)
    throw Error(
      "Data changed while preparing the recovery copy. Review the backup and try again.",
    );
  replace(repo, b);
  await FS.deleteAsync(temp, { idempotent: true }).catch(() => {});
}
