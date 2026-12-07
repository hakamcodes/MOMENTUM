import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { local, target, countdown, label } from "../domain/dates";
import type { Deadline } from "../domain/types";
import { useRepo, useColors } from "../hooks/state";
import {
  Btn,
  Card,
  DateField,
  Field,
  Icon,
  Row,
  Sheet,
  T,
  TimeField,
  Tool,
  confirm,
} from "./ui";
function Editor({ item, close }: { item?: Deadline; close: () => void }) {
  const r = useRepo(),
    d = new Date(item?.target ?? Date.now());
  const [title, setTitle] = useState(item?.title ?? ""),
    [kind, setKind] = useState<Deadline["kind"]>(item?.kind ?? "days"),
    [date, setDate] = useState(local(d)),
    [time, setTime] = useState(
      [d.getHours(), d.getMinutes()]
        .map((n) => String(n).padStart(2, "0"))
        .join(":"),
    ),
    [count, setCount] = useState(item ? "" : "5");
  return (
    <Sheet title={item ? "Edit deadline" : "Add deadline"} close={close}>
      <Field title="Deadline title" set={setTitle} value={title} />
      <Row wrap>
        {(["days", "date", "time"] as const).map((v, i) => (
          <Btn
            key={v}
            kind={v === kind ? "primary" : "soft"}
            onPress={() => setKind(v)}
          >
            {["Days from now", "Date", "Date & time"][i]}
          </Btn>
        ))}
      </Row>
      {kind === "days" ? (
        <>
          <Field
            numeric
            title={
              item?.kind === "days"
                ? "New days from now (optional)"
                : "Days from now"
            }
            value={count}
            set={setCount}
          />
          {item && (
            <T muted>
              Current target · {label(local(d))} {d.toLocaleTimeString()}
            </T>
          )}
        </>
      ) : (
        <DateField title="Due date" value={date} set={setDate} />
      )}
      {kind === "time" && <TimeField value={time} set={setTime} />}
      <Btn
        kind="primary"
        onPress={() => {
          r.deadline(
            item?.id ?? null,
            title,
            kind,
            kind === "days" && item?.kind === kind && !count
              ? item.target
              : target(kind, date, time, count),
          );
          close();
        }}
      >
        Save deadline
      </Btn>
      {item && (
        <>
          <Btn
            icon="check"
            onPress={() => {
              r.finishDeadline(item.id);
              close();
            }}
          >
            Mark completed
          </Btn>
          <Btn
            kind="danger"
            onPress={() =>
              confirm("Delete deadline?", item.title, "Delete", () => {
                r.remove("deadlines", item.id);
                close();
              })
            }
          >
            Delete deadline
          </Btn>
        </>
      )}
    </Sheet>
  );
}
export function Radar({ now }: { now: number }) {
  const r = useRepo(),
    c = useColors(),
    [item, set] = useState<Deadline | null | undefined>(undefined),
    list = r
      .read("deadlines")
      .filter((d) => !d.done)
      .sort((a, b) => a.target - b.target);
  return (
    <>
      {list.length ? (
        <View>
          <Row>
            <Icon name="radio" size={16} />
            <T bold>Deadline radar</T>
            <Tool name="plus" label="Add deadline" onPress={() => set(null)} />
          </Row>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {list.map((d) => {
              const v = countdown(d.target, now),
                color =
                  v.level === "On track"
                    ? c.accent
                    : v.level === "Upcoming"
                      ? c.amber
                      : c.danger;
              return (
                <Pressable
                  key={d.id}
                  accessibilityRole="button"
                  onPress={() => set(d)}
                >
                  <Card
                    style={{
                      maxWidth: 240,
                      minWidth: 154,
                      padding: 9,
                      gap: 2,
                      borderLeftWidth: 3,
                      borderLeftColor: color,
                    }}
                  >
                    <T bold size={14} numberOfLines={1}>
                      {d.title}
                    </T>
                    <T size={12} color={color}>
                      {v.level} · {v.label}
                    </T>
                  </Card>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : (
        <Row>
          <Btn icon="radio" onPress={() => set(null)}>
            Add deadline
          </Btn>
        </Row>
      )}
      {item !== undefined && (
        <Editor item={item ?? undefined} close={() => set(undefined)} />
      )}
    </>
  );
}
