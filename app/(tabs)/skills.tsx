import { useState } from "react";
import { router } from "expo-router";
import { useClock, useRepo } from "../../src/hooks/state";
import { hours, practice } from "../../src/domain/analytics";
import {
  Bar,
  Btn,
  Card,
  Empty,
  Heading,
  Row,
  Screen,
  T,
} from "../../src/components/ui";
import { SessionEditor, SkillEditor } from "../../src/components/SkillEditors";
import type { Skill } from "../../src/domain/types";
export default function Skills() {
  const r = useRepo(),
    { today } = useClock(),
    [add, set] = useState(false),
    [logging, log] = useState<Skill>();
  const list = r.read("skills").filter((s) => !s.archived);
  return (
    <Screen>
      <Heading>Skills</Heading>
      {!list.length && (
        <Empty
          icon="layers"
          title="Start a skill"
          body="Set a learning-hours target and log the time you spend practicing."
        />
      )}
      {list.map((s) => {
        const v = practice(
          r.read("sessions").filter((x) => x.skill_id === s.id),
          s.target,
          today,
        );
        return (
          <Card key={s.id}>
            <T bold size={18}>
              {s.name}
            </T>
            <T>
              {hours(v.total)} / {hours(s.target)} hours
            </T>
            <Bar value={v.rate} />
            <T muted>
              {v.rate}% of time target · {hours(v.remaining)} h remaining
            </T>
            <Row wrap>
              <Btn icon="plus" kind="primary" onPress={() => log(s)}>
                Log practice
              </Btn>
              <Btn
                onPress={() =>
                  router.push({ pathname: "/skill", params: { id: s.id } })
                }
              >
                Details
              </Btn>
            </Row>
          </Card>
        );
      })}
      <Btn icon="plus" kind="primary" onPress={() => set(true)}>
        Add skill
      </Btn>
      {add && <SkillEditor close={() => set(false)} />}
      {logging && (
        <SessionEditor
          skill={logging}
          close={() => log(undefined)}
          today={today}
        />
      )}
    </Screen>
  );
}
