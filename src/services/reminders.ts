import * as N from "expo-notifications";
import { repository } from "../db/native";
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
const id = "momentum-daily";
let queue = Promise.resolve();
export function syncReminder(
  ask: boolean,
  requested?: { enabled: boolean; time: string },
) {
  const work = async () => {
    const repo = repository(),
      enabled = requested?.enabled ?? repo.setting("reminder") === "on",
      time = requested?.time ?? repo.setting("time", "20:00");
    if (enabled) {
      await N.setNotificationChannelAsync("habits", {
        name: "Daily habits",
        importance: N.AndroidImportance.DEFAULT,
      });
      let permission = await N.getPermissionsAsync();
      if (!permission.granted && ask)
        permission = await N.requestPermissionsAsync();
      if (!permission.granted) {
        await N.cancelScheduledNotificationAsync(id);
        repo.set("reminder", "off");
        if (ask)
          throw Error(
            "Notifications are disabled. You can allow them in Android app settings.",
          );
        return;
      }
      const [hour, minute] = time.split(":").map(Number);
      await N.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: "Momentum",
          body: "Your daily habit checklist is ready.",
        },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: "habits",
        },
      });
    } else await N.cancelScheduledNotificationAsync(id);
    if (requested) {
      repo.set("time", time);
      repo.set("reminder", enabled ? "on" : "off");
    }
  };
  const next = queue.then(work);
  queue = next.catch(() => {});
  return next;
}
