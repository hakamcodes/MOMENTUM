import { useState } from "react";
import { useRepo } from "../hooks/state";
import type { Skill, Session, Milestone } from "../domain/types";
import { Btn, DateField, Field, Row, Sheet, T, confirm } from "./ui";
export function SkillEditor({
  skill,
  close,
  removed,
}: {
  skill?: Skill;
  close: () => void;
  removed?: () => void;
}) {
  const r = useRepo(),
    [name, setName] = useState(skill?.name ?? ""),
    [target, setTarget] = useState(skill ? String(skill.target / 60) : ""),
    [desc, setDesc] = useState(skill?.description ?? "");
  return (
    <Sheet title={skill ? "Edit skill" : "New skill"} close={close}>
      <Field title="Skill name" value={name} set={setName} />
      <Field
        numeric
        title="Target learning hours"
        value={target}
        set={setTarget}
      />
      <Field multi title="Description (optional)" value={desc} set={setDesc} />
      <Btn
        kind="primary"
        onPress={() => {
          r.skill(
            skill?.id ?? null,
            name,
            desc,
            Math.round(Number(target) * 60),
          );
          close();
        }}
      >
        Save skill
      </Btn>
      {skill && (
        <>
          <Btn
            onPress={() => {
              r.archiveSkill(skill.id);
              close();
              removed?.();
            }}
          >
            Archive skill
          </Btn>
          <Btn
            kind="danger"
            onPress={() =>
              confirm(
                "Permanently delete skill?",
                "All practice sessions and milestones for this skill will also be deleted.",
                "Delete",
                () => {
                  r.remove("skills", skill.id);
                  close();
                  removed?.();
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
export function SessionEditor({
  skill,
  session,
  today,
  close,
}: {
  skill: Skill;
  session?: Session;
  today: string;
  close: () => void;
}) {
  const r = useRepo(),
    [hrs, setHrs] = useState(String(Math.floor((session?.minutes ?? 30) / 60))),
    [mins, setMins] = useState(String((session?.minutes ?? 30) % 60)),
    [date, setDate] = useState(session?.date ?? today),
    [notes, setNotes] = useState(session?.notes ?? "");
  return (
    <Sheet
      title={session ? "Edit practice session" : "Log practice"}
      close={close}
    >
      <T bold size={18}>
        {skill.name}
      </T>
      <Row wrap>
        {[15, 30, 60, 120].map((n) => (
          <Btn
            key={n}
            kind={Number(hrs) * 60 + Number(mins) === n ? "primary" : "soft"}
            onPress={() => {
              setHrs(String(Math.floor(n / 60)));
              setMins(String(n % 60));
            }}
          >
            {n < 60 ? n + " min" : n / 60 + " hr"}
          </Btn>
        ))}
      </Row>
      <Field numeric title="Hours" value={hrs} set={setHrs} />
      <Field numeric title="Minutes" value={mins} set={setMins} />
      <DateField title="Session date" value={date} set={setDate} max={today} />
      <Field multi title="Notes (optional)" value={notes} set={setNotes} />
      <Btn
        kind="primary"
        onPress={() => {
          if (!/^\d*$/.test(hrs) || !/^\d*$/.test(mins))
            throw Error("Enter non-negative whole hours and minutes.");
          r.session(
            session?.id ?? null,
            skill.id,
            date,
            Number(hrs) * 60 + Number(mins),
            notes,
          );
          close();
        }}
      >
        Save session
      </Btn>
      {session && (
        <Btn
          kind="danger"
          onPress={() =>
            confirm(
              "Delete session?",
              "This removes its practice time from your totals.",
              "Delete",
              () => {
                r.remove("sessions", session.id);
                close();
              },
            )
          }
        >
          Delete session
        </Btn>
      )}
    </Sheet>
  );
}
export function MilestoneEditor({
  skill,
  item,
  close,
}: {
  skill: Skill;
  item?: Milestone;
  close: () => void;
}) {
  const r = useRepo(),
    [name, setName] = useState(item?.name ?? "");
  return (
    <Sheet title={item ? "Edit milestone" : "New milestone"} close={close}>
      <Field title="Milestone name" value={name} set={setName} />
      <Btn
        kind="primary"
        onPress={() => {
          r.milestone(item?.id ?? null, skill.id, name);
          close();
        }}
      >
        Save milestone
      </Btn>
      {item && (
        <>
          <Row>
            <Btn
              disabled={
                r.read("milestones").find((m) => m.skill_id === skill.id)
                  ?.id === item.id
              }
              onPress={() => r.move("milestones", item.id, -1)}
            >
              Move up
            </Btn>
            <Btn
              disabled={
                r
                  .read("milestones")
                  .filter((m) => m.skill_id === skill.id)
                  .slice(-1)[0]?.id === item.id
              }
              onPress={() => r.move("milestones", item.id, 1)}
            >
              Move down
            </Btn>
          </Row>
          <Btn
            kind="danger"
            onPress={() =>
              confirm("Delete milestone?", item.name, "Delete", () => {
                r.remove("milestones", item.id);
                close();
              })
            }
          >
            Delete milestone
          </Btn>
        </>
      )}
    </Sheet>
  );
}
