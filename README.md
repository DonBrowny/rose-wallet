<p align="center">
  <img src="./src/assets/images/icon.png" alt="Rose Wallet Icon" width="120" height="120" />
</p>

# Rose Wallet

[![Platform](https://img.shields.io/badge/platform-Android-green)](https://developer.android.com)
[![Expo](https://img.shields.io/badge/Expo-Managed%20Workflow-000?logo=expo&logoColor=white)](https://expo.dev)
[![Package Manager](https://img.shields.io/badge/pnpm-9-ffca28?logo=pnpm&logoColor=white)](https://pnpm.io)
[![License](https://img.shields.io/badge/license-See%20LICENSE-informational)](./LICENSE.MD)

A private expense tracker for Android. Rose adds up what you spend from bank SMS, bank statements, payment screenshots you share and what you type in, against one monthly budget. Everything is read and stored on your phone. Built with Expo and SQLite.

> Note: Google Play link will be added here when available.

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Installation and Quick Start](#installation-and-quick-start)
- [Platform Notes](#platform-notes)
- [Project Structure](#project-structure)
- [Tech Stack](#tech-stack)
- [Development Scripts](#development-scripts)
- [Releases](#releases)
- [Troubleshooting / FAQ](#troubleshooting--faq)
- [Roadmap](#roadmap)
- [License](#license)
- [Acknowledgements](#acknowledgements)

## Features

- **Bank SMS**: tap Scan SMS, and Rose reads your bank messages on the phone. It adds the spends it is sure about, from what you filed before, and asks you about the rest. You can undo what it added.
- **Scan reminders**: when you turn them on in Settings, a notification after three days without a scan, or every day, around the time you choose. A tap on it starts the scan. A reminder never shows an amount or a shop, and Home says when a scan is due even with reminders off.
- **Message formats**: teach Rose how a bank writes its messages once, and it reads every message like it the same way.
- **Statements**: import an Excel or CSV statement. Transactions Rose already has are not counted twice, and an import can be undone.
- **Payment screenshots**: tap Share on a payment in Google Pay or BHIM and pick Rose Wallet. Rose reads the image on the phone, over the app you are in. It adds the expense when it is sure, finds the one it has already, or asks you to check it. Screenshots from other UPI apps are read too, and wait for your check. The screenshot is kept with its expense.
- **Typed expenses**: cash, a split bill, anything the bank misses.
- **Receipts**: keep a photo or a PDF of the shop's bill, the invoice or the warranty card with its expense, up to five for each. Rose keeps them and shows them again, and takes no amount and no name from them. Settings › Receipts lists every expense that has one, however old, and Share gives you a copy.
- **Monthly budget**: one number, with what is safe to spend each day and whether you are ahead of pace.
- **Categories**: your own, each with an icon and a colour. A merchant keeps the category you gave it.
- **Merchants**: say that a merchant always goes in one category or that Rose always asks, rename it, or combine two that are the same place.
- **History**: the last six months next to your budget, and a CSV export.
- **Three themes**: Light, Dark and Extra dark. Until you choose one, Rose follows the phone's light or dark mode.
- **Private**: no account, no server, and no internet permission in the released app. Message text, payment screenshots and receipts are stored encrypted, and Android's backup leaves the screenshots and the receipts out. Rose sends nothing off the phone unless you share it.

## Screenshots

Screenshots and demo GIFs will be added here.

## Installation and Quick Start

Ensure you have [pnpm](https://pnpm.io) and the Expo tooling installed.

The exact pnpm version is in `packageManager` in `package.json` and in the `base` profile in `eas.json`; change both together. pnpm 9 drops the `integrity` of `xlsx` from `pnpm-lock.yaml` when it resolves the packages again (`pnpm add`, for one): put it back before you commit.

```bash
pnpm install
pnpm start
```

Common Android flows:

```bash
# Start Metro and choose Android from the menu
pnpm start

# Or build and run a development build on Android directly
pnpm android
```

## Platform Notes

### Android

- This app targets Android. It asks for SMS access to read transaction messages and, only if you turn on Scan reminders, to show notifications. It works without either: typed expenses and statement imports still count.
- Tested with modern Android SDKs via Expo. Device-specific OEM restrictions may affect background behavior.
- The `android/` project is generated via `expo prebuild` (Continuous Native Generation) and is gitignored, not committed. Run `pnpm android` (or `npx expo prebuild --platform android`) to generate it locally; EAS Build regenerates it automatically for cloud builds.

## Project Structure

- `src/app`: Routes (Expo Router). One stack with Home at its root, and no tab bar.
- `src/screens`: One component per screen. It loads the data and passes it to a view.
- `src/ui`: The design system and the views: `atoms`, `molecules` and `organisms`. Its rules are in [`src/ui/README.md`](./src/ui/README.md).
- `src/theme`: The three themes and their tokens.
- `src/services`: Database repositories, SMS reading, statement import, CSV export, migrations.
- `src/db`, `src/drizzle`: Schema and migrations (SQLite via Drizzle ORM).
- `src/hooks`: Data hooks (TanStack Query) and the few shared stores (Zustand).
- `src/utils`: Pure functions.
- `src/gallery`, `.rnstorybook`: The component gallery, in development builds only.
- `tools`, `.maestro`: Device tests, test data and local tools.
- `design-handoff`: The designs the app is built from.
- `modules/rose-sms-reader`: Native Android SMS reading module used by the app.
- `modules/rose-share`: Native Android module and config plugin that put Rose in Android's share drawer and show its sheet over the app that shared.
- `modules/rose-camera`: Native Android module that takes a photo with the phone's camera app, with no camera permission, and checks the files you choose.
- `modules/rose-pdf`: Native Android module that draws the pages of a PDF.
- `modules/rose-sealed-files`: Native Android module that encrypts the files of receipts.
- `modules/rose-reminders`: Native Android module that plans the notifications of scan reminders, asks Android whether Rose may notify, and opens Android's time picker.
- `modules/rose-splash`: Native Android module and config plugin that give the splash screen the app's theme.
- `modules/rose-text-reader`: Native Android module that reads the text of an image on the phone, and the config plugin that leaves ML Kit's usage reporting out.

## Tech Stack

- **Runtime**: React Native (Expo)
- **Database**: SQLite (`expo-sqlite`) with Drizzle ORM
- **Navigation**: Expo Router
- **State**: TanStack Query and Zustand
- **UI**: React Native with our own components, styled with Unistyles
- **Tests**: Jest, and Maestro on a device

## Development Scripts

```bash
# Start the dev server (Metro)
pnpm start

# Run on Android (development build)
pnpm android

# Lint and format
pnpm lint
pnpm lint:fix
pnpm format
pnpm format:check

# Tests
pnpm test
pnpm test:coverage

# DB codegen (Drizzle)
pnpm db:generate
```

## Releases

This project uses EAS (Expo Application Services) with GitHub Actions for Android.

### End-to-end Release Steps

1. Prepare version and tag
   - Ensure your working tree is clean.
   - Bump version and create a tag:

   ```bash
   pnpm run app-release
   ```

   - This updates `package.json` version, commits, and pushes the tag.

2. Publish GitHub Release (triggers QA to Play Console's "Alpha" closed-testing track)
   - GitHub → Releases → “Draft new release” → select the new tag → Publish.
   - This triggers the workflow to build an AAB and auto-submit to the "Alpha" track.

3. Monitor QA build and submission
   - Actions → QA Android Release (EAS) → view logs.
   - You can also track the build on Expo: `eas build:list` or the EAS dashboard.

4. Test on device from the "Alpha" track
   - Ensure your tester account is added to the "Alpha" closed-testing track in Play Console.
   - Install/update the app from Google Play and verify functionality.

5. Promote to Production (version parity)
   - GitHub → Actions → “Production Android Release (EAS)” → Run workflow.
   - Keep `mode=promote` (default) to submit the latest QA artifact directly to Production.
   - Alternatively set `mode=build` to create a fresh Production build and auto-submit.

6. Complete rollout in Play Console
   - Review the Production release in Google Play Console and roll out to users per your policy.

### Prerequisites

- GitHub Secrets
  - `EXPO_TOKEN`: Expo/EAS token with build+submit scopes
  - `GOOGLE_SERVICE_ACCOUNT_KEY`: Google Play service account JSON (full contents)
- Google Play Console
  - App created with package `com.rosewallet.app`
  - "Alpha" closed-testing track enabled with testers configured
- EAS Project
  - Project linked (see `extra.eas.projectId` in `app.config.ts`)
  - `eas.json` profiles:
    - `development`: internal dev client (APK)
    - `preview`: internal preview (APK)
    - `beta`: QA build/submission, targets Play Console's "Alpha" track (AAB) — named `beta` as our internal QA profile, distinct from Play's own track naming
    - `production`: Play Production (AAB, autoIncrement)

### Versioning

- App versionName equals `package.json` version via `app.config.ts`:
  - Update and tag using:

  ```bash
  pnpm run app-release
  ```

  - This bumps `package.json` version, commits, and creates a Git tag.
  - We do not run `expo prebuild` in the version hook.

### QA (Play Console "Alpha" track) flow

1. Create a Git tag and publish a GitHub Release for it.
2. Workflow `QA Android Release (EAS)` runs automatically and:
   - Builds Android AAB with profile `beta`
   - Auto-submits to Google Play Console's "Alpha" closed-testing track
3. Install from the "Alpha" track on device and test.

### Production flow

Manual workflow: `Production Android Release (EAS)` with two modes:

- `promote` (default): submit the latest QA artifact to Production without rebuilding.
  - Guarantees QA and Prod use the exact same artifact and version.
- `build`: make a fresh Production build (AAB) and auto-submit.
  - Increments Android versionCode (per `eas.json`), versionName stays the same as `package.json`.

Optionally set `git_ref` input to build or promote from a specific tag/branch.

### Ensuring version parity

- QA and Prod share the same `versionName` (reads from `package.json`).
- Use `promote` to push the QA-tested artifact to Production for strict parity.

## Troubleshooting / FAQ

- If Android build fails to install, ensure an emulator or device is connected and authorized.
- If SMS parsing does not work, verify SMS read permissions are granted in system settings.
- Clear Metro cache when encountering bundling issues:

```bash
rm -rf node_modules .expo .cache
pnpm install
pnpm start -- --clear
```

## Roadmap

- Budget alerts for threshold notifications
- Release on Google Play (stable channel)
- Data backup and restore
- Evaluate iOS support feasibility (permissions and platform constraints)

## License

Licensed under the same terms as the upstream reference project. See [LICENSE](./LICENSE.MD) for details.

## Acknowledgements

- Built with Expo, React Native, and SQLite.
- Inspired by the structure and clarity of the `namida` README. See: https://github.com/namidaco/namida/blob/main/README.md
