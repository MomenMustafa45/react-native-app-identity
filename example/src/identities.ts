import type { ImageSourcePropType } from 'react-native';
import type { IdentityId } from 'react-native-app-identity';

export type IdentityMeta = {
  label: string;
  description: string;
  image?: ImageSourcePropType;
};

// Record<IdentityId, …> makes TypeScript require an entry for every registered ID:
// add an ID to app-identity.d.ts and forget it here → compile error.
export const IDENTITY_META: Record<IdentityId, IdentityMeta> = {
  default: {
    label: 'Default',
    description: 'The original app icon',
    image: require('./assets/identities/default.png'),
  },
  Sunset: {
    label: 'Sunset',
    description: 'Warm orange theme',
    image: require('./assets/identities/sunset.png'),
  },
  Ocean: {
    label: 'Ocean',
    description: 'Calm blue theme',
    image: require('./assets/identities/ocean.png'),
  },
};

/** Falls back gracefully for IDs configured natively but not described here. */
export function metaFor(id: string): IdentityMeta {
  return (
    IDENTITY_META[id as IdentityId] ?? {
      label: id,
      description: 'Configured natively',
    }
  );
}
