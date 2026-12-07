import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Appearance } from "react-native";
import { useColors, useRepo } from "../src/hooks/state";
import { syncReminder } from "../src/services/reminders";
import { problem } from "../src/components/ui";
export default function Layout() {
  const c = useColors();
  const theme = useRepo().setting("theme", "system");
  useEffect(() => {
    Appearance.setColorScheme(
      theme === "light" || theme === "dark" ? theme : null,
    );
  }, [theme]);
  useEffect(() => {
    syncReminder(false).catch(problem);
  }, []);
  return (
    <>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      />
    </>
  );
}
