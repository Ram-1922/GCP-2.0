import AsyncStorage from '@react-native-async-storage/async-storage';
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

import { useNetwork } from '@/context/NetworkContext';
import {
  ApiError,
  configureConnection,
  deleteConnection,
  ensureBackendConnected,
  fetchConnections,
  fetchCurrentUser,
  isNetworkFailureError,
  updateUserProfile,
} from '@/services/api';
import { enqueueOfflineOp } from '@/services/offline-queue';
import {
  ChecklistAccessMode,
  ConnectionPermissions,
  ConnectionRecord,
  ConnectionStatus,
  UserPreview,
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

const CONNECTIONS_CACHE_PREFIX = '@purchase_app/connections_cache_v1_';

export type ActiveMenuModal =
  | 'edit-profile'
  | 'email-verification'
  | 'settings'
  | 'connections'
  | 'notifications'
  | null;

const FULL_PERMISSIONS: ConnectionPermissions = {
  canDoAll: true,
  canCreateChecklist: true,
  canAddItems: true,
  canPurchase: true,
  canViewHistory: true,
};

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
  accessibleWorkspaces: ConnectionRecord[];
  pendingIncomingCount: number;
  activeWorkspaceOwnerId: string | null;
  activeWorkspaceOwner: UserPreview | null;
  activePermissions: ConnectionPermissions;
  isViewingConnector: boolean;
  isMenuOpen: boolean;
  activeMenuModal: ActiveMenuModal;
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
  saveConnectionConfig: (
    connectionId: string,
    payload: {
      status?: ConnectionStatus;
      checklistAccessMode?: ChecklistAccessMode;
      allowedChecklistIds?: string[];
      permissions?: ConnectionPermissions;
    }
  ) => Promise<{ queuedOffline: boolean }>;
  removeConnection: (connectionId: string) => Promise<{ queuedOffline: boolean }>;
  refreshProfile: () => Promise<void>;
  refreshConnections: () => Promise<void>;
  switchWorkspace: (ownerId: string | null) => void;
  signOut: () => Promise<void>;
}

interface CachedConnectionsPayload {
  incoming: ConnectionRecord[];
  outgoing: ConnectionRecord[];
  accessibleWorkspaces: ConnectionRecord[];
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
      accessibleWorkspaces: Array.isArray(parsed.accessibleWorkspaces)
        ? parsed.accessibleWorkspaces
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
  const [accessibleWorkspaces, setAccessibleWorkspaces] = useState<ConnectionRecord[]>([]);
  const [activeWorkspaceOwnerId, setActiveWorkspaceOwnerId] = useState<string | null>(null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeMenuModal, setActiveMenuModal] = useState<ActiveMenuModal>(null);

  // Incremented on auth transitions so in-flight async calls from a previous account never overwrite current state.
  const authEpochRef = useRef(0);
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;

  // Keep NetworkContext synced with active user ID for offline queue processing
  useEffect(() => {
    setQueueUserId(user?.id ?? null);
  }, [user?.id, setQueueUserId]);

  const refreshConnections = useCallback(async () => {
    const epoch = authEpochRef.current;
    const currentUserId = userRef.current?.id;
    try {
      const res = await fetchConnections();
      if (epoch !== authEpochRef.current) return;
      setIncomingConnections(res.incoming);
      setOutgoingConnections(res.outgoing);
      setAccessibleWorkspaces(res.accessibleWorkspaces);

      if (currentUserId) {
        saveCachedConnections(currentUserId, res).catch(() => {});
      }

      // If currently viewing a connector that was revoked or removed, fall back to Own
      setActiveWorkspaceOwnerId((currentOwner) => {
        if (!currentOwner) return null;
        const stillValid = res.accessibleWorkspaces.some(
          (w) => w.recipient && w.recipient.id === currentOwner && w.status === 'approved'
        );
        return stillValid ? currentOwner : null;
      });
    } catch (error) {
      console.warn('Failed to load connections:', error);
    }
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
            setAccessibleWorkspaces(cachedConns.accessibleWorkspaces);
          }
        }

        // Ensure backend is awake & reachable during the boot splash window (wakes cold cloud instances)
        const connected = await ensureBackendConnected(8000);
        if (!mounted || epoch !== authEpochRef.current) return;
        setBackendStatus(connected ? 'connected' : 'offline');

        if (!storedToken) {
          return;
        }

