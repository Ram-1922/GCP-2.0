import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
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

import { useNetwork } from '@/context/NetworkContext';
import {
  ApiError,
  deleteConnection,
  ensureBackendConnected,
  fetchConnections,
  fetchCurrentUser,
  isNetworkFailureError,
  respondToConnectionInvite,
  updateUserProfile,
} from '@/services/api';
import {
  initializeNotifications,
  notifyNewConnectionRequests,
} from '@/services/notifications';
import { enqueueOfflineOp } from '@/services/offline-queue';
import {
  ConnectedMemberRecord,
  ConnectionRecord,
  ConnectionStatus,
  UserProfile,
} from '@/types/checklist';
import {
  clearAuthToken,
  clearCachedUser,
  getAuthToken,
  getCachedUser,
  saveAuthToken,
  saveCachedUser,
} from '@/utils/token-storage';

const CONNECTIONS_CACHE_PREFIX = '@purchase_app/connections_cache_v2_';

export type ActiveMenuModal =
  | 'edit-profile'
  | 'email-verification'
  | 'settings'
  | 'connections'
  | 'notifications'
  | null;

export type BackendConnectionStatus = 'connecting' | 'connected' | 'offline';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isAuthLoaded: boolean;
  isAuthenticated: boolean;
  backendStatus: BackendConnectionStatus;
  retryBackendConnection: () => Promise<boolean>;
  incomingConnections: ConnectionRecord[];
  outgoingConnections: ConnectionRecord[];
  connectedMembers: ConnectedMemberRecord[];
  pendingIncomingCount: number;
  isMenuOpen: boolean;
  activeMenuModal: ActiveMenuModal;
  highlightedConnectionId: string | null;
  clearHighlightedConnectionId: () => void;
  openMenu: () => void;
  closeMenu: () => void;
  openMenuModal: (modal: ActiveMenuModal) => void;
  closeMenuModal: () => void;
  completeAuth: (token: string, user: UserProfile) => Promise<void>;
  setUserProfile: (user: UserProfile) => void;
  updateProfile: (updates: {
    name?: string;
    shopName?: string;
    email?: string;
    countryCode?: string;
    phoneNumber?: string;
    profilePhoto?: string | null;
  }) => Promise<UserProfile>;
  respondToConnection: (
    connectionId: string,
    status: ConnectionStatus
  ) => Promise<{ queuedOffline: boolean }>;
  removeConnection: (connectionId: string) => Promise<{ queuedOffline: boolean }>;
  refreshProfile: () => Promise<void>;
  refreshConnections: () => Promise<void>;
  signOut: () => Promise<void>;
}

interface CachedConnectionsPayload {
  incoming: ConnectionRecord[];
  outgoing: ConnectionRecord[];
  connectedMembers: ConnectedMemberRecord[];
}

async function saveCachedConnections(userId: string, data: CachedConnectionsPayload): Promise<void> {
  await AsyncStorage.setItem(`${CONNECTIONS_CACHE_PREFIX}${userId}`, JSON.stringify(data)).catch(
    () => {}
  );
}

