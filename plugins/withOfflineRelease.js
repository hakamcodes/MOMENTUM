// Metro needs network access in development. A release APK only uses local data.
const { withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");

module.exports = function withOfflineRelease(config) {
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      const dir = path.join(
        mod.modRequest.platformProjectRoot,
        "app/src/release",
      );
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "AndroidManifest.xml"),
        `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
      xmlns:tools="http://schemas.android.com/tools">
      <uses-permission android:name="android.permission.INTERNET" tools:node="remove"/>
      <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove"/>
    </manifest>\n`,
      );
      return mod;
    },
  ]);
};
