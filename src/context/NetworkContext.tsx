import * as Network from 'expo-network';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';

import {
  measureInternetQuality,
  registerApiTelemetryListener,
} from '@/services/api';
import {
  loadOfflineQueue,
  processOfflineQueue,
  type ProcessOfflineQueueResult,
  subscribeOfflineQueue,
} from '@/services/offline-queue';

export type NetworkQualityStatus = 'online' | 'low' | 'offline';
export type NetworkBannerMode = 'hidden' | 'offline' | 'low' | 'back_online';

const BACK_ONLINE_DISMISS_MS = 2800;
const DEGRADED_RECHECK_INTERVAL_MS = 7000;
const API_SLOW_RECHECK_TRIGGER_MS = 7000;

type SyncCompleteListener = (result: ProcessOfflineQueueResult) => void;

interface NetworkContextValue {
  networkStatus: NetworkQualityStatus;
  bannerMode: NetworkBannerMode;
  isOffline: boolean;
  isLowConnection: boolean;
  isChecking: boolean;
  lastLatencyMs: number | null;
  pendingSyncCount: number;
  isSyncingQueue: boolean;
  lastSyncedCount: number;
  setQueueUserId: (userId: string | null) => void;
  checkConnectionNow: () => Promise<NetworkQualityStatus>;
  flushOfflineQueueNow: (targetUserId?: string) => Promise<ProcessOfflineQueueResult | null>;
  registerSyncCompleteListener: (listener: SyncCompleteListener) => () => void;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

/**
 * Only trust hard interface-off signals (`isConnected === false`, `NONE`, or `navigator.onLine === false`).
 * Do NOT blindly treat `isInternetReachable === false` as offline on Android, because Android
 * frequently emits transient `isInternetReachable: false` even while Wi-Fi/5G works normally;
 * instead verify with real HTTP probes.
 */
function isOsInterfaceDisconnected(state: Network.NetworkState): boolean {
  if (state.isConnected === false) return true;
  if (state.type === Network.NetworkStateType.NONE) return true;
  if (
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false
  ) {
    return true;
  }
  return false;
}

export function NetworkProvider({ children }: PropsWithChildren) {
  const [networkStatus, setNetworkStatus] = useState<NetworkQualityStatus>('online');
  const [bannerMode, setBannerMode] = useState<NetworkBannerMode>('hidden');
  const [isChecking, setIsChecking] = useState(false);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [queueUserId, setQueueUserIdState] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [lastSyncedCount, setLastSyncedCount] = useState(0);

  const networkStatusRef = useRef<NetworkQualityStatus>('online');
  const wasDegradedRef = useRef(false);
  const isSyncingRef = useRef(false);
  const queueUserIdRef = useRef<string | null>(null);
  const pendingCountRef = useRef(0);
  const backOnlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkInFlightRef = useRef<Promise<NetworkQualityStatus> | null>(null);
  const syncListenersRef = useRef(new Set<SyncCompleteListener>());

  const clearBackOnlineTimer = useCallback(() => {
    if (backOnlineTimerRef.current) {
      clearTimeout(backOnlineTimerRef.current);
      backOnlineTimerRef.current = null;
    }
  }, []);

  const scheduleBackOnlineHide = useCallback(() => {
    clearBackOnlineTimer();
    backOnlineTimerRef.current = setTimeout(() => {
      if (networkStatusRef.current === 'online' && !isSyncingRef.current) {
        setBannerMode('hidden');
        setLastSyncedCount(0);
      }
    }, BACK_ONLINE_DISMISS_MS);
  }, [clearBackOnlineTimer]);

  const applyNetworkStatus = useCallback(
    (next: NetworkQualityStatus, latencyMs?: number | null) => {
      const prev = networkStatusRef.current;
      networkStatusRef.current = next;
      setNetworkStatus(next);
      if (latencyMs !== undefined) {
        setLastLatencyMs(latencyMs);
      }

      if (next === 'offline') {
        wasDegradedRef.current = true;
        clearBackOnlineTimer();
        setBannerMode('offline');
      } else if (next === 'low') {
        wasDegradedRef.current = true;
        clearBackOnlineTimer();
        setBannerMode('low');
      } else {
        if (wasDegradedRef.current || prev !== 'online') {
          wasDegradedRef.current = false;
          setBannerMode('back_online');
          if (!isSyncingRef.current) {
            scheduleBackOnlineHide();
          }
        }
      }
    },
    [clearBackOnlineTimer, scheduleBackOnlineHide]
  );

  const checkConnectionNowRef = useRef<(() => Promise<NetworkQualityStatus>) | null>(null);

  const flushOfflineQueueNow = useCallback(
    async (targetUserId?: string): Promise<ProcessOfflineQueueResult | null> => {
      const uid = targetUserId ?? queueUserIdRef.current;
      if (!uid) return null;
      if (networkStatusRef.current === 'offline') return null;

      const existing = await loadOfflineQueue(uid);
      if (existing.length === 0) {
        setPendingSyncCount(0);
        pendingCountRef.current = 0;
        return null;
      }

      isSyncingRef.current = true;
      setIsSyncingQueue(true);
      clearBackOnlineTimer();

      try {
        const result = await processOfflineQueue(uid, {
          onProgress: (remaining) => {
            pendingCountRef.current = remaining;
            setPendingSyncCount(remaining);
          },
        });

        pendingCountRef.current = result.remaining;
        setPendingSyncCount(result.remaining);

        if (result.processed > 0) {
          setLastSyncedCount(result.processed);
          for (const listener of syncListenersRef.current) {
            try {
              listener(result);
            } catch {
              // ignore listener errors
            }
          }
        }

        if (result.stoppedByNetwork) {
          // Verify real internet reachability before claiming offline
          checkConnectionNowRef.current?.().catch(() => {});
        } else if (networkStatusRef.current === 'online' && wasDegradedRef.current === false) {
          setBannerMode((curr) => {
            if (curr === 'back_online') {
              scheduleBackOnlineHide();
            }
            return curr;
          });
        }

        return result;
      } finally {
        isSyncingRef.current = false;
        setIsSyncingQueue(false);
        if (networkStatusRef.current === 'online') {
          setBannerMode((curr) => {
            if (curr === 'back_online') {
              scheduleBackOnlineHide();
            }
            return curr;
          });
        }
      }
    },
    [clearBackOnlineTimer, scheduleBackOnlineHide]
  );

  const checkConnectionNow = useCallback(async (): Promise<NetworkQualityStatus> => {
    if (checkInFlightRef.current) {
      return checkInFlightRef.current;
    }

    const run = (async (): Promise<NetworkQualityStatus> => {
      setIsChecking(true);
      try {
        const osState = await Network.getNetworkStateAsync().catch(() => null);
        if (osState && isOsInterfaceDisconnected(osState)) {
          applyNetworkStatus('offline', null);
          return 'offline';
        }

        let quality = await measureInternetQuality(5000);

        // If OS says an interface is connected yet first probe failed, confirm once after 600ms
        // so transient packet drops or network handoffs never trigger a false offline bar.
        if (!quality.internetReachable && (!osState || !isOsInterfaceDisconnected(osState))) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          const freshOs = await Network.getNetworkStateAsync().catch(() => null);
          if (freshOs && isOsInterfaceDisconnected(freshOs)) {
            applyNetworkStatus('offline', null);
            return 'offline';
          }
          quality = await measureInternetQuality(5000);
        }

        if (!quality.internetReachable) {
          applyNetworkStatus('offline', null);
          return 'offline';
        }

        const nextStatus: NetworkQualityStatus = quality.isLow ? 'low' : 'online';
        applyNetworkStatus(nextStatus, quality.latencyMs);

        if (pendingCountRef.current > 0 && queueUserIdRef.current) {
          flushOfflineQueueNow(queueUserIdRef.current).catch(() => {});
        }

        return nextStatus;
      } finally {
        setIsChecking(false);
        checkInFlightRef.current = null;
      }
    })();

    checkInFlightRef.current = run;
    return run;
  }, [applyNetworkStatus, flushOfflineQueueNow]);

