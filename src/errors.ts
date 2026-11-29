export type AppIdentityErrorCode =
  /** The native module is missing: run pod install / rebuild the app. */
  | 'E_NOT_LINKED'
  /** The platform/device can't change identities, or the app has none configured. */
  | 'E_UNSUPPORTED'
  /** The requested ID isn't configured in the app. */
  | 'E_UNKNOWN_IDENTITY'
  /** The OS refused or failed the change. */
  | 'E_CHANGE_FAILED';

const KNOWN_CODES: readonly string[] = [
  'E_NOT_LINKED',
  'E_UNSUPPORTED',
  'E_UNKNOWN_IDENTITY',
  'E_CHANGE_FAILED',
];

export class AppIdentityError extends Error {
  readonly code: AppIdentityErrorCode;
  /** The original error from the native side, if any. */
  readonly nativeError?: unknown;

  constructor(
    code: AppIdentityErrorCode,
    message: string,
    nativeError?: unknown
  ) {
    super(message);
    this.name = 'AppIdentityError';
    this.code = code;
    this.nativeError = nativeError;
    // Keep `instanceof AppIdentityError` working after Babel transpilation
    Object.setPrototypeOf(this, AppIdentityError.prototype);
  }
}

export function isAppIdentityError(error: unknown): error is AppIdentityError {
  return error instanceof AppIdentityError;
}

/** Converts a native promise rejection (or anything thrown) into an AppIdentityError. */
export function toAppIdentityError(error: unknown): AppIdentityError {
  if (error instanceof AppIdentityError) {
    return error;
  }
  const e = error as { code?: unknown; message?: unknown } | null | undefined;
  const code =
    typeof e?.code === 'string' && KNOWN_CODES.includes(e.code)
      ? (e.code as AppIdentityErrorCode)
      : 'E_CHANGE_FAILED';
  const message = typeof e?.message === 'string' ? e.message : String(error);
  return new AppIdentityError(code, message, error);
}
