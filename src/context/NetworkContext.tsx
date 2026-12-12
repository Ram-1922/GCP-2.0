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
  measureBackendHealth,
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

const LOW_LATENCY_THRESHOLD_MS = 2500;
const BACK_ONLINE_DISMISS_MS = 3200;
const DEGRADED_RECHECK_INTERVAL_MS = 6000;

type SyncCompleteListener = (result: ProcessOfflineQueueResult) => void;

interface NetworkContextValue {
  networkStatus: NetworkQualityStatus;
  bannerMode: NetworkBannerMode;
  isOffline: boolean;
  isLowConnection: boolean;
  isChecking: boolean;
  pendingSyncCount: number;
  isSyncingQueue: boolean;
  lastSyncedCount: number;
  setQueueUserId: (userId: string | null) => void;
  checkConnectionNow: () => Promise<NetworkQualityStatus>;
  flushOfflineQueueNow: (targetUserId?: string) => Promise<ProcessOfflineQueueResult | null>;
  registerSyncCompleteListener: (listener: SyncCompleteListener) => () => void;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

function isOsDefinitelyOffline(state: Network.NetworkState): boolean {
  if (state.isConnected === false) return true;
  if (state.isInternetReachable === false) return true;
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
    (next: NetworkQualityStatus) => {
      const prev = networkStatusRef.current;
      networkStatusRef.current = next;
      setNetworkStatus(next);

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
          applyNetworkStatus('offline');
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
    [applyNetworkStatus, clearBackOnlineTimer, scheduleBackOnlineHide]
  );

  const checkConnectionNow = useCallback(async (): Promise<NetworkQualityStatus> => {
    if (checkInFlightRef.current) {
      return checkInFlightRef.current;
    }

    const run = (async (): Promise<NetworkQualityStatus> => {
      setIsChecking(true);
      try {
        const osState = await Network.getNetworkStateAsync().catch(() => null);
        if (osState && isOsDefinitelyOffline(osState)) {
          applyNetworkStatus('offline');
          return 'offline';
        }

        const health = await measureBackendHealth(5000);
        if (!health.ok) {
          applyNetworkStatus('offline');
          return 'offline';
        }

        const nextStatus: NetworkQualityStatus =
          health.latencyMs >= LOW_LATENCY_THRESHOLD_MS ? 'low' : 'online';
        applyNetworkStatus(nextStatus);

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

  const setQueueUserId = useCallback(
    (nextUserId: string | null) => {
      queueUserIdRef.current = nextUserId;
      setQueueUserIdState(nextUserId);
      if (!nextUserId) {
        pendingCountRef.current = 0;
        setPendingSyncCount(0);
      }
    },
    []
  );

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
      if (isOsDefinitelyOffline(state)) {
        applyNetworkStatus('offline');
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
        applyNetworkStatus('offline');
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

  // Listen to real API request telemetry so timeouts/slow calls immediately surface low/offline status
  useEffect(() => {
    let recheckTimer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = registerApiTelemetryListener((event) => {
      if (event.isNetworkError) {
        if (!recheckTimer) {
          recheckTimer = setTimeout(() => {
            recheckTimer = null;
            checkConnectionNow().catch(() => {});
          }, 250);
        }
      } else if (event.ok) {
        if (event.latencyMs >= LOW_LATENCY_THRESHOLD_MS) {
          if (networkStatusRef.current === 'online') {
            applyNetworkStatus('low');
          }
        } else if (networkStatusRef.current !== 'online') {
          applyNetworkStatus('online');
          if (pendingCountRef.current > 0 && queueUserIdRef.current) {
            flushOfflineQueueNow(queueUserIdRef.current).catch(() => {});
          }
        }
      }
    });

    return () => {
      if (recheckTimer) clearTimeout(recheckTimer);
      unsubscribe();
    };
  }, [applyNetworkStatus, checkConnectionNow, flushOfflineQueueNow]);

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
