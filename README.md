# Momentum

**Build consistency. Track growth.**

Momentum is an offline Android habit, practice-time and deadline tracker. It opens on Today with an empty personal database. Tap a habit to check it and tap again to undo. The bottom tabs are Today, History, Skills, Time, Letters and Settings.

## Daily use

- **Today** shows deadlines in urgency order and the local day's scheduled habits. Add a habit, select its weekdays and optionally choose an icon and color. The sliders beside Daily habits open every active habit, including habits scheduled for another day. The habit editor includes reordering, archiving and confirmed permanent deletion.
- **Deadline radar** accepts a duration in 24-hour days, a local calendar date or a local date and time. Calendar-only targets use the end of the selected day. Duration targets keep their original timestamp when renamed. Tap a deadline to edit, complete or delete it. Overdue items remain visible.
- **History** shows monthly or yearly totals, individual performance, all-time streaks and a selectable calendar. Tap a scheduled habit under the calendar to correct the selected day. Corrections immediately feed the same analytics used for PDF and CSV exports.
- **Skills** tracks time invested against a target in minutes. Log a preset duration or enter hours and minutes. Details shows daily sessions, notes, milestones, calendar-week and calendar-month totals. The estimate divides remaining minutes by practice minutes per calendar day over the last 28 days, including zero days. It appears after at least three distinct practice dates in that window. Reaching a target preserves every session and permits further logging.
- **Time** records activity start and stop times, even when the app is closed. The calendar shows totals by day and preserves the recorded activity names.
- **Letters** saves read-only letters with up to three photos. Choose a future date and whether the letter is visible immediately. Deletion unlocks on that date. Set the optional tab password on your device. Changing or removing it requires the current password. The tab lock applies inside Momentum. Exported JSON backups include readable letter text and photos.
- **Settings** controls the theme, local reminder, manual backups, restoration, CSV export and archived items. Android may delay reminder delivery under battery-saving policies.

## Technology and project layout

Expo SDK 54, React Native 0.81, React 19.1, strict TypeScript and Expo Router. SQLite is the sole application database. React Native SVG draws the Today progress ring. Expo Print, Sharing, Document Picker, File System and Notifications provide Android integrations. The lockfile pins the dependency tree. The release manifest removes network access. Google Drive operations run in the provider the user selects.

```text
app/
  _layout.tsx              Root stack, theme and reminder reconciliation
  (tabs)/                  Today, History, Skills, Time, Letters and Settings
  skill.tsx                Skill details
assets/                    Launcher and adaptive-icon artwork
plugins/                   Release-only Android manifest configuration
src/
  components/              Native controls, editors, radar and report preview
  db/                      SQLite migrations, repository and native connection
  domain/                  Types, calendar arithmetic, deadline and practice logic
  hooks/                   Local clock, foreground refresh and repository subscriptions
  services/                PDF/CSV generation, backup validation, files, reminders
  theme/                   Light and dark palettes
tests/                     SQLite, report rendering, UI and file-workflow tests
app.json                   App identity and native configuration
eas.json                   Internal APK and production AAB profiles
```

## Development

Use Node.js 24 LTS and npm. Node 24 supplies the SQLite engine used by the integration tests. Native local builds also require JDK 17 and the Android SDK. Enable USB debugging on a development device or start an Android emulator.

```sh
npm ci
npx expo run:android
```

This generates the Android project from the Expo configuration, installs a debug application and starts Metro. For subsequent development sessions run `npm start`. The generated native directory is ignored by Git. Put persistent native configuration in app.json or the config plugin.

## Database and analytics

The app opens a private `momentum.db`, enables WAL and foreign keys, and applies numbered migrations within transactions. Initialization never drops existing user data. A database from a newer schema is rejected. Export a backup before uninstalling or clearing Android app storage.

- `habits` and `skills` hold user-defined records, archive metadata and timestamps. Habit and milestone positions control display order.
- `periods` stores half-open schedule intervals, inclusive start and exclusive end, with a seven-bit weekday mask starting on Sunday. Editing closes the previous period. Archiving ends eligibility and restoration opens a new period. A completion already recorded today keeps that day's eligibility when the habit changes.
- `logs` has a unique habit/date constraint and a date index. Repeated taps update one row. Counts derive from eligible periods even on days without log rows.
- `sessions` records integer minutes, local session dates and optional notes. Multiple sessions per skill per day are supported. `milestones` holds the ordered per-skill checklist.
- `deadlines` stores fixed target timestamps and completion state. `settings` holds preferences, confirmed backup metadata and archived schedule preferences.
- Foreign keys cascade permanent deletion to dependent records. Multi-table writes and imports use transactions. All user values are SQL parameters.
- Habit dates, practice dates and effective schedule dates use local YYYY-MM-DD. Timestamps use milliseconds since the Unix epoch. Foreground and midnight timers refresh the daily screen.

The denominator is scheduled instances through today. Unfinished eligible days before today are missed. Unfinished eligible instances today are pending. Future days, inactive periods and unscheduled weekdays contribute no misses. A perfect day needs at least one eligible habit and all of them completed. In the all-habits view a streak counts consecutive perfect scheduled days. A habit streak counts consecutive scheduled completions. Days off are skipped, and an unfinished current day leaves the preceding streak open until the day ends.

