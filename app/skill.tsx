import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useClock, useRepo } from "../src/hooks/state";
import { practice, hours } from "../src/domain/analytics";
import { label } from "../src/domain/dates";
import type { Session, Milestone } from "../src/domain/types";
import {
  Bar,
  Btn,
  Card,
  Heading,
  Row,
  Screen,
  T,
  Tool,
} from "../src/components/ui";
import {
  MilestoneEditor,
  SessionEditor,
  SkillEditor,
} from "../src/components/SkillEditors";
export default function SkillDetails() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    r = useRepo(),
    { today } = useClock(),
    s = r.read("skills").find((s) => s.id === Number(id));
  const [edit, set] = useState(false),
    [session, log] = useState<Session | null | undefined>(),
    [milestone, mark] = useState<Milestone | null | undefined>(),
    [limit, more] = useState(30);
  if (!s)
    return (
      <Screen>
        <Btn onPress={() => router.back()}>Back to skills</Btn>
      </Screen>
    );
  const sessions = r
      .read("sessions")
      .filter((x) => x.skill_id === s.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    milestones = r.read("milestones").filter((x) => x.skill_id === s.id),
    v = practice(sessions, s.target, today),
    daily = new Map<string, number>();
  for (const x of sessions)
    daily.set(x.date, (daily.get(x.date) ?? 0) + x.minutes);
  return (
    <Screen>
      <Row>
        <Tool
          name="arrow-left"
          label="Back to skills"
          onPress={() => router.back()}
        />
        <T muted>Skills</T>
      </Row>
      <Heading
        action={
          <Tool name="edit-2" label="Edit skill" onPress={() => set(true)} />
        }
      >
        {s.name}
      </Heading>
      <T muted>Created {label(s.created)}</T>
      {!!s.description && <T>{s.description}</T>}
      <Card>
        <T bold size={24}>
          {hours(v.total)} / {hours(s.target)} h
        </T>
        <Bar value={v.rate} />
        <T>
          {v.rate}% of time target · {hours(v.remaining)} h remaining
        </T>
        <T muted size={13}>
          Progress measures practice time toward your target.
        </T>
      </Card>
      <Btn kind="primary" icon="plus" onPress={() => log(null)}>
        Log practice
      </Btn>
      <Card>
        <T bold>Practice pace</T>
        <T>This week · {hours(v.week)} h</T>
        <T>This month · {hours(v.month)} h</T>
        <T>Last 28 days · {v.avg.toFixed(1)} min/day, including days off</T>
        {v.estimate && <T>Estimated target date · {label(v.estimate)}</T>}
        {!v.remaining && <T>Time target reached</T>}
      </Card>
      <Heading
        action={
          <Tool name="plus" label="Add milestone" onPress={() => mark(null)} />
        }
      >
        Milestones
      </Heading>
      {!milestones.length && (
        <T muted>Add a learning milestone to track alongside practice time.</T>
      )}
      {milestones.map((m) => (
        <Card key={m.id}>
          <Row>
            <View style={{ flex: 1 }}>
              <Btn
                icon={m.done ? "check-square" : "square"}
                kind="plain"
                onPress={() => r.checkMilestone(m.id)}
              >
                {m.name}
              </Btn>
            </View>
            <Tool
              name="edit-2"
              label={"Edit " + m.name}
              onPress={() => mark(m)}
            />
          </Row>
        </Card>
      ))}
      <Heading>Practice history</Heading>
      {!sessions.length && <T muted>Your sessions will appear here.</T>}
      {sessions.slice(0, limit).map((x, i) => (
        <View key={x.id} style={{ gap: 6 }}>
          {sessions[i - 1]?.date !== x.date && (
            <T bold>
              {label(x.date)} · {hours(daily.get(x.date)!)} h
            </T>
          )}
          <Card>
            <Row>
              <View style={{ flex: 1 }}>
                <T>{x.minutes} minutes</T>
                {!!x.notes && <T muted>{x.notes}</T>}
              </View>
              <Tool name="edit-2" label="Edit session" onPress={() => log(x)} />
            </Row>
          </Card>
        </View>
      ))}
      {limit < sessions.length && (
        <Btn onPress={() => more(limit + 30)}>Show more sessions</Btn>
      )}
      {edit && (
        <SkillEditor
          skill={s}
          close={() => set(false)}
          removed={() => router.back()}
        />
      )}
      {session !== undefined && (
        <SessionEditor
          skill={s}
          session={session ?? undefined}
          today={today}
          close={() => log(undefined)}
        />
      )}
      {milestone !== undefined && (
        <MilestoneEditor
          skill={s}
          item={milestone ?? undefined}
          close={() => mark(undefined)}
        />
      )}
    </Screen>
  );
}
