import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Picker from "expo-document-picker";
import {
  backup,
  pickBackup,
  recoveryUri,
  restore,
} from "../src/services/files";
import { snapshot, validate } from "../src/services/backup";
import { fixture, green } from "./sqlite";
jest.mock("expo-file-system/legacy", () => ({
  documentDirectory: "doc/",
  cacheDirectory: "cache/",
  EncodingType: { Base64: "base64" },
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  copyAsync: jest.fn(),
  deleteAsync: jest.fn(),
  StorageAccessFramework: {
    requestDirectoryPermissionsAsync: jest.fn(),
    createFileAsync: jest.fn(),
  },
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
let files: Map<string, string>;
beforeEach(() => {
  jest.resetAllMocks();
  files = new Map();
  jest.mocked(FS.writeAsStringAsync).mockImplementation(async (p, s) => {
    files.set(p, s);
  });
  jest.mocked(FS.readAsStringAsync).mockImplementation(async (p) => {
    if (!files.has(p)) throw Error("Unreadable file");
    return files.get(p)!;
  });
  jest.mocked(FS.copyAsync).mockImplementation(async (o) => {
    files.set(o.to, files.get(o.from)!);
  });
  jest.mocked(FS.deleteAsync).mockResolvedValue();
});
test("cancelled picker and shared backup leave the confirmed-save date unchanged", async () => {
  const { repo } = fixture();
  jest
    .mocked(FS.StorageAccessFramework.requestDirectoryPermissionsAsync)
    .mockResolvedValue({ granted: false });
  expect(await backup(repo, false)).toBe(false);
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockResolvedValue();
  expect(await backup(repo, true)).toBe(false);
  expect(repo.setting("lastBackup")).toBe("");
  jest
    .mocked(Picker.getDocumentAsync)
    .mockResolvedValue({ canceled: true, assets: null });
  expect(await pickBackup()).toBeNull();
});
test("save metadata follows a successful document write and survives a later write failure", async () => {
  const { repo } = fixture();
  jest
    .mocked(FS.StorageAccessFramework.requestDirectoryPermissionsAsync)
    .mockResolvedValue({ granted: true, directoryUri: "folder" });
  jest
    .mocked(FS.StorageAccessFramework.createFileAsync)
    .mockResolvedValue("folder/backup");
  expect(await backup(repo, false)).toBe(true);
  const saved = repo.setting("lastBackup");
  expect(saved).toBeTruthy();
  expect(validate(JSON.parse(files.get("folder/backup")!)).application).toBe(
    "Momentum",
  );
  jest.mocked(FS.writeAsStringAsync).mockImplementation(async (uri) => {
    if (uri === "folder/backup") throw Error("Storage full");
  });
  await expect(backup(repo, false)).rejects.toThrow();
  expect(repo.setting("lastBackup")).toBe(saved);
});
test("restore verifies a recovery file and can re-import it", async () => {
  const a = fixture().repo,
    b = fixture().repo;
  a.habit(null, "Original", "circle", green, 127);
  b.habit(null, "Replacement", "circle", green, 127);
  await restore(a, snapshot(b));
  expect(a.read("habits")[0].name).toBe("Replacement");
  const recovery = validate(JSON.parse(files.get(recoveryUri)!));
  expect(recovery.data.habits[0].name).toBe("Original");
  await restore(a, recovery);
  expect(a.read("habits")[0].name).toBe("Original");
});
test("failed recovery verification preserves the current database", async () => {
  const a = fixture().repo,
    b = fixture().repo;
  a.habit(null, "Original", "circle", green, 127);
  jest.mocked(FS.copyAsync).mockImplementation(async (o) => {
    files.set(o.to, "truncated");
  });
  await expect(restore(a, snapshot(b))).rejects.toThrow(/recovery/i);
  expect(a.read("habits")[0].name).toBe("Original");
});
test("restore does not discard an intervening edit while saving recovery data", async () => {
  const a = fixture().repo,
    b = fixture().repo;
  jest.mocked(FS.copyAsync).mockImplementation(async (o) => {
    files.set(o.to, files.get(o.from)!);
    a.habit(null, "New edit", "circle", green, 127);
  });
  await expect(restore(a, snapshot(b))).rejects.toThrow(/Data changed/);
  expect(a.read("habits")[0].name).toBe("New edit");
});
