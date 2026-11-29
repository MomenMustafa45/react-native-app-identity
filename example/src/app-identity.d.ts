import 'react-native-app-identity';

// Registers this app's identity IDs: setIdentity('Sunset') autocompletes,
// and a typo like setIdentity('Sunsett') is a compile error.
declare module 'react-native-app-identity' {
  interface AppIdentityRegister {
    identities: 'Sunset' | 'Ocean';
  }
}
