export {
  DEFAULT_IDENTITY,
  getAvailableIdentities,
  getCapabilities,
  getCurrentIdentity,
  isSupported,
  resetIdentity,
  setIdentity,
} from './api';
export { AppIdentityError, isAppIdentityError } from './errors';
export type { AppIdentityErrorCode } from './errors';
export type { AppIdentityRegister, Capabilities, IdentityId } from './types';
export { useAppIdentity } from './useAppIdentity';
export type { UseAppIdentityResult } from './useAppIdentity';
