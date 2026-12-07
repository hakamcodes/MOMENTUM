import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRepo, useColors } from "../hooks/state";
import type { Habit } from "../domain/types";
import {
  Btn,
  Card,
  Field,
  Icon,
  Row,
  Sheet,
  T,
  Tool,
  confirm,
  run,
  type IconName,
} from "./ui";
export const icons: IconName[] = [
  "circle",
  "book-open",
  "activity",
  "sunrise",
  "code",
  "feather",
  "coffee",
  "music",
];
const colors = ["#337252", "#397784", "#996d24", "#805f95", "#b0594c"];
export function habitIcon(h: Habit) {
  return icons.includes(h.icon as IconName) ? (h.icon as IconName) : "circle";
}
export function HabitRow({
  habit,
  done,
  date,
  edit,
}: {
  habit: Habit;
  done: boolean;
  date: string;
  edit?: () => void;
}) {
  const r = useRepo(),
    c = useColors();
  return (
    <Card style={{ paddingVertical: 4, paddingHorizontal: 9 }}>
      <Row>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={habit.name}
          onPress={() => run(() => r.toggle(habit.id, date))}
          style={{
            flex: 1,
            minHeight: 51,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <View
            style={{
              padding: 8,
              borderRadius: 10,
              backgroundColor: habit.color + "22",
            }}
          >
            <Icon
              name={habitIcon(habit)}
              color={c.dark ? c.accent : habit.color}
            />
          </View>
          <View style={{ flex: 1 }}>
            <T
              bold
              style={{ textDecorationLine: done ? "line-through" : "none" }}
              muted={done}
            >
              {habit.name}
            </T>
          </View>
          <Icon
            name={done ? "check-circle" : "circle"}
            color={done ? c.accent : c.muted}
          />
        </Pressable>
        {edit && (
          <Tool
            name="more-horizontal"
            label={"Edit " + habit.name}
            onPress={edit}
          />
        )}
      </Row>
    </Card>
  );
}
export function HabitEditor({
  habit,
  close,
}: {
  habit?: Habit;
  close: () => void;
}) {
  const r = useRepo(),
    [name, setName] = useState(habit?.name ?? ""),
    [icon, setIcon] = useState(habit?.icon ?? "circle"),
    [color, setColor] = useState(habit?.color ?? colors[0]),
    [mask, setMask] = useState(
      habit
        ? (r.read("periods").find((p) => p.habit_id === habit.id && !p.end)
            ?.mask ?? 127)
        : 127,
    );
  return (
    <Sheet title={habit ? "Edit habit" : "New habit"} close={close}>
      <Field title="Habit name" value={name} set={setName} />
      <T bold>Schedule</T>
      <Row wrap>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
          <Btn
            key={d}
            kind={mask & (1 << i) ? "primary" : "soft"}
            onPress={() => setMask(mask ^ (1 << i))}
          >
            {d}
          </Btn>
        ))}
      </Row>
      <Btn kind="plain" onPress={() => setMask(127)}>
        Select every day
      </Btn>
      <T bold>Icon</T>
      <Row wrap>
        {icons.map((i) => (
          <Btn
            key={i}
            icon={i}
            kind={icon === i ? "primary" : "soft"}
            onPress={() => setIcon(i)}
          >
            {i}
          </Btn>
        ))}
      </Row>
      <T bold>Color</T>
      <Row wrap>
        {colors.map((v, i) => (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ selected: v === color }}
            accessibilityLabel={["Forest", "Teal", "Ochre", "Plum", "Clay"][i]}
            onPress={() => setColor(v)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: v,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {color === v && <Icon name="check" color="#fff" />}
          </Pressable>
        ))}
      </Row>
      <Btn
        kind="primary"
        onPress={() => {
          r.habit(habit?.id ?? null, name, icon, color, mask);
          close();
        }}
      >
        Save habit
      </Btn>
      {habit && (
        <>
          <Row wrap>
            <Btn
              disabled={
                r.read("habits").find((h) => !h.archived)?.id === habit.id
              }
              icon="arrow-up"
              onPress={() => r.move("habits", habit.id, -1)}
            >
              Move up
            </Btn>
            <Btn
              disabled={
                r
                  .read("habits")
                  .filter((h) => !h.archived)
                  .slice(-1)[0]?.id === habit.id
              }
              icon="arrow-down"
              onPress={() => r.move("habits", habit.id, 1)}
            >
              Move down
            </Btn>
          </Row>
          <Btn
            onPress={() => {
              r.archiveHabit(habit.id);
              close();
            }}
          >
            Archive habit
          </Btn>
          <Btn
            kind="danger"
            onPress={() =>
              confirm(
                "Delete this habit?",
                "This permanently deletes the habit, its schedules and every historical completion.",
                "Delete",
                () => {
                  r.remove("habits", habit.id);
                  close();
                },
              )
            }
          >
            Delete permanently
          </Btn>
        </>
      )}
    </Sheet>
  );
}
