import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as api from './api';
import { type AppIdentityError, toAppIdentityError } from './errors';
import type { IdentityId } from './types';

export type UseAppIdentityResult = {
  /** Active identity, null until loaded. */
  current: IdentityId | null;
  /** All configured identities, 'default' first. */
  available: IdentityId[];
  /** null until loaded. */
  isSupported: boolean | null;
  isLoading: boolean;
  /** The last error from loading or switching, null if none. */
  error: AppIdentityError | null;
  /** Switches identity. Resolves true on success; on failure resolves false and sets `error`. */
  setIdentity: (id: IdentityId) => Promise<boolean>;
  /** Reloads everything from native. */
  refresh: () => Promise<void>;
};

type State = {
  current: IdentityId | null;
  available: IdentityId[];
  isSupported: boolean | null;
};

export function useAppIdentity(): UseAppIdentityResult {
  const [state, setState] = useState<State>({
    current: null,
    available: [],
    isSupported: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<AppIdentityError | null>(null);

  // Avoid state updates after unmount (set inside the effect, so Strict Mode's
  // mount → unmount → mount cycle leaves it true)
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const supported = await api.isSupported();
      const [available, current] = supported
        ? await Promise.all([
            api.getAvailableIdentities(),
            api.getCurrentIdentity(),
          ])
        : [
            [api.DEFAULT_IDENTITY as IdentityId],
            api.DEFAULT_IDENTITY as IdentityId,
          ];
      if (isMounted.current) {
        setState({ current, available, isSupported: supported });
        setError(null);
      }
    } catch (e) {
      if (isMounted.current) {
        setError(toAppIdentityError(e));
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refresh();
    // Android launchers may restart the app after a switch: resync on foreground
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const setIdentity = useCallback(async (id: IdentityId) => {
    setError(null);
    try {
      await api.setIdentity(id);
      if (isMounted.current) {
        setState((s) => ({ ...s, current: id }));
      }
      return true;
    } catch (e) {
      if (isMounted.current) {
        setError(toAppIdentityError(e));
      }
      return false;
    }
  }, []);

  return { ...state, isLoading, error, setIdentity, refresh };
}