async function loadCachedConnections(userId: string): Promise<CachedConnectionsPayload | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CONNECTIONS_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedConnectionsPayload> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      incoming: Array.isArray(parsed.incoming) ? parsed.incoming : [],
      outgoing: Array.isArray(parsed.outgoing) ? parsed.outgoing : [],
      connectedMembers: Array.isArray(parsed.connectedMembers)
        ? parsed.connectedMembers
        : [],
    };
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const {
    isOffline,
    networkStatus,
    setQueueUserId,
    registerSyncCompleteListener,
    checkConnectionNow,
  } = useNetwork();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthLoaded, setIsAuthLoaded] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendConnectionStatus>('connecting');

  const [incomingConnections, setIncomingConnections] = useState<ConnectionRecord[]>([]);
  const [outgoingConnections, setOutgoingConnections] = useState<ConnectionRecord[]>([]);
  const [connectedMembers, setConnectedMembers] = useState<ConnectedMemberRecord[]>([]);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeMenuModal, setActiveMenuModal] = useState<ActiveMenuModal>(null);
  const [highlightedConnectionId, setHighlightedConnectionId] = useState<string | null>(null);
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');

  const authEpochRef = useRef(0);
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;
  const connectionsInFlightRef = useRef<Promise<void> | null>(null);
  const pendingNotificationConnIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    setQueueUserId(user?.id ?? null);
  }, [user?.id, setQueueUserId]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      setIsAppActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  const refreshConnections = useCallback(async () => {
    if (connectionsInFlightRef.current) {
      return connectionsInFlightRef.current;
    }

    const epoch = authEpochRef.current;
    const currentUserId = userRef.current?.id;

    const task = (async () => {
      try {
        const res = await fetchConnections();
        if (epoch !== authEpochRef.current) return;
        const nextIncoming = Array.isArray(res.incoming) ? res.incoming : [];
        const nextOutgoing = Array.isArray(res.outgoing) ? res.outgoing : [];
        const nextMembers = Array.isArray(res.connectedMembers) ? res.connectedMembers : [];

        setIncomingConnections(nextIncoming);
        setOutgoingConnections(nextOutgoing);
        setConnectedMembers(nextMembers);

        if (currentUserId) {
          saveCachedConnections(currentUserId, {
            incoming: nextIncoming,
            outgoing: nextOutgoing,
            connectedMembers: nextMembers,
          }).catch(() => {});
          notifyNewConnectionRequests(currentUserId, nextIncoming).catch(() => {});
        }
      } catch (error) {
        console.warn('Failed to load connections:', error);
      } finally {
        connectionsInFlightRef.current = null;
      }
    })();

    connectionsInFlightRef.current = task;
    return task;
  }, []);

  const refreshProfile = useCallback(async () => {
    const epoch = authEpochRef.current;
    try {
      const res = await fetchCurrentUser();
      if (epoch !== authEpochRef.current) return;
      setUser(res.user);
      await saveCachedUser(JSON.stringify(res.user));
    } catch (error) {
      console.warn('Failed to refresh user profile:', error);
    }
  }, []);

  useEffect(() => {
    if (networkStatus === 'online' && user?.id && token) {
      setBackendStatus('connected');
    } else if (networkStatus === 'offline') {
      setBackendStatus('offline');
    }
  }, [networkStatus, user?.id, token]);

  useEffect(() => {
    return registerSyncCompleteListener((result) => {
      if (!userRef.current) return;
      if (result.syncedProfile) {
        refreshProfile();
      }
      if (result.syncedConnections) {
        refreshConnections();
      }
    });
  }, [registerSyncCompleteListener, refreshProfile, refreshConnections]);

  const retryBackendConnection = useCallback(async () => {
    setBackendStatus('connecting');
    const [connected] = await Promise.all([
      ensureBackendConnected(12000),
      checkConnectionNow(),
    ]);
    setBackendStatus(connected ? 'connected' : 'offline');
    return connected;
  }, [checkConnectionNow]);

  useEffect(() => {
    let mounted = true;
    const epoch = authEpochRef.current;

    async function bootstrap() {
      try {
        setBackendStatus('connecting');
        const [storedToken, cachedRaw] = await Promise.all([getAuthToken(), getCachedUser()]);

        let hasOptimisticUser = false;
        let optimisticUserId: string | null = null;
        if (cachedRaw && mounted && epoch === authEpochRef.current) {
          try {
            const parsedUser = JSON.parse(cachedRaw) as UserProfile;
            if (parsedUser?.id && storedToken) {
              hasOptimisticUser = true;
              optimisticUserId = parsedUser.id;
              setUser(parsedUser);
              setToken(storedToken);
            }
          } catch {
            // ignore corrupt cache
          }
        }

        if (optimisticUserId && mounted && epoch === authEpochRef.current) {
          const cachedConns = await loadCachedConnections(optimisticUserId);
          if (cachedConns && mounted && epoch === authEpochRef.current) {
            setIncomingConnections(cachedConns.incoming);
            setOutgoingConnections(cachedConns.outgoing);
            setConnectedMembers(cachedConns.connectedMembers);
          }
        }

        const connected = await ensureBackendConnected(8000);
        if (!mounted || epoch !== authEpochRef.current) return;
        setBackendStatus(connected ? 'connected' : 'offline');

        if (!storedToken) {
          return;
        }

        if (!connected && hasOptimisticUser) {
          return;
        }

        const verifySession = async () => {
          const [meRes, connRes] = await Promise.all([
            fetchCurrentUser(),
            fetchConnections().catch(() => null),
          ]);
          if (!mounted || epoch !== authEpochRef.current) return;
          setUser(meRes.user);
          setToken(storedToken);
          setBackendStatus('connected');
          saveCachedUser(JSON.stringify(meRes.user)).catch(() => {});

          if (connRes) {
            const nextIncoming = Array.isArray(connRes.incoming) ? connRes.incoming : [];
            const nextOutgoing = Array.isArray(connRes.outgoing) ? connRes.outgoing : [];
            const nextMembers = Array.isArray(connRes.connectedMembers)
              ? connRes.connectedMembers
              : [];

            setIncomingConnections(nextIncoming);
            setOutgoingConnections(nextOutgoing);
            setConnectedMembers(nextMembers);
            saveCachedConnections(meRes.user.id, {
              incoming: nextIncoming,
              outgoing: nextOutgoing,
              connectedMembers: nextMembers,
            }).catch(() => {});
            notifyNewConnectionRequests(meRes.user.id, nextIncoming).catch(() => {});
          }
        };

        try {
          await verifySession();
        } catch (err) {
          if (epoch !== authEpochRef.current) return;
          const isUnauthorized = err instanceof ApiError && err.status === 401;

          if (!isUnauthorized && !hasOptimisticUser) {
            await new Promise((resolve) => setTimeout(resolve, 1400));
            if (!mounted || epoch !== authEpochRef.current) return;
            try {
              await verifySession();
              return;
            } catch (retryErr) {
              if (epoch !== authEpochRef.current) return;
              if (retryErr instanceof ApiError && retryErr.status === 401) {
                await clearAuthToken();
                await clearCachedUser();
                if (mounted && epoch === authEpochRef.current) {
                  setToken(null);
                  setUser(null);
                }
              }
              return;
            }
          }

          if (isUnauthorized) {
            await clearAuthToken();
            await clearCachedUser();
            if (mounted && epoch === authEpochRef.current) {
              setToken(null);
              setUser(null);
            }
          }
        }
      } finally {
        if (mounted) {
          setIsAuthLoaded(true);
        }
      }
    }

    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const completeAuth = useCallback(
    async (nextToken: string, nextUser: UserProfile) => {
      authEpochRef.current += 1;
      setIncomingConnections([]);
      setOutgoingConnections([]);
      setConnectedMembers([]);
      setIsMenuOpen(false);
      setActiveMenuModal(null);

      await saveAuthToken(nextToken);
      await saveCachedUser(JSON.stringify(nextUser));
      setToken(nextToken);
      setUser(nextUser);
      await refreshConnections();
    },
    [refreshConnections]
  );

  const setUserProfile = useCallback((nextUser: UserProfile) => {
    setUser(nextUser);
    saveCachedUser(JSON.stringify(nextUser)).catch(() => {});
  }, []);

  const updateProfile = useCallback(
    async (updates: {
      name?: string;
      shopName?: string;
      email?: string;
      countryCode?: string;
      phoneNumber?: string;
      profilePhoto?: string | null;
    }) => {
      const prevUser = userRef.current;
      if (!prevUser) {
        const res = await updateUserProfile(updates);
        setUserProfile(res.user);
        return res.user;
      }

      const nextCountry = updates.countryCode ?? prevUser.countryCode;
      const nextPhone = updates.phoneNumber ?? prevUser.phoneNumber;
      const optimisticUser: UserProfile = {
        ...prevUser,
        name: updates.name ?? prevUser.name,
        shopName: updates.shopName ?? prevUser.shopName,
        email: updates.email ?? prevUser.email,
        countryCode: nextCountry,
        phoneNumber: nextPhone,
        fullPhone: `${nextCountry}${nextPhone}`,
        profilePhoto:
          updates.profilePhoto !== undefined ? updates.profilePhoto : prevUser.profilePhoto,
      };

      setUserProfile(optimisticUser);

      if (isOffline) {
        await enqueueOfflineOp(prevUser.id, {
          type: 'profile:update',
          payload: updates,
        });
        return optimisticUser;
      }

      try {
        const res = await updateUserProfile(updates);
        setUserProfile(res.user);
        return res.user;
      } catch (err) {
        if (isNetworkFailureError(err)) {
          await enqueueOfflineOp(prevUser.id, {
            type: 'profile:update',
            payload: updates,
          });
          return optimisticUser;
        }
        setUserProfile(prevUser);
        throw err;
      }
    },
    [isOffline, setUserProfile]
  );

  const respondToConnection = useCallback(
    async (
      connectionId: string,
      status: ConnectionStatus
    ): Promise<{ queuedOffline: boolean }> => {
      const currentUser = userRef.current;
      const targetConn = incomingConnections.find((c) => c.id === connectionId);

      const nextIncoming = incomingConnections.map((c) =>
        c.id === connectionId ? { ...c, status, updatedAt: Date.now() } : c
      );
      setIncomingConnections(nextIncoming);

      let nextMembers = connectedMembers;
      if (status === 'approved' && targetConn?.requester) {
        const alreadyIn = connectedMembers.some((m) => m.user.id === targetConn.requester.id);
        if (!alreadyIn) {
          nextMembers = [
            {
              id: connectionId,
              connectionId,
              user: targetConn.requester,
              connectedAt: Date.now(),
            },
            ...connectedMembers,
          ];
          setConnectedMembers(nextMembers);
        }
      } else if (status === 'rejected') {
        nextMembers = connectedMembers.filter((m) => m.connectionId !== connectionId);
        setConnectedMembers(nextMembers);
      }

      if (currentUser) {
        saveCachedConnections(currentUser.id, {
          incoming: nextIncoming,
          outgoing: outgoingConnections,
          connectedMembers: nextMembers,
        }).catch(() => {});
      }

      if (isOffline && currentUser) {
        await enqueueOfflineOp(currentUser.id, {
          type: 'connection:respond',
          connectionId,
          status,
        });
        return { queuedOffline: true };
      }

      try {
        await respondToConnectionInvite(connectionId, status);
        await refreshConnections();
        return { queuedOffline: false };
      } catch (err) {
        if (isNetworkFailureError(err) && currentUser) {
          await enqueueOfflineOp(currentUser.id, {
            type: 'connection:respond',
            connectionId,
            status,
          });
          return { queuedOffline: true };
        }
        await refreshConnections();
        throw err;
      }
    },
    [isOffline, incomingConnections, outgoingConnections, connectedMembers, refreshConnections]
  );

  const removeConnection = useCallback(
    async (connectionId: string): Promise<{ queuedOffline: boolean }> => {
      const currentUser = userRef.current;

      const nextIncoming = incomingConnections.filter((c) => c.id !== connectionId);
      const nextOutgoing = outgoingConnections.filter((c) => c.id !== connectionId);
      const nextMembers = connectedMembers.filter(
        (m) => m.connectionId !== connectionId && m.id !== connectionId
      );

      setIncomingConnections(nextIncoming);
      setOutgoingConnections(nextOutgoing);
      setConnectedMembers(nextMembers);

      if (currentUser) {
        saveCachedConnections(currentUser.id, {
          incoming: nextIncoming,
          outgoing: nextOutgoing,
          connectedMembers: nextMembers,
        }).catch(() => {});
      }

      if (isOffline && currentUser) {
        await enqueueOfflineOp(currentUser.id, {
          type: 'connection:delete',
          connectionId,
        });
        return { queuedOffline: true };
      }

      try {
        await deleteConnection(connectionId);
        await refreshConnections();
        return { queuedOffline: false };
      } catch (err) {
        if (isNetworkFailureError(err) && currentUser) {
          await enqueueOfflineOp(currentUser.id, {
            type: 'connection:delete',
            connectionId,
          });
          return { queuedOffline: true };
        }
        await refreshConnections();
        throw err;
      }
    },
    [isOffline, incomingConnections, outgoingConnections, connectedMembers, refreshConnections]
  );

  const signOut = useCallback(async () => {
    authEpochRef.current += 1;
    setToken(null);
    setUser(null);
    setIncomingConnections([]);
    setOutgoingConnections([]);
    setConnectedMembers([]);
    setIsMenuOpen(false);
    setActiveMenuModal(null);
    await clearAuthToken();
    await clearCachedUser();
  }, []);

  const clearHighlightedConnectionId = useCallback(() => {
    setHighlightedConnectionId(null);
  }, []);

  const openConnectionsFromNotification = useCallback(
    (connectionId: string | null) => {
      if (!userRef.current) {
        pendingNotificationConnIdRef.current = connectionId;
        return;
      }
      setIsMenuOpen(false);
      setHighlightedConnectionId(connectionId);
      setActiveMenuModal('connections');
      refreshConnections();
    },
    [refreshConnections]
  );

  // Initialize device notifications & handle notification taps (including cold start)
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const handleResponse = (response: Notifications.NotificationResponse | null | undefined) => {
      if (!response) return;
      const data = response.notification?.request?.content?.data as
        | { type?: unknown; connectionId?: unknown }
        | undefined;
      if (data?.type !== 'connection-request') return;

      const connId = typeof data.connectionId === 'string' ? data.connectionId : null;
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
      openConnectionsFromNotification(connId);
    };

    handleResponse(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(handleResponse);

    return () => {
      subscription.remove();
    };
  }, [openConnectionsFromNotification]);

  // Request notification channel/permissions & flush any cold-start tap once authenticated
  useEffect(() => {
    if (!token || !user?.id) return;
    initializeNotifications().catch(() => {});

    if (pendingNotificationConnIdRef.current !== undefined) {
      const pendingConnId = pendingNotificationConnIdRef.current;
      pendingNotificationConnIdRef.current = undefined;
      openConnectionsFromNotification(pendingConnId);
    }
  }, [token, user?.id, openConnectionsFromNotification]);

  // Fast foreground polling so incoming connection requests appear promptly & fire local notifications
  useEffect(() => {
    if (!token || !user?.id || isOffline || !isAppActive) return;

    refreshConnections();
    const intervalId = setInterval(() => {
      refreshConnections();
    }, 3500);

    return () => {
      clearInterval(intervalId);
    };
  }, [token, user?.id, isOffline, isAppActive, refreshConnections]);

  const openMenu = useCallback(() => {
    setIsMenuOpen(true);
    if (token) {
      refreshConnections();
    }
  }, [token, refreshConnections]);

  const closeMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const openMenuModal = useCallback((modal: ActiveMenuModal) => {
    setIsMenuOpen(false);
    if (modal !== 'connections') {
      setHighlightedConnectionId(null);
    }
    setActiveMenuModal(modal);
  }, []);

  const closeMenuModal = useCallback(() => {
    setActiveMenuModal(null);
    setHighlightedConnectionId(null);
  }, []);

  const pendingIncomingCount = useMemo(
    () => incomingConnections.filter((c) => c.status === 'pending').length,
    [incomingConnections]
  );

  const isAuthenticated = Boolean(token && user);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthLoaded,
      isAuthenticated,
      backendStatus,
      retryBackendConnection,
      incomingConnections,
      outgoingConnections,
      connectedMembers,
      pendingIncomingCount,
      isMenuOpen,
      activeMenuModal,
      highlightedConnectionId,
      clearHighlightedConnectionId,
      openMenu,
      closeMenu,
      openMenuModal,
      closeMenuModal,
      completeAuth,
      setUserProfile,
      updateProfile,
      respondToConnection,
      removeConnection,
      refreshProfile,
      refreshConnections,
      signOut,
    }),
    [
      user,
      token,
      isAuthLoaded,
      isAuthenticated,
      backendStatus,
      retryBackendConnection,
      incomingConnections,
      outgoingConnections,
      connectedMembers,
      pendingIncomingCount,
      isMenuOpen,
      activeMenuModal,
      highlightedConnectionId,
      clearHighlightedConnectionId,
      openMenu,
      closeMenu,
      openMenuModal,
      closeMenuModal,
      completeAuth,
      setUserProfile,
      updateProfile,
      respondToConnection,
      removeConnection,
      refreshProfile,
      refreshConnections,
      signOut,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
