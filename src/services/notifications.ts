import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ConnectionRecord } from '@/types/checklist';

export const CONNECTION_REQUEST_CHANNEL_ID = 'connection-requests';
const NOTIFIED_REQUESTS_PREFIX = '@purchase_app/notified_conn_requests_v1_';

let handlerConfigured = false;

export function ensureNotificationHandlerConfigured() {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

ensureNotificationHandlerConfigured();

export async function initializeNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    ensureNotificationHandlerConfigured();

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CONNECTION_REQUEST_CHANNEL_ID, {
        name: 'Connection Requests',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#416B89',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch (err) {
    console.warn('Notification setup skipped:', err);
    return false;
  }
}

async function loadNotifiedKeys(userId: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(`${NOTIFIED_REQUESTS_PREFIX}${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

async function saveNotifiedKeys(userId: string, keys: Set<string>): Promise<void> {
  const list = Array.from(keys).slice(-120);
  await AsyncStorage.setItem(`${NOTIFIED_REQUESTS_PREFIX}${userId}`, JSON.stringify(list)).catch(
    () => {}
  );
}

const inMemoryNotifiedByUser = new Map<string, Set<string>>();

export async function notifyNewConnectionRequests(
  userId: string,
  incomingConnections: ConnectionRecord[]
): Promise<void> {
  if (Platform.OS === 'web' || !userId) return;

  const pendingRequests = incomingConnections.filter((c) => c.status === 'pending');
  if (pendingRequests.length === 0) return;

  let seenKeys = inMemoryNotifiedByUser.get(userId);
  if (!seenKeys) {
    seenKeys = await loadNotifiedKeys(userId);
    inMemoryNotifiedByUser.set(userId, seenKeys);
  }

  const freshRequests = pendingRequests.filter((conn) => {
    const key = `${conn.id}:${conn.updatedAt ?? conn.createdAt}`;
    return !seenKeys!.has(key);
  });

  if (freshRequests.length === 0) return;

  const permissionGranted = await initializeNotifications();

  for (const conn of freshRequests) {
    const key = `${conn.id}:${conn.updatedAt ?? conn.createdAt}`;
    seenKeys.add(key);

    if (!permissionGranted) continue;

    const senderName = conn.requester?.name?.trim() || 'A user';
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Connection Request',
          body: `Request from ${senderName}`,
          sound: 'default',
          data: {
            type: 'connection-request',
            connectionId: conn.id,
            requesterId: conn.requester?.id ?? '',
          },
        },
        trigger: null,
      });
    } catch (err) {
      console.warn('Failed to present local notification:', err);
    }
  }

  await saveNotifiedKeys(userId, seenKeys);
}
