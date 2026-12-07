import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { analyze, percent } from "../../src/domain/analytics";
import { label, month, parse, shift } from "../../src/domain/dates";
import { useClock, useColors, useRepo } from "../../src/hooks/state";
import {
  Bar,
  Btn,
  Card,
  DateField,
  Heading,
  Row,
  Screen,
  Sheet,
  T,
  Tool,
} from "../../src/components/ui";
import { HabitRow } from "../../src/components/Habits";
import { ReportExport } from "../../src/components/ReportExport";
export default function History() {
  const r = useRepo(),
    c = useColors(),
    { today } = useClock(),
    [selected, set] = useState(today),
    [yearly, year] = useState(false),
    [filter, setFilter] = useState<number>(),
    [picker, pick] = useState(false),
    [exporting, exp] = useState(false);
  const start = yearly ? selected.slice(0, 4) + "-01-01" : month(selected),
    end = shift(month(start, yearly ? 12 : 1), -1);
  const habits = r.read("habits"),
    periods = r.read("periods"),
    logs = r.read("logs");
  const data = useMemo(
    () => ({ habits, periods, logs }),
    [habits, periods, logs],
  );
  const result = useMemo(
    () => analyze(data, start, end, today, filter),
    [data, start, end, today, filter],
  );
  const first = useMemo(
    () =>
      habits
        .filter((h) => !filter || h.id === filter)
        .reduce((d, h) => (h.created < d ? h.created : d), today),
    [habits, filter, today],
  );
  const streak = useMemo(
    () => analyze(data, first, today, today, filter),
    [data, first, today, filter],
  );
  const calendar = result.rows.filter(
      (x) => x.date.slice(0, 7) === selected.slice(0, 7),
    ),
    row = calendar.find((x) => x.date === selected);
  return (
    <Screen>
      <Heading
        action={
          <Btn icon="download" onPress={() => exp(true)}>
            Export PDF
          </Btn>
        }
      >
        History
      </Heading>
      <Row wrap>
        <Btn kind={yearly ? "soft" : "primary"} onPress={() => year(false)}>
          Month
        </Btn>
        <Btn kind={yearly ? "primary" : "soft"} onPress={() => year(true)}>
          Year
        </Btn>
        <Btn icon="filter" onPress={() => pick(true)}>
          {habits.find((h) => h.id === filter)?.name ?? "All habits"}
        </Btn>
      </Row>
      <Card>
        <Row>
          <Tool
            name="chevron-left"
            label="Previous period"
            onPress={() => set(month(selected, yearly ? -12 : -1))}
          />
          <View style={{ flex: 1, alignItems: "center" }}>
            <T bold size={19}>
              {yearly
                ? selected.slice(0, 4)
                : label(selected, { month: "long", year: "numeric" })}
            </T>
          </View>
          <Tool
            name="chevron-right"
            label="Next period"
            disabled={month(selected, yearly ? 12 : 1) > today}
            onPress={() => {
              const d = month(selected, yearly ? 12 : 1);
              if (d <= today) set(d);
            }}
          />
        </Row>
        <T size={34} bold>
          {result.scheduled ? result.rate + "%" : "—"}
        </T>
        <T muted>
          {result.completed} completed of {result.scheduled} scheduled
        </T>
        <Bar value={result.rate} />
        <Row wrap>
          <T>{result.missed} missed</T>
          <T>· {result.pending} pending</T>
          <T>· {result.perfect} perfect days</T>
        </Row>
      </Card>
      <Card>
        <T bold>Streaks · all time</T>
        <T>
          {streak.current} current · {streak.longest} longest
        </T>
        <T muted size={13}>
          {filter
            ? "Consecutive scheduled completions."
            : "Consecutive perfect scheduled days."}
        </T>
      </Card>
      {yearly && (
        <Card>
          <T bold>Monthly performance</T>
          {Array.from({ length: 12 }, (_, i) => {
            const d = month(start, i),
              rows = result.rows.filter((z) =>
                z.date.startsWith(d.slice(0, 7)),
              ),
              due = rows.reduce((a, b) => a + b.due, 0),
              done = rows.reduce((a, b) => a + b.done, 0);
            return (
              <Btn key={d} disabled={d > today} onPress={() => set(d)}>
                {label(d, { month: "long" }) +
                  " · " +
                  done +
                  "/" +
                  due +
                  (due ? " · " + percent(done, due) + "%" : "")}
              </Btn>
            );
          })}
        </Card>
      )}
      <Card>
        <T bold size={17}>
          {label(selected, { month: "long", year: "numeric" })}
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {["S", "M", "T", "W", "T", "F", "S"].map((v, i) => (
            <View
              key={"w" + i}
              style={{ width: "14.28%", alignItems: "center" }}
            >
              <T muted>{v}</T>
            </View>
          ))}
          {Array.from({ length: parse(month(selected)).getDay() }, (_, i) => (
            <View key={"e" + i} style={{ width: "14.28%" }} />
          ))}
          {calendar.map((d) => (
            <Pressable
              key={d.date}
              disabled={d.date > today}
              accessibilityLabel={
                d.date + " " + d.done + " of " + d.due + " completed"
              }
              accessibilityRole="button"
              onPress={() => set(d.date)}
              style={{ width: "14.28%", minHeight: 44, padding: 2 }}
            >
              <View
                style={{
                  flex: 1,
                  justifyContent: "center",
                  alignItems: "center",
                  backgroundColor:
                    d.due && d.done === d.due
                      ? c.accent
                      : d.done
                        ? c.soft
                        : c.bg,
                  borderRadius: 8,
                  borderWidth: d.date === selected ? 2 : 0,
                  borderColor: c.accent,
                  opacity: d.date > today ? 0.4 : 1,
                }}
              >
                <T size={13} color={d.due && d.done === d.due ? c.bg : c.text}>
                  {Number(d.date.slice(-2))}
                </T>
              </View>
            </Pressable>
          ))}
        </View>
        <T muted size={12}>
          Filled · perfect day Tinted · partial day
        </T>
      </Card>
      <DateField title="Inspect date" value={selected} set={set} max={today} />
      {row?.due ? (
        result.habits.map((h, i) =>
          row.cells[i] === "Completed" ||
          row.cells[i] === "Pending" ||
          row.cells[i] === "Missed" ? (
            <HabitRow
              key={h.id}
              date={selected}
              habit={h}
              done={row.cells[i] === "Completed"}
            />
          ) : null,
        )
      ) : (
        <T muted>No scheduled habits on this date.</T>
      )}
      <Heading>Habit performance</Heading>
      {result.summaries.map((s) => (
        <Card key={s.habit.id}>
          <T bold>{s.habit.name}</T>
          <T muted>
            {s.completed} of {s.scheduled} completed ·{" "}
            {s.scheduled ? percent(s.completed, s.scheduled) + "%" : "—"}
          </T>
          <Bar value={percent(s.completed, s.scheduled)} />
        </Card>
      ))}
      {picker && (
        <Sheet title="Filter habits" close={() => pick(false)}>
          {[{ id: undefined, name: "All habits" }, ...habits].map((h) => (
            <Btn
              key={h.id ?? "all"}
              onPress={() => {
                setFilter(h.id);
                pick(false);
              }}
            >
              {h.name}
            </Btn>
          ))}
        </Sheet>
      )}
      {exporting && <ReportExport today={today} close={() => exp(false)} />}
    </Screen>
  );
}
