import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Everything the app keeps on the phone, all of it in the device keystore. */
export type StoredKey = 'server' | 'session' | 'appLock' | 'phoneAlerts' | 'lastAlert' | 'pushOn';

const isWeb = Platform.OS === 'web';

export async function read<T>(key: StoredKey): Promise<T | null> {
  try {
    const raw = isWeb ? globalThis.sessionStorage?.getItem(key) : await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    // A restored backup or a changed screen lock can make old values unreadable; treat them as absent.
    return null;
  }
}

export async function write(key: StoredKey, value: unknown): Promise<void> {
  if (value === null || value === undefined) {
    if (isWeb) globalThis.sessionStorage?.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
    return;
  }
  const raw = JSON.stringify(value);
  if (isWeb) globalThis.sessionStorage?.setItem(key, raw);
  else await SecureStore.setItemAsync(key, raw);
}
