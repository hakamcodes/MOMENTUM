import { useCallback, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useRepo, useClock } from "../../src/hooks/state";
import {
  Btn,
  Card,
  DateField,
  Field,
  Heading,
  Row,
  Screen,
  Sheet,
  T,
} from "../../src/components/ui";
import {
  dailyTotals,
  saveActivity,
  startActivity,
  stopActivity,
} from "../../src/services/activities";

function duration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return (
    Math.floor(seconds / 3600) +
    "h " +
    (Math.floor(seconds / 60) % 60) +
    "m " +
    (seconds % 60) +
    "s"
  );
}
export default function Time() {
  const repo = useRepo();
  const { now, today } = useClock();
  const [day, setDay] = useState<string>();
  const [edit, setEdit] = useState<number | null>();
  const [name, setName] = useState("");
  const intervals = repo.read("intervals");
  const active = intervals.some((interval) => interval.stopped === null);
  const [tick, setTick] = useState(now);
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      let timer: ReturnType<typeof setInterval> | undefined;
      function refresh(state: string) {
        clearInterval(timer);
        if (state === "active") {
          setTick(Date.now());
          timer = setInterval(() => setTick(Date.now()), 1000);
        }
      }
      refresh(AppState.currentState);
      const subscription = AppState.addEventListener("change", refresh);
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, [active]),
  );
  const currentTime = Math.max(now, tick);
  const totals = dailyTotals(intervals, day ?? today, currentTime);
  return (
    <Screen>
      <Heading>Time tracking</Heading>
      {repo.read("activities").map((activity) => {
        const running = intervals.find(
          (i) => i.activity_id === activity.id && i.stopped === null,
        );
        return (
          <Card key={activity.id}>
            <T bold>{activity.name}</T>
            {running && (
              <T>Running · {duration(currentTime - running.started)}</T>
            )}
            <Row>
              <Btn
                kind="primary"
                onPress={() =>
                  running
                    ? stopActivity(repo, running.id)
                    : startActivity(repo, activity.id)
                }
              >
                {running ? "Stop" : "Start"}
              </Btn>
              <Btn
                onPress={() => {
                  setName(activity.name);
                  setEdit(activity.id);
                }}
              >
                Edit
              </Btn>
            </Row>
          </Card>
        );
      })}
      <Btn
        icon="plus"
        onPress={() => {
          setName("");
          setEdit(null);
        }}
      >
        Add activity
      </Btn>
      <Heading>Daily totals</Heading>
      <DateField
        title="Day"
        value={day ?? today}
        max={today}
        set={(d) => setDay(d === today ? undefined : d)}
      />
      {totals.size === 0 && <T muted>No time recorded for this day.</T>}
      {Array.from(totals, ([label, ms]) => (
        <Card key={label}>
          <T bold>{label}</T>
          <T>{duration(ms)}</T>
        </Card>
      ))}
      {edit !== undefined && (
        <Sheet
          title={edit === null ? "New activity" : "Edit activity"}
          close={() => setEdit(undefined)}
        >
          <Field title="Activity name" value={name} set={setName} />
          <Btn
            kind="primary"
            onPress={() => {
              saveActivity(repo, edit, name);
              setEdit(undefined);
            }}
          >
            Save activity
          </Btn>
        </Sheet>
      )}
    </Screen>
  );
}