        // If offline and we already restored cached user, let the app enter offline mode immediately.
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
            setIncomingConnections(connRes.incoming);
            setOutgoingConnections(connRes.outgoing);
            setAccessibleWorkspaces(connRes.accessibleWorkspaces);
            saveCachedConnections(meRes.user.id, connRes).catch(() => {});
          }
        };

        try {
          await verifySession();
        } catch (err) {
          if (epoch !== authEpochRef.current) return;
          const isUnauthorized = err instanceof ApiError && err.status === 401;

          // If cached user wasn't loaded and failure was transient (e.g. cold start / timeout), retry once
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

          // Only clear stored session when the server explicitly rejects the 90-day JWT with HTTP 401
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
      setAccessibleWorkspaces([]);
      setActiveWorkspaceOwnerId(null);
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

  const saveConnectionConfig = useCallback(
    async (
      connectionId: string,
      payload: {
        status?: ConnectionStatus;
        checklistAccessMode?: ChecklistAccessMode;
        allowedChecklistIds?: string[];
        permissions?: ConnectionPermissions;
      }
    ): Promise<{ queuedOffline: boolean }> => {
      const currentUser = userRef.current;
      const applyOptimistic = (list: ConnectionRecord[]) =>
        list.map((c) =>
          c.id === connectionId
            ? {
                ...c,
                status: payload.status ?? c.status,
                checklistAccessMode: payload.checklistAccessMode ?? c.checklistAccessMode,
                allowedChecklistIds: payload.allowedChecklistIds ?? c.allowedChecklistIds,
                permissions: payload.permissions ?? c.permissions,
                updatedAt: Date.now(),
              }
            : c
        );

      setIncomingConnections((prev) => {
        const next = applyOptimistic(prev);
        if (currentUser) {
          saveCachedConnections(currentUser.id, {
            incoming: next,
            outgoing: outgoingConnections,
            accessibleWorkspaces,
          }).catch(() => {});
        }
        return next;
      });

      if (isOffline && currentUser) {
        await enqueueOfflineOp(currentUser.id, {
          type: 'connection:configure',
          connectionId,
          payload,
        });
        return { queuedOffline: true };
      }

      try {
        await configureConnection(connectionId, payload);
        await refreshConnections();
        return { queuedOffline: false };
      } catch (err) {
        if (isNetworkFailureError(err) && currentUser) {
          await enqueueOfflineOp(currentUser.id, {
            type: 'connection:configure',
            connectionId,
            payload,
          });
          return { queuedOffline: true };
        }
        await refreshConnections();
        throw err;
      }
    },
    [isOffline, outgoingConnections, accessibleWorkspaces, refreshConnections]
  );

  const removeConnection = useCallback(
    async (connectionId: string): Promise<{ queuedOffline: boolean }> => {
      const currentUser = userRef.current;

      setIncomingConnections((prev) => prev.filter((c) => c.id !== connectionId));
      setOutgoingConnections((prev) => prev.filter((c) => c.id !== connectionId));
      setAccessibleWorkspaces((prev) => prev.filter((c) => c.id !== connectionId));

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
    [isOffline, refreshConnections]
  );

  const switchWorkspace = useCallback((ownerId: string | null) => {
    setActiveWorkspaceOwnerId(ownerId);
    setIsMenuOpen(false);
  }, []);

  const signOut = useCallback(async () => {
    authEpochRef.current += 1;
    setToken(null);
    setUser(null);
    setIncomingConnections([]);
    setOutgoingConnections([]);
    setAccessibleWorkspaces([]);
    setActiveWorkspaceOwnerId(null);
    setIsMenuOpen(false);
    setActiveMenuModal(null);
    await clearAuthToken();
    await clearCachedUser();
  }, []);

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
    setActiveMenuModal(modal);
  }, []);

  const closeMenuModal = useCallback(() => {
    setActiveMenuModal(null);
  }, []);

  const activeConnection = useMemo(() => {
    if (!activeWorkspaceOwnerId) return null;
    return (
      accessibleWorkspaces.find(
        (conn) => conn.recipient?.id === activeWorkspaceOwnerId && conn.status === 'approved'
      ) ?? null
    );
  }, [activeWorkspaceOwnerId, accessibleWorkspaces]);

  const activePermissions: ConnectionPermissions = useMemo(() => {
    if (!activeConnection) return FULL_PERMISSIONS;
    const p = activeConnection.permissions;
    return {
      canDoAll: Boolean(p.canDoAll),
      canCreateChecklist: Boolean(p.canDoAll || p.canCreateChecklist),
      canAddItems: Boolean(p.canDoAll || p.canAddItems),
      canPurchase: Boolean(p.canDoAll || p.canPurchase),
      canViewHistory: Boolean(p.canViewHistory),
    };
  }, [activeConnection]);

  const pendingIncomingCount = useMemo(
    () => incomingConnections.filter((c) => c.status === 'pending').length,
    [incomingConnections]
  );

  const isAuthenticated = Boolean(token && user);
  const resolvedOwnerId = activeConnection ? activeWorkspaceOwnerId : null;
  const resolvedOwner = activeConnection ? activeConnection.recipient : null;
  const isViewingConnector = Boolean(activeConnection);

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
      accessibleWorkspaces,
      pendingIncomingCount,
      activeWorkspaceOwnerId: resolvedOwnerId,
      activeWorkspaceOwner: resolvedOwner,
      activePermissions,
      isViewingConnector,
      isMenuOpen,
      activeMenuModal,
      openMenu,
      closeMenu,
      openMenuModal,
      closeMenuModal,
      completeAuth,
      setUserProfile,
      updateProfile,
      saveConnectionConfig,
      removeConnection,
      refreshProfile,
      refreshConnections,
      switchWorkspace,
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
      accessibleWorkspaces,
      pendingIncomingCount,
      resolvedOwnerId,
      resolvedOwner,
      activePermissions,
      isViewingConnector,
      isMenuOpen,
      activeMenuModal,
      openMenu,
      closeMenu,
      openMenuModal,
      closeMenuModal,
      completeAuth,
      setUserProfile,
      updateProfile,
      saveConnectionConfig,
      removeConnection,
      refreshProfile,
      refreshConnections,
      switchWorkspace,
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
