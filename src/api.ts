import { Platform } from 'react-native';
import NativeAppIdentity, { type Spec } from './NativeAppIdentity';
import { AppIdentityError, toAppIdentityError } from './errors';
import type { Capabilities, IdentityId } from './types';

export const DEFAULT_IDENTITY = 'default' as const;

const isNativePlatform = Platform.OS === 'android' || Platform.OS === 'ios';

function forPlatform<T>(values: { android: T; ios: T; default: T }): T {
  if (Platform.OS === 'android') {
    return values.android;
  }
  if (Platform.OS === 'ios') {
    return values.ios;
  }
  return values.default;
}

const LINKING_ERROR =
  "The package 'react-native-app-identity' doesn't seem to be linked. Make sure:\n\n" +
  (Platform.OS === 'ios' ? "- You have run 'pod install'\n" : '') +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

/**
 * Returns the native module, or null on platforms without one (web, etc.).
 * Throws E_NOT_LINKED when it should exist but doesn't.
 */
function getNative(): Spec | null {
  if (NativeAppIdentity) {
    return NativeAppIdentity;
  }
  if (isNativePlatform) {
    throw new AppIdentityError('E_NOT_LINKED', LINKING_ERROR);
  }
  return null;
}

async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw toAppIdentityError(error);
  }
}

let hasWarnedAboutSetup = false;

function warnIfNoAlternates(ids: string[]): void {
  if (!__DEV__ || hasWarnedAboutSetup || ids.length > 1) {
    return;
  }
  hasWarnedAboutSetup = true;
  const hint = forPlatform({
    android:
      'Add <activity-alias> entries with <meta-data android:name="react_native_app_identity.id" android:value="..." /> ' +
      'to AndroidManifest.xml (one with the value "default"), then rebuild.',
    ios:
      'Add .appiconset folders to your asset catalog and set "Include all app icon assets" ' +
      '(ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS) to Yes, then rebuild.',
    default: '',
  });
  console.warn(
    `[react-native-app-identity] No alternate identities found. ${hint}`
  );
}

/** What the current platform can do (sync, independent of app configuration). */
export function getCapabilities(): Capabilities {
  switch (Platform.OS) {
    case 'android':
      return {
        canChangeIcon: true,
        canChangeName: true,
        showsSystemAlert: false,
      };
    case 'ios':
      return {
        canChangeIcon: true,
        canChangeName: false,
        showsSystemAlert: true,
      };
    default:
      return {
        canChangeIcon: false,
        canChangeName: false,
        showsSystemAlert: false,
      };
  }
}

/** True when the device supports identity changes and the app has identities configured. */
export function isSupported(): Promise<boolean> {
  return call(async () => {
    const native = getNative();
    return native ? native.isSupported() : false;
  });
}

/** All configured identity IDs, 'default' first. */
export function getAvailableIdentities(): Promise<IdentityId[]> {
  return call(async () => {
    const native = getNative();
    if (!native) {
      return [DEFAULT_IDENTITY] as IdentityId[];
    }
    const ids = await native.getAvailableIdentities();
    warnIfNoAlternates(ids);
    return ids as IdentityId[];
  });
}

/** The active identity ID ('default' when none was set). */
export function getCurrentIdentity(): Promise<IdentityId> {
  return call(async () => {
    const native = getNative();
    if (!native) {
      return DEFAULT_IDENTITY as IdentityId;
    }
    return (await native.getCurrentIdentity()) as IdentityId;
  });
}

/**
 * Switches the app's identity.
 * Android: launcher icon + name. iOS: icon only, and the system shows a confirmation alert.
 */
export function setIdentity(id: IdentityId): Promise<void> {
  return call(async () => {
    if (typeof id !== 'string' || id.length === 0) {
      throw new AppIdentityError(
        'E_UNKNOWN_IDENTITY',
        `Invalid identity ID: ${JSON.stringify(id)}`
      );
    }
    const native = getNative();
    if (!native) {
      throw new AppIdentityError(
        'E_UNSUPPORTED',
        `Changing the app identity is not supported on ${Platform.OS}.`
      );
    }
    await native.setIdentity(id);
  });
}

/** Switches back to the 'default' identity. */
export function resetIdentity(): Promise<void> {
  return setIdentity(DEFAULT_IDENTITY as IdentityId);
}