  checkConnectionNowRef.current = checkConnectionNow;

  const setQueueUserId = useCallback((nextUserId: string | null) => {
    queueUserIdRef.current = nextUserId;
    setQueueUserIdState(nextUserId);
    if (!nextUserId) {
      pendingCountRef.current = 0;
      setPendingSyncCount(0);
    }
  }, []);

  const registerSyncCompleteListener = useCallback((listener: SyncCompleteListener) => {
    syncListenersRef.current.add(listener);
    return () => {
      syncListenersRef.current.delete(listener);
    };
  }, []);

  // Subscribe to persistent offline queue updates for active user
  useEffect(() => {
    if (!queueUserId) {
      pendingCountRef.current = 0;
      setPendingSyncCount(0);
      return;
    }

    const unsubscribe = subscribeOfflineQueue(queueUserId, (ops) => {
      pendingCountRef.current = ops.length;
      setPendingSyncCount(ops.length);
    });

    return unsubscribe;
  }, [queueUserId]);

  // Initial check + OS network listener + Web online/offline + AppState foreground listener
  useEffect(() => {
    checkConnectionNow().catch(() => {});

    const networkSub = Network.addNetworkStateListener((state) => {
      if (isOsInterfaceDisconnected(state)) {
        applyNetworkStatus('offline', null);
      } else {
        checkConnectionNow().catch(() => {});
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkConnectionNow().catch(() => {});
      }
    });

    let removeWebListeners: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleWebOnline = () => {
        checkConnectionNow().catch(() => {});
      };
      const handleWebOffline = () => {
        applyNetworkStatus('offline', null);
      };
      window.addEventListener('online', handleWebOnline);
      window.addEventListener('offline', handleWebOffline);
      removeWebListeners = () => {
        window.removeEventListener('online', handleWebOnline);
        window.removeEventListener('offline', handleWebOffline);
      };
    }

    return () => {
      networkSub.remove();
      appStateSub.remove();
      removeWebListeners?.();
      clearBackOnlineTimer();
    };
  }, [applyNetworkStatus, checkConnectionNow, clearBackOnlineTimer]);

  // Listen to API telemetry — never blame internet directly from server cold-start latency;
  // instead trigger a verified real internet quality probe when errors or extreme delays occur.
  useEffect(() => {
    let recheckTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleVerifiedProbe = (delayMs: number) => {
      if (recheckTimer) return;
      recheckTimer = setTimeout(() => {
        recheckTimer = null;
        checkConnectionNow().catch(() => {});
      }, delayMs);
    };

    const unsubscribe = registerApiTelemetryListener((event) => {
      if (event.isNetworkError || (!event.ok && event.latencyMs >= API_SLOW_RECHECK_TRIGGER_MS)) {
        scheduleVerifiedProbe(450);
      } else if (event.ok) {
        if (event.latencyMs >= API_SLOW_RECHECK_TRIGGER_MS && networkStatusRef.current === 'online') {
          scheduleVerifiedProbe(300);
        } else if (event.latencyMs < 3000 && networkStatusRef.current !== 'online') {
          scheduleVerifiedProbe(250);
        }
      }
    });

    return () => {
      if (recheckTimer) clearTimeout(recheckTimer);
      unsubscribe();
    };
  }, [checkConnectionNow]);

  // Periodically probe when degraded (offline/low) or when pending items wait to sync
  useEffect(() => {
    if (networkStatus === 'online' && pendingSyncCount === 0) {
      return;
    }

    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        checkConnectionNow().catch(() => {});
      }
    }, DEGRADED_RECHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [networkStatus, pendingSyncCount, checkConnectionNow]);

  const value = useMemo<NetworkContextValue>(
    () => ({
      networkStatus,
      bannerMode,
      isOffline: networkStatus === 'offline',
      isLowConnection: networkStatus === 'low',
      isChecking,
      lastLatencyMs,
      pendingSyncCount,
      isSyncingQueue,
      lastSyncedCount,
      setQueueUserId,
      checkConnectionNow,
      flushOfflineQueueNow,
      registerSyncCompleteListener,
    }),
    [
      networkStatus,
      bannerMode,
      isChecking,
      lastLatencyMs,
      pendingSyncCount,
      isSyncingQueue,
      lastSyncedCount,
      setQueueUserId,
      checkConnectionNow,
      flushOfflineQueueNow,
      registerSyncCompleteListener,
    ]
  );

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) {
    throw new Error('useNetwork must be used inside NetworkProvider');
  }
  return ctx;
}
