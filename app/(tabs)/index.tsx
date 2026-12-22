import { useMemo, useState } from "react";
import { Image, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useColors, useClock, useRepo } from "../../src/hooks/state";
import { label } from "../../src/domain/dates";
import { indexHabits, percent } from "../../src/domain/analytics";
import type { Habit } from "../../src/domain/types";
import {
  Btn,
  Empty,
  Row,
  Screen,
  Sheet,
  T,
  Tool,
} from "../../src/components/ui";
import { HabitEditor, HabitRow } from "../../src/components/Habits";
import { Radar } from "../../src/components/Deadlines";
export default function Today() {
  const r = useRepo(),
    c = useColors(),
    { now, today } = useClock(),
    [edit, setEdit] = useState<Habit | null | undefined>(),
    [manage, setManage] = useState(false);
  const logs = r.logsOn(today),
    periods = r.read("periods"),
    status = useMemo(
      () => indexHabits({ logs, periods }, today),
      [logs, periods, today],
    );
  const active = r.read("habits").filter((h) => !h.archived),
    list = r
      .read("habits")
      .filter((h) => ["Pending", "Completed"].includes(status(h, today))),
    done = list.filter((h) => status(h, today) === "Completed").length,
    rate = percent(done, list.length);
  return (
    <Screen>
      <Row>
        <Image
          accessibilityIgnoresInvertColors
          source={require("../../assets/icon.png")}
          style={{ width: 35, height: 35, borderRadius: 10 }}
        />
        <T bold size={24} style={{ letterSpacing: -1 }}>
          Momentum
        </T>
      </Row>
      <Radar now={now} />
      <View
        style={{
          backgroundColor: c.hero,
          borderRadius: 18,
          padding: 18,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <View style={{ flex: 1, gap: 5 }}>
          <T color="#c3dbca" size={13}>
            {label(today, { weekday: "long", day: "numeric", month: "long" })}
          </T>
          <T color="#fff" size={30} bold>
            Today
          </T>
          <T color="#e3eee3">
            {done} of {list.length} habits completed
          </T>
          <View
            style={{
              height: 4,
              borderRadius: 3,
              backgroundColor: "#456b56",
              marginTop: 6,
            }}
          >
            <View
              style={{
                height: 4,
                borderRadius: 3,
                width: `${rate}%`,
                backgroundColor: "#b8dfa8",
              }}
            />
          </View>
        </View>
        <View
          style={{
            width: 70,
            height: 70,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={70} height={70} style={{ position: "absolute" }}>
            <Circle
              cx={35}
              cy={35}
              r={29}
              stroke="#456b56"
              strokeWidth={5}
              fill="none"
            />
            <Circle
              cx={35}
              cy={35}
              r={29}
              stroke="#b8dfa8"
              strokeWidth={5}
              fill="none"
              strokeDasharray={[182.21, 182.21]}
              strokeDashoffset={182.21 * (1 - rate / 100)}
              rotation={-90}
              origin="35,35"
            />
          </Svg>
          <T bold color="#fff">
            {rate}%
          </T>
        </View>
      </View>
      <Row>
        <View style={{ flex: 1 }}>
          <T size={19} bold>
            Daily habits
          </T>
        </View>
        {active.length > 0 && (
          <Tool
            name="sliders"
            label="Manage habits"
            onPress={() => setManage(true)}
          />
        )}
      </Row>
      {list.length ? (
        list.map((h) => (
          <HabitRow
            key={h.id}
            habit={h}
            date={today}
            done={status(h, today) === "Completed"}
            edit={h.archived ? undefined : () => setEdit(h)}
          />
        ))
      ) : (
        <Empty
          icon="check-square"
          title={active.length ? "A free day" : "Your first habit"}
          body={
            active.length
              ? "No habits are scheduled for today."
              : "Choose something you want to repeat. Your daily checklist starts here."
          }
        />
      )}
      <Btn icon="plus" kind="primary" onPress={() => setEdit(null)}>
        Add habit
      </Btn>
      {manage && (
        <Sheet title="Manage habits" close={() => setManage(false)}>
          {active.map((h) => (
            <Btn
              key={h.id}
              onPress={() => {
                setManage(false);
                setEdit(h);
              }}
            >
              {h.name}
            </Btn>
          ))}
        </Sheet>
      )}
      {edit !== undefined && (
        <HabitEditor
          habit={edit ?? undefined}
          close={() => setEdit(undefined)}
        />
      )}
      <T size={13} muted style={{ textAlign: "center" }}>
        Built with love by Hakam
      </T>
    </Screen>
  );
}
