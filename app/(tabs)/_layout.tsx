import { Tabs } from "expo-router";
import { Icon, type IconName } from "../../src/components/ui";
import { useColors } from "../../src/hooks/state";
const screens = [
  ["index", "Today", "sun"],
  ["history", "History", "calendar"],
  ["skills", "Skills", "layers"],
  ["time", "Time", "clock"],
  ["letters", "Letters", "mail"],
  ["settings", "Settings", "sliders"],
] as const;
export default function Layout() {
  const c = useColors();
  return (
    <Tabs
      initialRouteName="index"
      screenOptions={{
        headerShown: false,
        freezeOnBlur: true,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.panel, borderTopColor: c.line },
        tabBarLabelStyle: { fontWeight: "600", fontSize: 12 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      {screens.map(([name, title, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => (
              <Icon name={icon as IconName} color={color} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
