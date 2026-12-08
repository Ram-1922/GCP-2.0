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

import {
  ApiError,
  ensureBackendConnected,
  fetchConnections,
  fetchCurrentUser,
  updateUserProfile,
} from '@/services/api';
import {
  ConnectionPermissions,
  ConnectionRecord,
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
  refreshProfile: () => Promise<void>;
  refreshConnections: () => Promise<void>;
  switchWorkspace: (ownerId: string | null) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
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

  const refreshConnections = useCallback(async () => {
    const epoch = authEpochRef.current;
    try {
      const res = await fetchConnections();
      if (epoch !== authEpochRef.current) return;
      setIncomingConnections(res.incoming);
      setOutgoingConnections(res.outgoing);
      setAccessibleWorkspaces(res.accessibleWorkspaces);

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

  const retryBackendConnection = useCallback(async () => {
    setBackendStatus('connecting');
    const connected = await ensureBackendConnected(12000);
    setBackendStatus(connected ? 'connected' : 'offline');
    return connected;
  }, []);

  useEffect(() => {
    let mounted = true;
    const epoch = authEpochRef.current;

    async function bootstrap() {
      try {
        setBackendStatus('connecting');
        const [storedToken, cachedRaw] = await Promise.all([getAuthToken(), getCachedUser()]);

        let hasOptimisticUser = false;
        if (cachedRaw && mounted && epoch === authEpochRef.current) {
          try {
            const parsedUser = JSON.parse(cachedRaw) as UserProfile;
            if (parsedUser?.id && storedToken) {
              hasOptimisticUser = true;
              setUser(parsedUser);
              setToken(storedToken);
            }
          } catch {
            // ignore corrupt cache
          }
        }

        // Ensure backend is awake & reachable during the boot splash window (wakes cold cloud instances)
        const connected = await ensureBackendConnected(8000);
        if (!mounted || epoch !== authEpochRef.current) return;
        setBackendStatus(connected ? 'connected' : 'offline');

        if (!storedToken) {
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
      const res = await updateUserProfile(updates);
      setUserProfile(res.user);
      return res.user;
    },
    [setUserProfile]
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