## Habit reports

Open **History → Export PDF**. Pick the start and end dates, or use a preset, then generate the report. The report covers every selected calendar date. Its sections include report metadata, total and per-habit statistics, the date-by-date matrix, explicit missed dates, habit comparison bars, daily trends, monthly calendar heatmaps and a monthly breakdown for ranges spanning multiple months. Report streaks are calculated within the selected period.

The A4 landscape matrix repeats date, weekday and daily totals in each group of up to six habit columns. Each printed block repeats its heading and status legend. A date with zero eligible habits displays 0/0 and a dash for its rate. Long ranges are paginated without a date or habit cutoff. Reports include archived habits that had an active period in the range. User-entered names are HTML-escaped. The History screen's habit filter does not restrict a PDF, which includes all applicable habits.

Use the in-app report preview, **Print / preview** for the Android print dialog, **Save PDF** for a document-provider folder, or **Share**. Offline generation uses bundled HTML, SVG and system fonts. The PDF contains habit data only. Large reports take proportionally more memory and time on smaller devices. CSV export writes one row per day with habit statuses and daily totals.

## Backup, restore and device transfer

1. In Settings choose **Save backup to folder**. Select a writable folder such as a *Momentum* subfolder in Documents and grant access. Android can restrict selecting a storage root. The JSON includes application identity, format and schema versions, creation time and every application table.
2. Choose **Share backup / Google Drive** to hand a file to Drive when installed. Alternatively upload a locally saved JSON through the Drive app. Android does not confirm that a receiving share target completed its upload. Only a successful direct file write updates the confirmed backup date.
3. On the receiving device install Momentum and choose **Restore from file**. Select local storage or Drive from the system picker. If the provider is unavailable, download the backup from Drive to Downloads first.
4. Review the date and record counts. Confirm replacement. Momentum validates fields, versions, identifiers, parent relationships, unique habit/date pairs and schedule intervals. It writes and rereads a recovery copy before replacing all rows in one transaction. A failed insert rolls back the transaction. An edit while saving the recovery copy aborts replacement.
5. **Open pre-restore recovery copy** restores the local snapshot through the same review flow. The recovery copy is private to the installation and is refreshed on the next restore.

Backups are readable JSON. Store them somewhere you trust. Device migration does not require a shared account or OAuth configuration.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run test:ui
npx expo install --check
npx expo export --platform android
```

The domain tests use actual SQLite tables and transactions through Node's SQLite driver with the same migration and repository code used by Expo. They cover schedule history, undo, previous-day editing, leap days, streaks, pending days, practice targets, deadline boundaries, full multi-year matrices, backup validation, rollback and persistence after reopening a file. The Android renderer suite exercises themes, midnight rollover, user interactions and file-workflow failure paths using mocked native bridges.

For the optional rendered-PDF integration test install Chromium, Poppler tools (`pdfinfo` and `pdftotext`) and the Python `playwright` package. The test uses installed Chromium offline to produce a two-year PDF and extracts its text to verify each date in every column group. It reports a skip if those tools are unavailable. Run tests in a DST-observing zone with `TZ=America/New_York npm test` on Unix.

## Generate a signed, standalone APK

From the project directory, use your Expo account and keep the same Android signing key for future updates.

```sh
npm ci
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform android --profile preview
```

On the first build, link or create the EAS project and allow EAS to generate the Android keystore, or select your existing key. Reuse the same EAS project for later builds. The preview profile explicitly selects internal distribution and APK output. The production profile generates an AAB for Play distribution. Download the APK from the completed build page. The APK embeds the JavaScript bundle and native modules and runs independently of Metro and Expo Go.

Open the downloaded APK on Android and allow that installer to install apps when prompted. Alternatively, with Android platform tools and USB debugging enabled:

```sh
adb install -r Momentum.apk
```

Replace the filename with the downloaded APK's filename. For updates retain `com.momentum.personaltracker` and its original signing key, increment `expo.android.versionCode`, update the public version, build again and install over the existing app. Add a migration when the schema changes. Export a backup first. Android rejects in-place updates signed by another key. To migrate between differently signed installations, export and verify a backup before removing the old app, then restore it after installation.

## Verification limits

Physical-device launch time, accessibility under system font scaling, notification delivery, Drive provider behavior and the Android print dialog require device testing. The print integration test exercises Chromium's print engine. Native file and notification bridges also depend on the Android version and installed provider apps.


The automated verification run passed 16 SQLite, analytics and PDF tests and 11 Android renderer and file-workflow tests. A three-year fixture verified all 1,096 dates across 14 habits. A separate offline Chromium run printed a two-year A4 PDF and verified all 731 dates in both groups of columns. TypeScript, ESLint and Android Hermes bundle generation also passed. The 24 SDK-managed dependencies were checked against Expo 54's bundled compatibility ranges. The live Expo version metadata endpoint was unavailable from the build environment.

## APK build status in this workspace

The incremental Android release build reused the existing Gradle cache and stopped during native dependency resolution. Maven Central redirects the React Native and Hermes 0.81.5 release AAR downloads to repo.reactnative.dev. The running environment returned HTTP 403 and its published network configuration rejected adding that host. No APK was produced. The signed EAS preview build commands above can be run from an environment with Expo access.
