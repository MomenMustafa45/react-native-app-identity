/**
 * Register your identity IDs once to get autocompletion and type errors for typos:
 *
 * ```ts
 * // app-identity.d.ts (anywhere in your app)
 * import 'react-native-app-identity';
 *
 * declare module 'react-native-app-identity' {
 *   interface AppIdentityRegister {
 *     identities: 'Cairo' | 'Giza' | 'Alexandria';
 *   }
 * }
 * ```
 *
 * Without registration, identity IDs are plain strings.
 */
export interface AppIdentityRegister {}

/** An identity ID: 'default' or one of your registered IDs (string if none registered). */
export type IdentityId = AppIdentityRegister extends {
  identities: infer T extends string;
}
  ? 'default' | T
  : string;

/** What the current platform can do. These are fixed facts, independent of app configuration. */
export type Capabilities = {
  /** The launcher icon can change (Android, iOS). */
  canChangeIcon: boolean;
  /** The launcher name can change (Android only: iOS can't rename apps). */
  canChangeName: boolean;
  /** The OS shows its own confirmation alert after a change (iOS: cannot be disabled). */
  showsSystemAlert: boolean;
};
