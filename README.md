# react-native-app-identity

[![npm version](https://img.shields.io/npm/v/react-native-app-identity.svg)](https://www.npmjs.com/package/react-native-app-identity)
[![CI](https://github.com/MomenMustafa45/react-native-app-identity/actions/workflows/ci.yml/badge.svg)](https://github.com/MomenMustafa45/react-native-app-identity/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/react-native-app-identity.svg)](./LICENSE)

Change your app's **launcher icon** (Android & iOS) and **launcher name** (Android) at runtime.

- 🎨 **Switch identities at runtime** — seasonal icons, themes, premium badges, per-city branding
- 🔍 **Zero native code to write** — identities are discovered from your manifest and asset catalog
- 🧩 **Typed IDs** — register your identities once, get autocomplete and compile-time typo checks
- ⚛️ **`useAppIdentity` hook** — loading, error and current state handled for you
- 🛡️ **Stable error codes** — the same codes on both platforms
- ⚡ **New Architecture** — a Turbo Module, called through JSI

| | Android | iOS |
| --- | :---: | :---: |
| Change launcher icon | ✅ | ✅ |
| Change launcher name | ✅ | ❌ (iOS doesn't allow it) |
| System confirmation alert | No | Yes (can't be disabled) |

---

## Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [How it works](#how-it-works)
- [Android setup](#android-setup)
- [iOS setup](#ios-setup)
- [Usage](#usage)
- [Typed identity IDs](#typed-identity-ids)
- [API reference](#api-reference)
- [Platform differences](#platform-differences)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

---

## Requirements

- React Native with the **New Architecture** enabled (the default since React Native 0.76)
- A bare React Native app, or Expo with a **development build** (`expo prebuild`). Expo Go is not supported.

## Installation

```sh
npm install react-native-app-identity
# or
yarn add react-native-app-identity
# or
bun add react-native-app-identity
```

iOS:

```sh
cd ios && pod install
```

Then follow the **Android setup** and **iOS setup** below, and **rebuild** your app. Native changes don't apply with a JavaScript reload.

---

## How it works

An **identity** is one way your app can appear on the home screen: an icon, and on Android also a name.

- Every app has a **`default`** identity: its original icon and name.
- You declare **alternate identities** natively, once.
- At runtime, `setIdentity('Sunset')` switches to one of them.

You can't create icons or names on the fly. Every identity is defined at build time, and your code picks among them at runtime.

| | Android | iOS |
| --- | --- | --- |
| An identity is | an `<activity-alias>` in `AndroidManifest.xml` | an `.appiconset` in your asset catalog |
| Its ID is | the alias's `react_native_app_identity.id` meta-data value | the icon set's folder name (`Sunset.appiconset` → `Sunset`) |
| `default` is | the alias whose ID is `default` | your primary `AppIcon` |

---

## Android setup

### 1. Add the names to `strings.xml`

`android/app/src/main/res/values/strings.xml`:

```xml
<resources>
    <string name="app_name">My App</string>

    <!-- react-native-app-identity: launcher names per identity -->
    <string name="app_identity_sunset">My App Sunset</string>
    <string name="app_identity_ocean">My App Ocean</string>
</resources>
```

Using string resources keeps text out of the manifest, and lets you translate names (for example in `values-ar/strings.xml`).

### 2. Add the icons

Add one launcher icon per identity, for example `ic_launcher_sunset` and `ic_launcher_ocean`. The easiest way is Android Studio: right-click `res` → **New → Image Asset** → **Launcher Icons (Adaptive and Legacy)**, and set **Name** to `ic_launcher_sunset`.

> ⚠️ When copying icon folders into `res/` from elsewhere, **merge** them. Replacing a `mipmap-*` or `values` folder deletes your existing icons, `strings.xml` and `styles.xml`. A safe way: `rsync -a new-res/ android/app/src/main/res/`

### 3. Turn your launcher entry into aliases

In `android/app/src/main/AndroidManifest.xml`:

1. **Remove** the MAIN/LAUNCHER `<intent-filter>` from `MainActivity`. Keep `android:exported="true"` on it.
2. **Add** one `<activity-alias>` per identity, including `default`:

```xml
<activity
  android:name=".MainActivity"
  android:exported="true"
  ...>
  <!-- no LAUNCHER intent-filter here anymore -->
</activity>

<activity-alias
  android:name=".MainActivityDefault"
  android:enabled="true"
  android:exported="true"
  android:label="@string/app_name"
  android:icon="@mipmap/ic_launcher"
  android:roundIcon="@mipmap/ic_launcher_round"
  android:targetActivity=".MainActivity">
  <intent-filter>
    <action android:name="android.intent.action.MAIN" />
    <category android:name="android.intent.category.LAUNCHER" />
  </intent-filter>
  <meta-data android:name="react_native_app_identity.id" android:value="default" />
</activity-alias>

<activity-alias
  android:name=".MainActivitySunset"
  android:enabled="false"
  android:exported="true"
  android:label="@string/app_identity_sunset"
  android:icon="@mipmap/ic_launcher_sunset"
  android:roundIcon="@mipmap/ic_launcher_sunset_round"
  android:targetActivity=".MainActivity">
  <intent-filter>
    <action android:name="android.intent.action.MAIN" />
    <category android:name="android.intent.category.LAUNCHER" />
  </intent-filter>
  <meta-data android:name="react_native_app_identity.id" android:value="Sunset" />
</activity-alias>
```

**Rules:**

- Every identity alias has the `react_native_app_identity.id` meta-data. Its value is the ID you pass to `setIdentity()`.
- **Exactly one** alias has the ID `default` and `android:enabled="true"`. All others are `android:enabled="false"`.
- Launcher entries without the meta-data are ignored. The library never touches activities it doesn't own.
- The alias class name (`.MainActivitySunset`) can be anything, as long as it's unique.
- Each alias can change the name, the icon, or both. To change **only the name**, see below.

### Changing only the name (keep the same icon)

> [!IMPORTANT]
> If an identity should change **only the launcher name**, **don't add `android:icon` or `android:roundIcon` to its alias**. An alias without an icon uses your app's icon (the one set on `<application>`), so the icon stays exactly the same and you don't need any extra icon files.

```xml
<!-- Name-only identity: no android:icon / android:roundIcon -->
<activity-alias
  android:name=".MainActivityCairo"
  android:enabled="false"
  android:exported="true"
  android:label="@string/app_identity_cairo"
  android:targetActivity=".MainActivity">
  <intent-filter>
    <action android:name="android.intent.action.MAIN" />
    <category android:name="android.intent.category.LAUNCHER" />
  </intent-filter>
  <meta-data android:name="react_native_app_identity.id" android:value="Cairo" />
</activity-alias>
```

Leaving the icon out, instead of copying `@mipmap/ic_launcher` into every alias, also means that when you update your app icon later, every name-only identity picks up the new icon automatically.

Name-only identities are **Android-only**, since iOS can't change the name. On iOS, an ID without a matching `.appiconset` is rejected with `E_UNKNOWN_IDENTITY`. If your app runs on both platforms, check `getCapabilities().canChangeName` before offering name-only choices, or filter your UI by `getAvailableIdentities()`, which only returns IDs that exist on the current platform.

### 4. Update your run script

The React Native CLI looks for the activity with the LAUNCHER intent-filter to start the app after installing. Since that's now on the aliases, tell it which activity to start. In `package.json`:

```json
"android": "react-native run-android --main-activity MainActivity"
```

Without this, the app installs fine but the CLI prints `Activity class {…} does not exist` and doesn't open it.

---

## iOS setup

### 1. Add one icon set per identity

In Xcode, open your asset catalog (`Images.xcassets`) and add an **App Icon** set per identity: **+ → iOS → iOS App Icon**. The **set's name is the identity ID**: `Sunset.appiconset` → `setIdentity('Sunset')`.

A single 1024×1024 PNG with **no transparency** is enough on current Xcode versions.

> Make sure your primary `AppIcon` set **has an image**. If it's empty, Xcode may not write icon information into the app at all, and the App Store rejects apps without an icon.

### 2. ⚠️ Enable "Include all app icon assets" (required)

> [!IMPORTANT]
> **This is the most commonly missed step.** Without it, Xcode builds **only your primary icon** into the app, so the library finds no alternate icons: `getAvailableIdentities()` returns only `['default']` and `isSupported()` is `false`, even though your icon sets are visible in Xcode.
>
> **In Xcode:** select your project → **TARGETS → your app** → **General** tab → **App Icons and Launch Screen** → ✅ tick **Include all app icon assets**.
>
> Make sure you tick it on the **target** (under TARGETS), not on the project (under PROJECT).

Or from the command line (quit Xcode first):

```sh
perl -0pi -e 's/(\n(\s*)ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;)/$1\n$2ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = YES;/g' \
  ios/YourApp.xcodeproj/project.pbxproj
```

Check it's saved (you should see `= YES;` for Debug and Release):

```sh
grep -n "INCLUDE_ALL_APPICON" ios/YourApp.xcodeproj/project.pbxproj
```

### 3. Rebuild

**Product → Clean Build Folder**, then build again. The icon list is written into the app's `Info.plist` during the build.

---

## Usage

### With the hook

```tsx
import { Alert, Button, Text, View } from 'react-native';
import { getCapabilities, useAppIdentity } from 'react-native-app-identity';

const capabilities = getCapabilities();

export function IdentityPicker() {
  const { current, available, isSupported, isLoading, error, setIdentity } =
    useAppIdentity();

  if (isLoading) return <Text>Loading…</Text>;
  if (!isSupported) return <Text>Not available on this device.</Text>;

  const select = async (id: string) => {
    const ok = await setIdentity(id);
    // iOS confirms with its own alert; only show yours where the OS doesn't
    if (ok && !capabilities.showsSystemAlert) {
      Alert.alert('Done', 'Check your home screen.');
    }
  };

  return (
    <View>
      {available.map((id) => (
        <Button
          key={id}
          title={id === current ? `✓ ${id}` : id}
          onPress={() => select(id)}
        />
      ))}
      {error && <Text>{error.code}: {error.message}</Text>}
    </View>
  );
}
```

The hook's `setIdentity` **resolves `true` or `false` instead of throwing**, and stores the error in `error`. That way a button press can't cause an unhandled promise rejection.

### Without React

```ts
import {
  getCurrentIdentity,
  isAppIdentityError,
  resetIdentity,
  setIdentity,
} from 'react-native-app-identity';

try {
  await setIdentity('Sunset');
} catch (error) {
  if (isAppIdentityError(error) && error.code === 'E_UNKNOWN_IDENTITY') {
    // the ID isn't configured in this build
  }
}

const current = await getCurrentIdentity(); // 'Sunset'
await resetIdentity(); // back to 'default'
```

### Display names and previews

The library only knows **IDs**. Labels, descriptions and preview images belong to your app:

```ts
import type { IdentityId } from 'react-native-app-identity';

export const IDENTITY_META: Record<IdentityId, { label: string; image: number }> = {
  default: { label: 'Classic', image: require('./assets/default.png') },
  Sunset: { label: 'Sunset', image: require('./assets/sunset.png') },
  Ocean: { label: 'Ocean', image: require('./assets/ocean.png') },
};
```

Launcher icons can't be read from JavaScript, so keep small preview copies in your app's assets.

### Best practice: when to switch

> [!IMPORTANT]
> **Switch identities only from a user action, like a settings screen, and give a short heads-up first on Android. Never switch silently at app startup.**
>
> On some Android launchers, switching briefly closes the app or removes its home-screen shortcut. That's fine when the user just chose a new icon and knows what's happening, but confusing if it happens on its own while they're opening the app.

On iOS, the system already shows its own confirmation alert, so no extra heads-up is needed. On Android, ask before switching:

```tsx
import { Alert } from 'react-native';
import { getCapabilities, type IdentityId } from 'react-native-app-identity';

const capabilities = getCapabilities();

function confirmAndSwitch(
  id: IdentityId,
  setIdentity: (id: IdentityId) => Promise<boolean>
) {
  if (capabilities.showsSystemAlert) {
    // iOS: the system confirms the change itself
    setIdentity(id);
    return;
  }
  // Android: some launchers close the app or remove its home-screen shortcut
  Alert.alert(
    'Change app icon?',
    'The app may close for a moment, and you may need to add it to your home screen again.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Change', onPress: () => setIdentity(id) },
    ]
  );
}
```

The one exception to "never at startup" is a one-time **recovery** after an app update, for example resetting users whose identity was removed. See the [FAQ](#faq) on removing identities.

---

## Typed identity IDs

Register your IDs once to get autocomplete, and a compile error for typos like `setIdentity('Sunsett')`. Create a file anywhere in your app, for example `app-identity.d.ts`:

```ts
import 'react-native-app-identity';

declare module 'react-native-app-identity' {
  interface AppIdentityRegister {
    identities: 'Sunset' | 'Ocean';
  }
}
```

`IdentityId` becomes `'default' | 'Sunset' | 'Ocean'` everywhere: function parameters, hook results, and `Record<IdentityId, …>` maps (which then require an entry for every identity).

Without registration, IDs are plain `string`s.

---

## API reference

### Functions

| Function | Returns | Description |
| --- | --- | --- |
| `getCapabilities()` | `Capabilities` | What this platform can do. Synchronous. |
| `isSupported()` | `Promise<boolean>` | `true` when the device supports changes **and** the app has identities configured. |
| `getAvailableIdentities()` | `Promise<IdentityId[]>` | All configured IDs, `'default'` first. |
| `getCurrentIdentity()` | `Promise<IdentityId>` | The active ID (`'default'` if never changed). |
| `setIdentity(id)` | `Promise<void>` | Switches identity. Rejects with an `AppIdentityError`. |
| `resetIdentity()` | `Promise<void>` | Same as `setIdentity('default')`. |

On platforms other than Android and iOS (for example web), the read functions return `false` / `['default']` / `'default'`, and `setIdentity` rejects with `E_UNSUPPORTED`. Importing the library never crashes an app.

### `useAppIdentity()`

| Field | Type | Description |
| --- | --- | --- |
| `current` | `IdentityId \| null` | Active identity, `null` until loaded. |
| `available` | `IdentityId[]` | All configured identities. |
| `isSupported` | `boolean \| null` | `null` until loaded. |
| `isLoading` | `boolean` | `true` during the first load. |
| `error` | `AppIdentityError \| null` | The last error from loading or switching. |
| `setIdentity(id)` | `Promise<boolean>` | Resolves `true` on success, `false` on failure (and sets `error`). |
| `refresh()` | `Promise<void>` | Reloads everything from native. |

The hook also refreshes automatically when the app returns to the foreground.

### `Capabilities`

| Field | Android | iOS | Other |
| --- | :---: | :---: | :---: |
| `canChangeIcon` | `true` | `true` | `false` |
| `canChangeName` | `true` | `false` | `false` |
| `showsSystemAlert` | `false` | `true` | `false` |

### Errors

All functions reject with an `AppIdentityError` (`error.code`, `error.message`, and `error.nativeError` with the original error). Check with `isAppIdentityError(error)`.

| Code | Meaning | What to do |
| --- | --- | --- |
| `E_NOT_LINKED` | The native module is missing. | Run `pod install`, rebuild the app. Not supported in Expo Go. |
| `E_UNSUPPORTED` | The device or platform can't change identities, or none are configured. | Check the setup steps; use `isSupported()` before showing the feature. |
| `E_UNKNOWN_IDENTITY` | The ID isn't configured in this build. | Check the ID's spelling, and that you rebuilt after adding it. |
| `E_CHANGE_FAILED` | The OS refused or failed the change. | See `error.message` / `error.nativeError`. |

### Constants and types

- `DEFAULT_IDENTITY`: `'default'`
- `IdentityId`, `Capabilities`, `AppIdentityErrorCode`, `UseAppIdentityResult`
- `AppIdentityRegister`: see [Typed identity IDs](#typed-identity-ids)

---

## Platform differences

| | Android | iOS |
| --- | --- | --- |
| What changes | Icon and/or name | Icon only |
| Confirmation | None. Show your own if you want. | A system alert, every time. Can't be disabled. |
| Order of `getAvailableIdentities()` | `default`, then manifest order | `default`, then alphabetical |
| Where the change shows | Launcher, after a few seconds on some launchers | Home screen, immediately |
| Switching to the active identity | No-op | No-op (no system alert) |

---

## Troubleshooting

<details>
<summary><b>Only <code>['default']</code> is returned on iOS</b></summary>

The alternate icons aren't in the built app. Check that **Include all app icon assets** is on (`grep -n "INCLUDE_ALL_APPICON" ios/*.xcodeproj/project.pbxproj` shows `= YES;`), that your primary `AppIcon` has an image, then **Clean Build Folder** and rebuild.

To see exactly what Xcode wrote into the app:

```sh
APP=$(find ~/Library/Developer/Xcode/DerivedData -name "YourApp.app" -path "*Debug-iphone*" | head -1)
plutil -p "$APP/Info.plist" | grep -A12 CFBundleIcons
```

You should see your icons under `CFBundleAlternateIcons`.
</details>

<details>
<summary><b><code>isSupported()</code> is false on Android</b></summary>

No alias with `react_native_app_identity.id` = `default` was found. Check the meta-data name and value spelling, and that the alias has the MAIN/LAUNCHER intent-filter.
</details>

<details>
<summary><b>Android build fails with <code>Error parsing … AndroidManifest.xml</code></b></summary>

Often caused by `--` inside an XML comment, which XML doesn't allow (for example a comment mentioning `--main-activity`). Remove the double hyphen from the comment.
</details>

<details>
<summary><b>Android: <code>Activity class {…} does not exist</code> after <code>run-android</code></b></summary>

The app installed, but the CLI couldn't find a launcher activity to start. Add `--main-activity MainActivity` to your `run-android` script (see [Android setup](#4-update-your-run-script)).
</details>

<details>
<summary><b>Android: <code>resource string/… not found</code> or <code>style/AppTheme not found</code></b></summary>

A `res` folder was replaced instead of merged, deleting your existing resources. Restore them from git (`git checkout -- android/app/src/main/res`), then merge the new files with `rsync -a`.
</details>

<details>
<summary><b><code>E_NOT_LINKED</code></b></summary>

The app was built without the native module. Run `pod install` (iOS), rebuild the app, and make sure you're not using Expo Go.
</details>

---

## FAQ

<details>
<summary><b>Can I hide the iOS "You have changed the icon" alert?</b></summary>

Not with Apple's public API. Workarounds exist that call a private UIKit method, but Apple can reject apps that use private APIs. If this library used one, every app installing it would be at risk. The library does skip the call (and the alert) when the identity is already active.
</details>

<details>
<summary><b>Can I set any name or icon at runtime, like from a server?</b></summary>

No. Both platforms only allow switching between icons (and names) built into the app. To add an identity, add it natively and ship an update.
</details>

<details>
<summary><b>Can I change the app name on iOS?</b></summary>

No. iOS reads the name from the signed app bundle, and there's no API to change it at runtime. `getCapabilities().canChangeName` is `false` on iOS so your UI can adapt.
</details>

<details>
<summary><b>Android: the app closes right after switching</b></summary>

Some launchers (for example on Samsung, Xiaomi, Huawei/Honor devices) refresh their entries and close the app when a launcher component changes. That's launcher behavior, not a crash. Reopening the app shows the new identity. Home-screen shortcuts to the app may also be removed on some launchers. To avoid surprising users, switch only from a settings screen with a short heads-up; see [Best practice: when to switch](#best-practice-when-to-switch).
</details>

<details>
<summary><b>⚠️ Android: removing or renaming an identity in an app update</b></summary>

Android remembers which alias is enabled. If a user's **active** alias disappears in an update, the remaining aliases keep the states set at runtime — and if the `default` alias was disabled at runtime, the app can end up with **no launcher icon**. Before removing or renaming an identity, release a version that switches affected users back to `default` (for example `resetIdentity()` on startup when `getCurrentIdentity()` returns the retired ID).
</details>

<details>
<summary><b>Does it work with Expo?</b></summary>

With a development build (`expo prebuild`) and the native setup above, yes. Expo Go doesn't include this native module. A config plugin to automate the setup is planned.
</details>

---

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute and run the example app. Commits follow [Conventional Commits](https://www.conventionalcommits.org/).

## License

MIT

---

Made with [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
