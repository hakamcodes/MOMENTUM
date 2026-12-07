import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState, useColorScheme } from "react-native";
import { repository } from "../db/native";
import { local, nextMidnight } from "../domain/dates";
import { palette } from "../theme/palette";
export function useRepo() {
  const r = repository();
  useSyncExternalStore(r.subscribe, r.version);
  return r;
}
export function useColors() {
  const r = repository();
  const theme = useSyncExternalStore(r.subscribe, () =>
    r.setting("theme", "system"),
  );
  return palette(theme, useColorScheme());
}
export function useClock() {
  const [now, set] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      const date = new Date();
      set(+date);
      timer = setTimeout(
        tick,
        Math.min(nextMidnight(date), 60000 - (+date % 60000)) + 30,
      );
    }
    tick();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") tick();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return { now, today: local(new Date(now)) };
}
