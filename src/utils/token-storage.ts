import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const AUTH_TOKEN_KEY = 'sk_purchase_auth_token_v1';
const AUTH_USER_KEY = '@purchase_app/auth_user_cache_v1';

// Synchronous in-memory mirrors prevent stale or redundant native SecureStore/AsyncStorage reads.
let memoryToken: string | null | undefined;
let memoryUserJson: string | null | undefined;

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export async function saveAuthToken(token: string): Promise<void> {
  memoryToken = token;
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token, SECURE_STORE_OPTIONS);
}

export async function getAuthToken(): Promise<string | null> {
  if (memoryToken !== undefined) {
    return memoryToken;
  }
  try {
    const stored =
      Platform.OS === 'web'
        ? await AsyncStorage.getItem(AUTH_TOKEN_KEY)
        : await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
    memoryToken = stored ?? null;
    return memoryToken;
  } catch {
    memoryToken = null;
    return null;
  }
}

export async function clearAuthToken(): Promise<void> {
  memoryToken = null;
  try {
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    } else {
      await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export async function saveCachedUser(rawJson: string): Promise<void> {
  memoryUserJson = rawJson;
  await AsyncStorage.setItem(AUTH_USER_KEY, rawJson).catch(() => {});
}

export async function getCachedUser(): Promise<string | null> {
  if (memoryUserJson !== undefined) {
    return memoryUserJson;
  }
  try {
    const stored = await AsyncStorage.getItem(AUTH_USER_KEY);
    memoryUserJson = stored ?? null;
    return memoryUserJson;
  } catch {
    memoryUserJson = null;
    return null;
  }
}

export async function clearCachedUser(): Promise<void> {
  memoryUserJson = null;
  await AsyncStorage.removeItem(AUTH_USER_KEY).catch(() => {});
}
