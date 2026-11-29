import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { Spec } from '../NativeAppIdentity';
import type { IdentityId } from '../types';

type Api = typeof import('../index');
type OS = 'android' | 'ios' | 'web';
type NativeMock = { [K in keyof Spec]: jest.Mock<(...args: any[]) => any> };

function createNative(overrides: Partial<NativeMock> = {}): NativeMock {
  return {
    isSupported: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
    getAvailableIdentities: jest
      .fn<() => Promise<string[]>>()
      .mockResolvedValue(['default', 'Sunset', 'Ocean']),
    getCurrentIdentity: jest
      .fn<() => Promise<string>>()
      .mockResolvedValue('default'),
    setIdentity: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    ...overrides,
  } as NativeMock;
}

function setPlatform(os: OS) {
  require('react-native').Platform.OS = os;
}

/** Loads a fresh copy of the library for a given platform and native module. */
function loadApi(os: OS, native: NativeMock | null): Api {
  // Main registry: Platform is read lazily at call time (e.g. getCapabilities)
  setPlatform(os);
  let api!: Api;
  jest.isolateModules(() => {
    jest.doMock('../NativeAppIdentity', () => ({
      __esModule: true,
      default: native,
    }));
    // Isolated registry: Platform is read at module load (e.g. isNativePlatform)
    setPlatform(os);
    api = require('../index');
  });
  return api;
}

function nativeError(code: string, message = 'native failure') {
  return Object.assign(new Error(message), { code });
}

afterEach(() => {
  jest.restoreAllMocks();
  setPlatform('ios'); // Jest's default, so nothing leaks into other tests
});

describe('getCapabilities', () => {
  it('reports icon + name changes on Android, without a system alert', () => {
    expect(loadApi('android', createNative()).getCapabilities()).toEqual({
      canChangeIcon: true,
      canChangeName: true,
      showsSystemAlert: false,
    });
  });

  it('reports icon-only changes with a system alert on iOS', () => {
    expect(loadApi('ios', createNative()).getCapabilities()).toEqual({
      canChangeIcon: true,
      canChangeName: false,
      showsSystemAlert: true,
    });
  });

  it('reports no capabilities on other platforms', () => {
    expect(loadApi('web', null).getCapabilities()).toEqual({
      canChangeIcon: false,
      canChangeName: false,
      showsSystemAlert: false,
    });
  });
});

describe('when the native module is missing', () => {
  it.each(['android', 'ios'] as const)(
    'throws E_NOT_LINKED on %s',
    async (os: 'android' | 'ios') => {
      const api = loadApi(os, null);
      await expect(api.isSupported()).rejects.toMatchObject({
        code: 'E_NOT_LINKED',
      });
      await expect(api.setIdentity('default')).rejects.toBeInstanceOf(
        api.AppIdentityError
      );
    }
  );

  it('mentions pod install only on iOS', async () => {
    await expect(loadApi('ios', null).isSupported()).rejects.toThrow(
      /pod install/
    );
    await expect(loadApi('android', null).isSupported()).rejects.not.toThrow(
      /pod install/
    );
  });

  it('degrades gracefully on unsupported platforms', async () => {
    const api = loadApi('web', null);
    await expect(api.isSupported()).resolves.toBe(false);
    await expect(api.getAvailableIdentities()).resolves.toEqual(['default']);
    await expect(api.getCurrentIdentity()).resolves.toBe('default');
    await expect(api.setIdentity('Sunset')).rejects.toMatchObject({
      code: 'E_UNSUPPORTED',
    });
  });
});

describe('with the native module', () => {
  it('forwards reads to native', async () => {
    const native = createNative({
      getCurrentIdentity: jest
        .fn<() => Promise<string>>()
        .mockResolvedValue('Ocean'),
    });
    const api = loadApi('android', native);

    await expect(api.isSupported()).resolves.toBe(true);
    await expect(api.getAvailableIdentities()).resolves.toEqual([
      'default',
      'Sunset',
      'Ocean',
    ]);
    await expect(api.getCurrentIdentity()).resolves.toBe('Ocean');
  });

  it('passes the ID to native when switching', async () => {
    const native = createNative();
    await loadApi('ios', native).setIdentity('Sunset');
    expect(native.setIdentity).toHaveBeenCalledWith('Sunset');
  });

  it('resetIdentity switches to default', async () => {
    const native = createNative();
    await loadApi('android', native).resetIdentity();
    expect(native.setIdentity).toHaveBeenCalledWith('default');
  });

  it('rejects an empty ID without calling native', async () => {
    const native = createNative();
    await expect(
      // Invalid on purpose: the cast bypasses the typed IDs from the example app
      loadApi('android', native).setIdentity('' as IdentityId)
    ).rejects.toMatchObject({ code: 'E_UNKNOWN_IDENTITY' });
    expect(native.setIdentity).not.toHaveBeenCalled();
  });

  it.each(['E_UNSUPPORTED', 'E_UNKNOWN_IDENTITY', 'E_CHANGE_FAILED'])(
    'keeps the native error code %s',
    async (code: string) => {
      const native = createNative({
        setIdentity: jest
          .fn<() => Promise<void>>()
          .mockRejectedValue(nativeError(code, 'boom')),
      });
      const api = loadApi('android', native);
      const error = await api.setIdentity('Sunset').catch((e) => e);

      expect(api.isAppIdentityError(error)).toBe(true);
      expect(error).toMatchObject({ code, message: 'boom' });
    }
  );

  it('maps unknown native errors to E_CHANGE_FAILED and keeps the original', async () => {
    const original = nativeError('SOMETHING_ELSE');
    const native = createNative({
      setIdentity: jest.fn<() => Promise<void>>().mockRejectedValue(original),
    });
    const error = await loadApi('ios', native)
      .setIdentity('Sunset')
      .catch((e) => e);

    expect(error.code).toBe('E_CHANGE_FAILED');
    expect(error.nativeError).toBe(original);
  });
});

describe('dev setup warning', () => {
  it('warns once when only the default identity exists', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const api = loadApi(
      'ios',
      createNative({
        getAvailableIdentities: jest
          .fn<() => Promise<string[]>>()
          .mockResolvedValue(['default']),
      })
    );

    await api.getAvailableIdentities();
    await api.getAvailableIdentities();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/Include all app icon assets/);
  });

  it('shows the Android hint on Android', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await loadApi(
      'android',
      createNative({
        getAvailableIdentities: jest
          .fn<() => Promise<string[]>>()
          .mockResolvedValue([]),
      })
    ).getAvailableIdentities();

    expect(warn.mock.calls[0]![0]).toMatch(/activity-alias/);
  });

  it('does not warn when alternates exist', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await loadApi('ios', createNative()).getAvailableIdentities();
    expect(warn).not.toHaveBeenCalled();
  });
});
