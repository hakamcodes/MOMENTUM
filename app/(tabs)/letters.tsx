import { useCallback, useState } from "react";
import { AppState, Image } from "react-native";
import { useFocusEffect } from "expo-router";
import { compare, encodeBase64, hash, truncates } from "bcryptjs";
import { getRandomBytes } from "expo-crypto";
import * as Picker from "expo-image-picker";
import { useClock, useRepo } from "../../src/hooks/state";
import {
  Btn,
  Card,
  confirm,
  DateField,
  Field,
  Heading,
  Row,
  Screen,
  T,
} from "../../src/components/ui";
import { label, local, shift } from "../../src/domain/dates";
import { deleteLetter, sealLetter } from "../../src/services/letters";

function Photo({ data }: { data: string }) {
  return (
    <Image
      accessibilityLabel="Attached photo"
      resizeMode="contain"
      style={{ width: "100%", height: 200 }}
      source={{ uri: "data:image/jpeg;base64," + data }}
    />
  );
}
export default function Letters() {
  const repo = useRepo();
  const { today } = useClock();
  const verifier = repo.setting("letterPassword");
  const [unlocked, setUnlocked] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [manage, setManage] = useState(false);
  const [writing, setWriting] = useState(false);
  const [body, setBody] = useState("");
  const [date, setDate] = useState(shift(today, 30));
  const [hidden, setHidden] = useState(true);
  const [photos, setPhotos] = useState<string[]>([]);
  const [open, setOpen] = useState<number>();
  const [epoch] = useState(() => ({ value: 0 }));
  useFocusEffect(
    useCallback(() => {
      function lock() {
        epoch.value++;
        setUnlocked("");
        setCurrent("");
        setNext("");
        setManage(false);
        setOpen(undefined);
      }
      const sub = AppState.addEventListener("change", (state) => {
        if (state !== "active") lock();
      });
      return () => {
        sub.remove();
        lock();
      };
    }, [epoch]),
  );
  async function password(action: "unlock" | "set" | "remove") {
    const attempt = epoch.value;
    if (verifier && !(await compare(current, verifier)))
      throw Error("Incorrect current password.");
    let updated = verifier;
    if (action === "set") {
      if (!next.trim() || truncates(next))
        throw Error("Enter a password of up to 72 bytes.");
      const salt = "$2b$10$" + encodeBase64(Array.from(getRandomBytes(16)), 16);
      updated = await hash(next, salt);
    } else if (action === "remove") updated = "";
    if (epoch.value !== attempt || repo.setting("letterPassword") !== verifier)
      return;
    epoch.value++;
    if (updated !== verifier) repo.set("letterPassword", updated);
    setUnlocked(updated);
    setCurrent("");
    setNext("");
    setManage(false);
  }
  if (verifier && unlocked !== verifier)
    return (
      <Screen>
        <Heading>Future letters</Heading>
        <Card>
          <Field
            secure
            title="Current password"
            value={current}
            set={setCurrent}
          />
          <Btn kind="primary" onPress={() => password("unlock")}>
            Unlock letters
          </Btn>
        </Card>
      </Screen>
    );
  async function pick() {
    const result = await Picker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: true,
      quality: 0.6,
    });
    if (result.canceled) return;
    const data = result.assets[0]?.base64;
    if (!data) throw Error("Could not read this photo.");
    setPhotos((previous) =>
      previous.length < 3 ? [...previous, data] : previous,
    );
  }
  function save() {
    sealLetter(repo, body, date, hidden, photos);
    setBody("");
    setPhotos([]);
    setWriting(false);
  }
  const letters = [...repo.read("letters")].reverse();
  return (
    <Screen>
      <Heading>Letter for My Future Self</Heading>
      <Row wrap>
        <Btn icon="edit" kind="primary" onPress={() => setWriting(!writing)}>
          {writing ? "Close draft" : "Write a letter"}
        </Btn>
        <Btn icon="lock" onPress={() => setManage(!manage)}>
          {verifier ? "Manage lock" : "Set tab lock"}
        </Btn>
      </Row>
      {manage && (
        <Card>
          {!!verifier && (
            <Field
              secure
              title="Current password"
              value={current}
              set={setCurrent}
            />
          )}
          <Field secure title="New password" value={next} set={setNext} />
          <Btn onPress={() => password("set")}>Save password</Btn>
          {!!verifier && (
            <Btn kind="danger" onPress={() => password("remove")}>
              Remove lock
            </Btn>
          )}
        </Card>
      )}
      {writing && (
        <Card>
          <Field title="Your letter" multi value={body} set={setBody} />
          <DateField
            title="Future date"
            value={date}
            min={shift(today, 1)}
            set={setDate}
          />
          <Row>
            <Btn
              kind={hidden ? "primary" : "soft"}
              onPress={() => setHidden(true)}
            >
              Hidden
            </Btn>
            <Btn
              kind={!hidden ? "primary" : "soft"}
              onPress={() => setHidden(false)}
            >
              Visible
            </Btn>
          </Row>
          {photos.map((p, i) => (
            <Card key={i}>
              <Photo data={p} />
              <Btn onPress={() => setPhotos(photos.filter((_, j) => i !== j))}>
                Remove photo
              </Btn>
            </Card>
          ))}
          <Btn icon="image" disabled={photos.length >= 3} onPress={pick}>
            Attach photo
          </Btn>
          <Btn
            kind="primary"
            disabled={!body.trim() || date <= today}
            onPress={() =>
              confirm(
                "Save this letter?",
                (hidden
                  ? "Hidden until "
                  : "Visible immediately. Future date: ") +
                  label(date) +
                  ". Saving is final. You can delete it from that date.",
                "Save letter",
                save,
              )
            }
          >
            Save letter
          </Btn>
        </Card>
      )}
      {letters.length === 0 && !writing && (
        <T muted>Your saved letters will appear here.</T>
      )}
      {letters.map((letter) => {
        const due = letter.date <= today;
        const readable = due || !letter.hidden;
        return (
          <Card key={letter.id}>
            <T bold>{label(letter.date)}</T>
            <T muted>Written {label(local(new Date(letter.created)))}</T>
            {readable ? (
              <Btn
                onPress={() =>
                  setOpen(open === letter.id ? undefined : letter.id)
                }
              >
                {open === letter.id ? "Close letter" : "Read letter"}
              </Btn>
            ) : (
              <T>Hidden until {label(letter.date)}</T>
            )}
            {readable && open === letter.id && (
              <>
                <T>{letter.body}</T>
                {repo.db
                  .getAllSync<{ id: number; jpeg: string }>(
                    "SELECT id,jpeg FROM photos WHERE letter_id=? ORDER BY id",
                    letter.id,
                  )
                  .map((p) => (
                    <Photo key={p.id} data={p.jpeg} />
                  ))}
              </>
            )}
            {due && (
              <Btn
                kind="danger"
                onPress={() =>
                  confirm(
                    "Delete this letter?",
                    "Its text and photos will be deleted.",
                    "Delete",
                    () => deleteLetter(repo, letter.id),
                  )
                }
              >
                Delete letter
              </Btn>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
