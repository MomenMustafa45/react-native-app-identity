import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import NativeAppIdentity from '../NativeAppIdentity';
import type { IdentityId } from '../types';
import { useAppIdentity } from '../useAppIdentity';

jest.mock('../NativeAppIdentity', () => ({
  __esModule: true,
  default: {
    isSupported: jest.fn(),
    getAvailableIdentities: jest.fn(),
    getCurrentIdentity: jest.fn(),
    setIdentity: jest.fn(),
  },
}));

const native = jest.mocked(NativeAppIdentity!);

beforeEach(() => {
  jest.clearAllMocks();
  native.isSupported.mockResolvedValue(true);
  native.getAvailableIdentities.mockResolvedValue([
    'default',
    'Sunset',
    'Ocean',
  ]);
  native.getCurrentIdentity.mockResolvedValue('default');
  native.setIdentity.mockResolvedValue(undefined);
});

afterEach(() => {
  // Undo spies (e.g. on AppState) so they don't leak into the next test
  jest.restoreAllMocks();
});

it('loads identities on mount', async () => {
  const { result } = await renderHook(() => useAppIdentity());

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current).toMatchObject({
    isSupported: true,
    available: ['default', 'Sunset', 'Ocean'],
    current: 'default',
    error: null,
  });
});

it('switches identity and returns true', async () => {
  const { result } = await renderHook(() => useAppIdentity());
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  let ok: boolean | undefined;
  await act(async () => {
    ok = await result.current.setIdentity('Sunset');
  });

  expect(ok).toBe(true);
  expect(native.setIdentity).toHaveBeenCalledWith('Sunset');
  expect(result.current.current).toBe('Sunset');
});

it('returns false and exposes the error instead of throwing', async () => {
  native.setIdentity.mockRejectedValue(
    Object.assign(new Error('Unknown identity "Nope"'), {
      code: 'E_UNKNOWN_IDENTITY',
    })
  );
  const { result } = await renderHook(() => useAppIdentity());
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  let ok: boolean | undefined;
  await act(async () => {
    // Invalid on purpose: the cast bypasses the typed IDs from the example app
    ok = await result.current.setIdentity('Nope' as IdentityId);
  });

  expect(ok).toBe(false);
  expect(result.current.error?.code).toBe('E_UNKNOWN_IDENTITY');
  expect(result.current.current).toBe('default'); // unchanged
});

it('does not query identities when unsupported', async () => {
  native.isSupported.mockResolvedValue(false);
  const { result } = await renderHook(() => useAppIdentity());

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current).toMatchObject({
    isSupported: false,
    available: ['default'],
    current: 'default',
  });
  expect(native.getAvailableIdentities).not.toHaveBeenCalled();
});

it('refreshes when the app returns to the foreground', async () => {
  let onChange: ((status: string) => void) | undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    handler: (status: string) => void
  ) => {
    onChange = handler;
    return { remove: jest.fn() };
  }) as never);

  const { result } = await renderHook(() => useAppIdentity());
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  native.getCurrentIdentity.mockResolvedValue('Ocean');
  await act(async () => {
    onChange?.('active');
  });

  await waitFor(() => expect(result.current.current).toBe('Ocean'));
});

it('exposes an error when loading fails', async () => {
  native.isSupported.mockRejectedValue(
    Object.assign(new Error('native failure'), { code: 'E_CHANGE_FAILED' })
  );
  const { result } = await renderHook(() => useAppIdentity());

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.error?.code).toBe('E_CHANGE_FAILED');
  expect(result.current.isSupported).toBeNull(); // never loaded
});
