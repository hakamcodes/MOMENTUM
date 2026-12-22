import Constants from "expo-constants";
import { useState } from "react";
import { Alert } from "react-native";
import * as FS from "expo-file-system/legacy";
import { useRepo, useClock } from "../../src/hooks/state";
import {
  backup,
  pickBackup,
  recoveryUri,
  restore,
  saveFile,
  textFile,
} from "../../src/services/files";
import { counts, validate } from "../../src/services/backup";
import { analyze } from "../../src/domain/analytics";
import { csv } from "../../src/services/report";
import { syncReminder } from "../../src/services/reminders";
import {
  Btn,
  Card,
  Heading,
  Row,
  Screen,
  Sheet,
  T,
  TimeField,
  confirm,
} from "../../src/components/ui";
export default function Settings() {
  const r = useRepo(),
    { today } = useClock(),
    [archives, show] = useState(false),
    [candidate, setCandidate] = useState<ReturnType<typeof validate> | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    theme = r.setting("theme", "system"),
    time = r.setting("time", "20:00"),
    on = r.setting("reminder") === "on",
    last = r.setting("lastBackup");
  async function task(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <Heading>Settings</Heading>
      <Card>
        <T bold>Appearance</T>
        <Row wrap>
          {["system", "light", "dark"].map((v) => (
            <Btn
              key={v}
              kind={theme === v ? "primary" : "soft"}
              onPress={() => r.set("theme", v)}
            >
              {v[0].toUpperCase() + v.slice(1)}
            </Btn>
          ))}
        </Row>
      </Card>
      <Card>
        <T bold>Daily habit reminder</T>
        <Row wrap>
          <Btn
            disabled={busy}
            onPress={() =>
              task(() => syncReminder(!on, { enabled: !on, time }))
            }
          >
            {on ? "Turn off reminder" : "Enable reminder"}
          </Btn>
          <TimeField
            value={time}
            set={(t) => {
              task(() => syncReminder(false, { enabled: on, time: t })).catch(
                (e) => Alert.alert("Reminder", String(e)),
              );
            }}
          />
        </Row>
      </Card>
      <Card>
        <T bold>Backup & restore</T>
        <T muted size={13}>
          {last
            ? "Last confirmed save · " + new Date(last).toLocaleString()
            : "No confirmed backup saved yet."}
        </T>
        <Btn
          disabled={busy}
          icon="save"
          onPress={() =>
            task(async () => {
              if (await backup(r, false)) Alert.alert("Backup saved");
            })
          }
        >
          Save backup to folder
        </Btn>
        <Btn
          disabled={busy}
          icon="share-2"
          onPress={() => task(() => backup(r, true))}
        >
          Share backup / Google Drive
        </Btn>
        <Btn
          disabled={busy}
          icon="upload"
          onPress={() => task(async () => setCandidate(await pickBackup()))}
        >
          Restore from file
        </Btn>
        <T muted size={13}>
          Choose Drive in the Android picker or share sheet. If Drive is
          missing, download the JSON from Drive to Downloads, or upload a saved
          backup using the Drive app.
        </T>
        <Btn
          kind="plain"
          disabled={busy}
          onPress={() =>
            task(async () => {
              if (!(await FS.getInfoAsync(recoveryUri)).exists)
                throw Error(
                  "A recovery copy becomes available after your first restore.",
                );
              setCandidate(
                validate(JSON.parse(await FS.readAsStringAsync(recoveryUri))),
              );
            })
          }
        >
          Open pre-restore recovery copy
        </Btn>
      </Card>
      <Card>
        <T bold>Data management</T>
        <Btn
          icon="grid"
          disabled={busy}
          onPress={() =>
            task(async () => {
              const d = r.habitReportData(),
                first = d.habits.reduce(
                  (a, h) => (h.created < a ? h.created : a),
                  today,
                ),
                name = "Momentum_Habits_" + today + ".csv",
                uri = await textFile(
                  name,
                  csv(analyze(d, first, today, today)),
                );
              if (await saveFile(uri, name, "text/csv"))
                Alert.alert("CSV saved");
            })
          }
        >
          Export habit CSV
        </Btn>
        <Btn icon="archive" onPress={() => show(true)}>
          Manage archived items
        </Btn>
      </Card>
      <Card>
        <T bold>Momentum · {Constants.expoConfig?.version ?? "1.0.0"}</T>
        <T muted>Build consistency. Track growth.</T>
      </Card>
      {archives && (
        <Sheet title="Archived items" close={() => show(false)}>
          {(["habits", "skills"] as const).map((table) => (
            <Card key={table}>
              <T bold>{table === "habits" ? "Habits" : "Skills"}</T>
              {!r.read(table).some((x) => x.archived) && (
                <T muted>No archived {table}.</T>
              )}
              {r
                .read(table)
                .filter((x) => x.archived)
                .map((x) => (
                  <Btn
                    key={x.id}
                    onPress={() =>
                      table === "habits"
                        ? r.archiveHabit(x.id, true)
                        : r.archiveSkill(x.id, true)
                    }
                  >
                    {"Restore · " + x.name}
                  </Btn>
                ))}
            </Card>
          ))}
        </Sheet>
      )}
      {candidate && (
        <Sheet
          title="Review backup"
          close={() => {
            if (!busy) setCandidate(null);
          }}
        >
          <T bold>Created {new Date(candidate.createdAt).toLocaleString()}</T>
          <T>{counts(candidate.data)}</T>
          <T>
            Restoring replaces all current Momentum data. A recovery copy is
            saved on this device first.
          </T>
          <Btn
            kind="danger"
            disabled={busy}
            onPress={() =>
              confirm(
                "Replace all Momentum data?",
                "This imports the reviewed backup and replaces all current records.",
                "Restore",
                () =>
                  task(async () => {
                    await restore(r, candidate);
                    setCandidate(null);
                    try {
                      await syncReminder(false);
                      Alert.alert("Restore complete");
                    } catch {
                      Alert.alert(
                        "Data restored",
                        "Android could not update the daily reminder. Check the reminder setting.",
                      );
                    }
                  }),
              )
            }
          >
            {busy ? "Restoring…" : "Replace data and restore"}
          </Btn>
        </Sheet>
      )}
    </Screen>
  );
}
