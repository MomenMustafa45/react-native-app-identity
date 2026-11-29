import { TurboModuleRegistry, type TurboModule } from 'react-native';

/**
 * Raw native contract. Not part of the public API:
 * app developers use the functions exported from `src/index.tsx`.
 *
 * Identity IDs:
 * - 'default' → the app's original identity
 *   (Android: the launcher alias enabled in the manifest, iOS: the primary AppIcon)
 * - any other ID → an Android <activity-alias> / an iOS alternate .appiconset
 */
export interface Spec extends TurboModule {
  isSupported(): Promise<boolean>;
  getAvailableIdentities(): Promise<string[]>;
  getCurrentIdentity(): Promise<string>;
  setIdentity(identityId: string): Promise<void>;
}

// `get` (not `getEnforcing`): returns null instead of throwing, so the public
// API in index.tsx can throw a clear "not linked / unsupported platform" error.
export default TurboModuleRegistry.get<Spec>('AppIdentity');
