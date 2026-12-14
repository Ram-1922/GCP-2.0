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
import { Alert, AppState } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { useNetwork } from '@/context/NetworkContext';
import {
  apiAddChecklistMember,
  apiAddItem,
  apiAddPayment,
  apiCreateChecklist,
  apiDeleteChecklist,
  apiDeleteItem,
  apiRemoveChecklistMember,
  apiUpdateChecklist,
  apiUpdateChecklistMember,
  apiUpdateItem,
  bulkSyncOwnChecklists,
  fetchChecklists,
  isNetworkFailureError,
} from '@/services/api';
import {
  enqueueOfflineOp,
  getCachedOfflineQueueCount,
  hasPendingChecklistOps,
  loadOfflineQueue,
} from '@/services/offline-queue';
import {
  ActorSummary,
  Checklist,
  ChecklistItem,
  ChecklistMember,
  ChecklistMemberPermissions,
  PRODUCT_CATEGORIES,
  PaymentEntry,
  PaymentMethod,
  UserPreview,
  UserProfile,
} from '@/types/checklist';
import {
  getChecklistPermissions,
  normalizeChecklistMemberPermissions,
  roundCurrency,
  roundNumber,
} from '@/utils/checklist-helpers';

const STORAGE_KEY_V2 = '@purchase_app/store_checklists_v2';
const LEGACY_STORAGE_KEY_V1 = '@purchase_app/checklist_items_v1';

interface StoredState {
  checklists: Checklist[];
  activeChecklistId: string | null;
}

export interface CreateChecklistInput {
  title: string;
  initialPayment: number;
  paymentMethod: PaymentMethod;
}

export interface UpdateChecklistDetailsInput {
  title: string;
  budget: number;
  paymentMethod: PaymentMethod;
}

interface ChecklistContextValue {
  checklists: Checklist[];
  activeChecklistId: string | null;
  activeChecklist: Checklist | null;
  isLoaded: boolean;
  isSyncing: boolean;
  refreshChecklists: () => Promise<void>;
  createChecklist: (input: CreateChecklistInput) => string;
  updateChecklistDetails: (id: string, updates: UpdateChecklistDetailsInput) => void;
  addPaymentToChecklist: (id: string, amount: number, paymentMethod?: PaymentMethod) => void;
  selectChecklist: (id: string) => void;
  completeChecklist: (id: string, categoryInBillTotals?: Record<string, number>) => void;
  reopenChecklist: (id: string) => void;
  reuseChecklist: (id: string) => string | null;
  deleteChecklist: (id: string) => void;
  addItem: (
    checklistId: string,
    input: {
      name: string;
      quantity: number;
      weight?: string | null;
      weightKg: number | null;
      category?: string;
    }
  ) => void;
  updateItem: (
    checklistId: string,
    itemId: string,
    updates: {
      name: string;
      category?: string;
      quantity: number;
      weight?: string | null;
      weightKg: number | null;
      price?: number | null;
      isPurchased?: boolean;
      inBill?: boolean;
    }
  ) => void;
  incrementQuantity: (checklistId: string, itemId: string, delta?: number) => void;
  deleteItem: (checklistId: string, itemId: string) => void;
  markAsPurchased: (
    checklistId: string,
    itemId: string,
    price: number | null,
    inBill?: boolean
  ) => void;
  markAsUnpurchased: (checklistId: string, itemId: string) => void;
  bulkIncrementQuantity: (checklistId: string, itemIds: string[], delta?: number) => void;
  bulkDeleteItems: (checklistId: string, itemIds: string[]) => void;
  bulkMarkAsInBill: (checklistId: string, itemIds: string[]) => void;
  bulkMarkAsUnpurchased: (checklistId: string, itemIds: string[]) => void;
  addChecklistMember: (
    checklistId: string,
    memberUser: UserPreview,
    permissions: ChecklistMemberPermissions
  ) => void;
  updateChecklistMemberPermissions: (
    checklistId: string,
    memberUserId: string,
    permissions: ChecklistMemberPermissions
  ) => void;
  removeChecklistMember: (checklistId: string, memberUserId: string) => void;
}

const ChecklistContext = createContext<ChecklistContextValue | null>(null);

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeActor(raw: Partial<ActorSummary> | null | undefined): ActorSummary | null {
  if (!raw || typeof raw !== 'object' || !raw.name) return null;
  return {
    id: String(raw.id ?? ''),
    userCode: typeof raw.userCode === 'string' ? raw.userCode : '',
    name: String(raw.name),
    shopName: typeof raw.shopName === 'string' ? raw.shopName : '',
    profilePhoto: typeof raw.profilePhoto === 'string' ? raw.profilePhoto : null,
  };
}

function actorFromUser(user: UserProfile | null | undefined): ActorSummary | null {
  if (!user) return null;
  return {
    id: user.id,
    userCode: user.userCode,
    name: user.name,
    shopName: user.shopName,
    profilePhoto: user.profilePhoto ?? null,
  };
}

function normalizeChecklist(raw: Partial<Checklist> | null | undefined): Checklist {
  const safeRaw: Partial<Checklist> = raw && typeof raw === 'object' ? raw : {};
  const initialPayment =
    typeof safeRaw.initialPayment === 'number' && Number.isFinite(safeRaw.initialPayment)
      ? roundCurrency(Math.max(0, safeRaw.initialPayment))
      : 0;
  const budget =
    typeof safeRaw.budget === 'number' && Number.isFinite(safeRaw.budget)
      ? roundCurrency(Math.max(0, safeRaw.budget))
      : initialPayment;
  const paymentMethod: PaymentMethod = safeRaw.paymentMethod === 'gpay' ? 'gpay' : 'cash';

  const items: ChecklistItem[] = Array.isArray(safeRaw.items)
    ? safeRaw.items
        .filter((item): item is ChecklistItem => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          id: String(item.id ?? generateId()),
          name: String(item.name ?? 'Item'),
          category:
            typeof item.category === 'string' && item.category.trim()
              ? item.category.trim()
              : '',
          quantity:
            typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
              ? roundNumber(item.quantity)
              : 1,
          weight:
            typeof item.weight === 'string' && item.weight.trim().length > 0
              ? item.weight.trim()
              : null,
          weightKg:
            typeof item.weightKg === 'number' && Number.isFinite(item.weightKg) && item.weightKg > 0
              ? roundNumber(item.weightKg)
              : null,
          isPurchased: Boolean(item.isPurchased),
          inBill: Boolean(item.inBill),
          price:
            item.inBill
              ? null
              : typeof item.price === 'number' && Number.isFinite(item.price)
                ? roundCurrency(item.price)
                : null,
          createdAt: Number(item.createdAt ?? Date.now()),
          purchasedAt: typeof item.purchasedAt === 'number' ? item.purchasedAt : null,
          addedBy: normalizeActor(item.addedBy),
        }))
    : [];

  const categoryInBillTotals: Record<string, number> = {};
  if (safeRaw.categoryInBillTotals && typeof safeRaw.categoryInBillTotals === 'object') {
    for (const [k, v] of Object.entries(safeRaw.categoryInBillTotals)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        categoryInBillTotals[k] = roundCurrency(v);
      }
    }
  }

  const createdAt = Number(safeRaw.createdAt ?? Date.now());

  const normalizedPayments: PaymentEntry[] = Array.isArray(safeRaw.payments)
    ? safeRaw.payments
        .filter((p): p is PaymentEntry => Boolean(p && typeof p === 'object'))
        .map((p, idx) => ({
          id: String(p.id ?? `${createdAt}-pay-${idx}`),
          amount:
            typeof p.amount === 'number' && Number.isFinite(p.amount)
              ? roundCurrency(Math.max(0, p.amount))
              : 0,
          paymentMethod: p.paymentMethod === 'gpay' ? 'gpay' : paymentMethod,
          timestamp:
            typeof p.timestamp === 'number' && Number.isFinite(p.timestamp)
              ? p.timestamp
              : createdAt,
          note: typeof p.note === 'string' ? p.note : 'Payment',
          addedBy: normalizeActor(p.addedBy),
        }))
    : budget > 0
      ? [
          {
            id: `${String(safeRaw.id ?? 'init')}-pay-0`,
            amount: budget,
            paymentMethod,
            timestamp: createdAt,
            note: 'Initial Payment',
            addedBy: normalizeActor(safeRaw.createdBy),
          },
        ]
      : [];

  const members: ChecklistMember[] = Array.isArray(safeRaw.members)
    ? safeRaw.members
        .filter((m): m is ChecklistMember => Boolean(m && typeof m === 'object' && m.userId))
        .map((m) => ({
          userId: String(m.userId),
          userCode: typeof m.userCode === 'string' ? m.userCode : '',
          name: typeof m.name === 'string' && m.name.trim() ? m.name : 'User',
          shopName: typeof m.shopName === 'string' ? m.shopName : '',
          profilePhoto: typeof m.profilePhoto === 'string' ? m.profilePhoto : null,
          permissions: normalizeChecklistMemberPermissions(m.permissions),
          addedAt: typeof m.addedAt === 'number' ? m.addedAt : createdAt,
        }))
    : [];

  return {
    id: String(safeRaw.id ?? generateId()),
    ownerId: typeof safeRaw.ownerId === 'string' ? safeRaw.ownerId : undefined,
    createdBy: normalizeActor(safeRaw.createdBy),
    title: String(safeRaw.title ?? 'Store Checklist'),
    category:
      typeof safeRaw.category === 'string' && safeRaw.category.trim().length > 0
        ? safeRaw.category
        : undefined,
    initialPayment,
    budget,
    paymentMethod,
    payments: normalizedPayments,
    members,
    createdAt,
    completedAt: typeof safeRaw.completedAt === 'number' ? safeRaw.completedAt : null,
    isCompleted: Boolean(safeRaw.isCompleted),
    items,
    categoryInBillTotals,
  };
}

export function ChecklistProvider({ children }: PropsWithChildren) {
  const { user, isAuthenticated } = useAuth();
  const {
    isOffline,
    flushOfflineQueueNow,
    registerSyncCompleteListener,
  } = useNetwork();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [activeChecklistId, setActiveChecklistId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncedOwnerRef = useRef<string | null>(null);
  const checklistsRef = useRef<Checklist[]>(checklists);
  checklistsRef.current = checklists;
  const activeChecklistIdRef = useRef<string | null>(activeChecklistId);
  activeChecklistIdRef.current = activeChecklistId;
  const checklistsInFlightRef = useRef<Promise<void> | null>(null);
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');

  const storageKey = user ? `${STORAGE_KEY_V2}_${user.id}` : STORAGE_KEY_V2;

  const persistState = useCallback(
    (nextChecklists: Checklist[], nextActiveId: string | null) => {
      if (!user) return;
      const payload: StoredState = {
        checklists: nextChecklists,
        activeChecklistId: nextActiveId,
      };
      AsyncStorage.setItem(storageKey, JSON.stringify(payload)).catch(() => {});
    },
    [user, storageKey]
  );

  const refreshChecklists = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    if (isOffline) return;
    if (checklistsInFlightRef.current) return checklistsInFlightRef.current;

    const task = (async () => {
      setIsSyncing(true);
      try {
        const pendingOps = await loadOfflineQueue(user.id);
        if (pendingOps.length > 0) {
          const flushResult = await flushOfflineQueueNow(user.id);
          if (flushResult && (flushResult.stoppedByNetwork || flushResult.remaining > 0)) {
            return;
          }
        }

        const remote = await fetchChecklists();
        const normalized = remote.checklists.map((c) => normalizeChecklist(c));
        setChecklists(normalized);

        const resolvedActive =
          activeChecklistIdRef.current &&
          normalized.some((c) => c.id === activeChecklistIdRef.current && !c.isCompleted)
            ? activeChecklistIdRef.current
            : (normalized.find((c) => !c.isCompleted)?.id ?? null);

        setActiveChecklistId(resolvedActive);
        persistState(normalized, resolvedActive);
      } catch (error) {
        console.warn('Failed to fetch checklists:', error);
      } finally {
        setIsSyncing(false);
        checklistsInFlightRef.current = null;
      }
    })();

    checklistsInFlightRef.current = task;
    return task;
  }, [isAuthenticated, user, isOffline, flushOfflineQueueNow, persistState]);

  useEffect(() => {
    return registerSyncCompleteListener((result) => {
      if (result.syncedChecklists) {
        refreshChecklists();
      }
    });
  }, [registerSyncCompleteListener, refreshChecklists]);

  useEffect(() => {
    let isMounted = true;

    async function loadLists() {
      if (!isAuthenticated || !user) {
        if (isMounted) {
          setChecklists([]);
          setActiveChecklistId(null);
          setIsLoaded(true);
        }
        return;
      }

      setIsLoaded(false);
      try {
        let localLists: Checklist[] = [];
        let localSavedActiveId: string | null = null;
        const rawCache = await AsyncStorage.getItem(storageKey);
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as Partial<StoredState> | null;
          if (parsed && Array.isArray(parsed.checklists)) {
            localLists = parsed.checklists.map((c) => normalizeChecklist(c));
            localSavedActiveId =
              typeof parsed.activeChecklistId === 'string' ? parsed.activeChecklistId : null;
          }
        } else {
          const rawLegacyV2 = await AsyncStorage.getItem(STORAGE_KEY_V2);
          if (rawLegacyV2) {
            const parsed = JSON.parse(rawLegacyV2) as Partial<StoredState> | null;
            if (parsed && Array.isArray(parsed.checklists)) {
              localLists = parsed.checklists.map((c) => normalizeChecklist(c));
              localSavedActiveId =
                typeof parsed.activeChecklistId === 'string' ? parsed.activeChecklistId : null;
            }
          } else {
            const rawV1 = await AsyncStorage.getItem(LEGACY_STORAGE_KEY_V1);
            if (rawV1) {
              const parsedItems = JSON.parse(rawV1);
              if (Array.isArray(parsedItems) && parsedItems.length > 0) {
                localLists = [
                  normalizeChecklist({
                    id: generateId(),
                    title: 'My Store Checklist',
                    initialPayment: 0,
                    budget: 0,
                    paymentMethod: 'cash',
                    createdAt: Date.now(),
                    completedAt: null,
                    isCompleted: false,
                    items: parsedItems,
                  }),
                ];
              }
            }
          }
        }

        if (isMounted && localLists.length > 0) {
          setChecklists(localLists);
          const restoredActive =
            localSavedActiveId &&
            localLists.some((c) => c.id === localSavedActiveId && !c.isCompleted)
              ? localSavedActiveId
              : (localLists.find((c) => !c.isCompleted)?.id ?? null);
          setActiveChecklistId(restoredActive);
        }

        if (isOffline) {
          return;
        }

        const pendingOps = await loadOfflineQueue(user.id);
        if (pendingOps.length > 0) {
          const flushResult = await flushOfflineQueueNow(user.id);
          if (flushResult && (flushResult.stoppedByNetwork || flushResult.remaining > 0)) {
            return;
          }
        }

        if (syncedOwnerRef.current !== user.id) {
          const ownLocalLists = localLists.filter(
            (c) => !c.ownerId || c.ownerId === user.id
          );
          if (ownLocalLists.length > 0) {
            const synced = await bulkSyncOwnChecklists(ownLocalLists);
            syncedOwnerRef.current = user.id;
            const normalized = synced.checklists.map((c) => normalizeChecklist(c));
            if (isMounted) {
              setChecklists(normalized);
              const nextActive =
                localSavedActiveId &&
                normalized.some((c) => c.id === localSavedActiveId && !c.isCompleted)
                  ? localSavedActiveId
                  : (normalized.find((c) => !c.isCompleted)?.id ?? null);
              setActiveChecklistId(nextActive);
              persistState(normalized, nextActive);
            }
            return;
          }
          syncedOwnerRef.current = user.id;
        }

        const remote = await fetchChecklists();
        const normalized = remote.checklists.map((c) => normalizeChecklist(c));

        if (isMounted) {
          setChecklists(normalized);
          const nextActive =
            localSavedActiveId &&
            normalized.some((c) => c.id === localSavedActiveId && !c.isCompleted)
              ? localSavedActiveId
              : (normalized.find((c) => !c.isCompleted)?.id ?? null);
          setActiveChecklistId(nextActive);
          persistState(normalized, nextActive);
        }
      } catch (error) {
        console.warn('Failed to load checklists from Atlas (using offline cache):', error);
      } finally {
        if (isMounted) {
          setIsLoaded(true);
        }
      }
    }

    loadLists();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, user, storageKey, isOffline, flushOfflineQueueNow, persistState]);

  useEffect(() => {
    if (!isLoaded || !user) return;
    const timer = setTimeout(() => {
      persistState(checklists, activeChecklistId);
    }, 150);
    return () => clearTimeout(timer);
  }, [checklists, activeChecklistId, isLoaded, user, persistState]);

  useEffect(() => {
    if (!isLoaded || !user) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      const active = nextState === 'active';
      setIsAppActive(active);
      if (!active) {
        persistState(checklistsRef.current, activeChecklistIdRef.current);
      } else if (isAuthenticated && !isOffline) {
        refreshChecklists();
      }
    });
    return () => sub.remove();
  }, [isLoaded, user, isAuthenticated, isOffline, persistState, refreshChecklists]);

  useEffect(() => {
    if (!isLoaded || !isAuthenticated || !user || isOffline || !isAppActive) return;
    const intervalId = setInterval(() => {
      refreshChecklists();
    }, 8000);
    return () => clearInterval(intervalId);
  }, [isLoaded, isAuthenticated, user, isOffline, isAppActive, refreshChecklists]);

  const showPermissionOrSyncError = useCallback((err: unknown) => {
    const message = err instanceof Error ? err.message : 'Unable to sync change with the server.';
    Alert.alert('Action Not Allowed', message);
  }, []);

  const shouldQueueMutation = useCallback(
    (checklistId: string) => {
      if (!user) return false;
      return (
        isOffline ||
        getCachedOfflineQueueCount(user.id) > 0 ||
        hasPendingChecklistOps(user.id, checklistId)
      );
    },
    [user, isOffline]
  );

  const dispatchMutation = useCallback(
    <T,>(options: {
      checklistId: string;
      op: Parameters<typeof enqueueOfflineOp>[1];
      apiCall: () => Promise<T>;
      onSuccess?: (res: T) => void;
      onServerReject?: (err: unknown) => void;
    }) => {
      if (!user) return;
      const { checklistId, op, apiCall, onSuccess, onServerReject } = options;

      if (shouldQueueMutation(checklistId)) {
        enqueueOfflineOp(user.id, op)
          .then(() => {
            if (!isOffline) {
              flushOfflineQueueNow(user.id).catch(() => {});
            }
          })
          .catch(() => {});
        return;
      }

      apiCall()
        .then((res) => {
          onSuccess?.(res);
        })
        .catch((err) => {
          if (isNetworkFailureError(err)) {
            enqueueOfflineOp(user.id, op).catch(() => {});
            return;
          }
          if (onServerReject) {
            onServerReject(err);
          } else {
            showPermissionOrSyncError(err);
            refreshChecklists();
          }
        });
    },
    [
      user,
      shouldQueueMutation,
      isOffline,
      flushOfflineQueueNow,
      showPermissionOrSyncError,
      refreshChecklists,
    ]
  );

  const runBulkSequential = useCallback(
    async (
      checklistId: string,
      ops: {
        op: Parameters<typeof enqueueOfflineOp>[1];
        apiCall: () => Promise<{ checklist: Checklist }>;
      }[]
    ) => {
      if (!user || ops.length === 0) return;

      if (shouldQueueMutation(checklistId)) {
        for (const entry of ops) {
          await enqueueOfflineOp(user.id, entry.op);
        }
        if (!isOffline) {
          flushOfflineQueueNow(user.id).catch(() => {});
        }
        return;
      }

      let latestSynced: Checklist | null = null;
      for (let i = 0; i < ops.length; i += 1) {
        const entry = ops[i];
        try {
          const res = await entry.apiCall();
          latestSynced = normalizeChecklist(res.checklist);
        } catch (err) {
          if (isNetworkFailureError(err)) {
            for (let j = i; j < ops.length; j += 1) {
              await enqueueOfflineOp(user.id, ops[j].op).catch(() => {});
            }
            break;
          }
          showPermissionOrSyncError(err);
          refreshChecklists();
          return;
        }
      }

      if (latestSynced) {
        const synced = latestSynced;
        setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
      }
    },
    [
      user,
      shouldQueueMutation,
      isOffline,
      flushOfflineQueueNow,
      showPermissionOrSyncError,
      refreshChecklists,
    ]
  );

  const createChecklist = useCallback(
    (input: CreateChecklistInput) => {
      const trimmedTitle = input.title.trim() || 'Store List';
      const initialPayment =
        Number.isFinite(input.initialPayment) && input.initialPayment >= 0
          ? roundCurrency(input.initialPayment)
          : 0;
      const method: PaymentMethod = input.paymentMethod === 'gpay' ? 'gpay' : 'cash';
      const now = Date.now();
      const newId = generateId();
      const actor = actorFromUser(user);
      const initialPayments: PaymentEntry[] =
        initialPayment > 0
          ? [
              {
                id: generateId(),
                amount: initialPayment,
                paymentMethod: method,
                timestamp: now,
                note: 'Initial Payment',
                addedBy: actor,
              },
            ]
          : [];

      const newChecklist: Checklist = {
        id: newId,
        ownerId: user?.id,
        createdBy: actor,
        title: trimmedTitle,
        initialPayment,
        budget: initialPayment,
        paymentMethod: method,
        payments: initialPayments,
        members: [],
        createdAt: now,
        completedAt: null,
        isCompleted: false,
        items: [],
      };

      setChecklists((prev) => [newChecklist, ...prev]);
      setActiveChecklistId(newId);

      const createPayload = {
        id: newId,
        title: trimmedTitle,
        initialPayment,
        budget: initialPayment,
        paymentMethod: method,
        payments: initialPayments,
        createdAt: now,
      };

      dispatchMutation({
        checklistId: newId,
        op: {
          type: 'checklist:create',
          checklistId: newId,
          payload: createPayload,
        },
        apiCall: () => apiCreateChecklist(createPayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === newId ? synced : c)));
        },
        onServerReject: (err) => {
          setChecklists((prev) => prev.filter((c) => c.id !== newId));
          showPermissionOrSyncError(err);
        },
      });

      return newId;
    },
    [user, dispatchMutation, showPermissionOrSyncError]
  );

  const updateChecklistDetails = useCallback(
    (id: string, updates: UpdateChecklistDetailsInput) => {
      const target = checklistsRef.current.find((c) => c.id === id);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddPayment) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to edit details of this checklist.'
        );
        return;
      }

      const trimmedTitle = updates.title.trim();
      if (!trimmedTitle || !Number.isFinite(updates.budget) || updates.budget < 0) {
        return;
      }

      const nextBudget = roundCurrency(updates.budget);
      const nextMethod: PaymentMethod = updates.paymentMethod === 'gpay' ? 'gpay' : 'cash';

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== id) return list;
          return {
            ...list,
            title: trimmedTitle,
            budget: nextBudget,
            paymentMethod: nextMethod,
          };
        })
      );

      const updatePayload = {
        ownerId: target?.ownerId,
        title: trimmedTitle,
        budget: nextBudget,
        paymentMethod: nextMethod,
      };

      dispatchMutation({
        checklistId: id,
        op: {
          type: 'checklist:update',
          checklistId: id,
          payload: updatePayload,
        },
        apiCall: () => apiUpdateChecklist(id, updatePayload),
      });
    },
    [user?.id, dispatchMutation]
  );

  const addPaymentToChecklist = useCallback(
    (id: string, amount: number, paymentMethod?: PaymentMethod) => {
      const target = checklistsRef.current.find((c) => c.id === id);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddPayment) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to add payments to this checklist.'
        );
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) return;

      const addedAmount = roundCurrency(amount);
      const now = Date.now();
      const method: PaymentMethod =
        paymentMethod === 'gpay' || paymentMethod === 'cash'
          ? paymentMethod
          : (target?.paymentMethod ?? 'cash');
      const entryId = generateId();
      const note =
        target && Array.isArray(target.payments) && target.payments.length > 0
          ? 'Added Payment'
          : 'Initial Payment';

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== id) return list;
          const existingPayments = Array.isArray(list.payments) ? list.payments : [];
          const newEntry: PaymentEntry = {
            id: entryId,
            amount: addedAmount,
            paymentMethod: method,
            timestamp: now,
            note,
            addedBy: actorFromUser(user),
          };

          return {
            ...list,
            budget: roundCurrency((list.budget ?? 0) + addedAmount),
            payments: [...existingPayments, newEntry],
          };
        })
      );

      const paymentPayload = {
        ownerId: target?.ownerId,
        id: entryId,
        amount: addedAmount,
        paymentMethod: method,
        timestamp: now,
        note,
      };

      dispatchMutation({
        checklistId: id,
        op: {
          type: 'payment:add',
          checklistId: id,
          paymentId: entryId,
          payload: paymentPayload,
        },
        apiCall: () => apiAddPayment(id, paymentPayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === id ? synced : c)));
        },
      });
    },
    [user, dispatchMutation]
  );

  const selectChecklist = useCallback((id: string) => {
    setActiveChecklistId(id);
  }, []);

  const completeChecklist = useCallback(
    (id: string, categoryInBillTotals?: Record<string, number>) => {
      const target = checklistsRef.current.find((c) => c.id === id);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canFinish) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to finish this checklist.'
        );
        return;
      }

      const completedAt = Date.now();
      const sanitizedTotals: Record<string, number> = {};
      if (categoryInBillTotals) {
        for (const [k, v] of Object.entries(categoryInBillTotals)) {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
            sanitizedTotals[k] = roundCurrency(v);
          }
        }
      }

      setChecklists((prev) =>
        prev.map((list) =>
          list.id === id
            ? {
                ...list,
                isCompleted: true,
                completedAt,
                categoryInBillTotals:
                  categoryInBillTotals !== undefined
                    ? sanitizedTotals
                    : list.categoryInBillTotals,
              }
            : list
        )
      );
      setActiveChecklistId((currentActive) => (currentActive === id ? null : currentActive));

      const completePayload = {
        ownerId: target?.ownerId,
        isCompleted: true,
        completedAt,
        categoryInBillTotals: categoryInBillTotals !== undefined ? sanitizedTotals : undefined,
      };

      dispatchMutation({
        checklistId: id,
        op: {
          type: 'checklist:update',
          checklistId: id,
          payload: completePayload,
        },
        apiCall: () => apiUpdateChecklist(id, completePayload),
      });
    },
    [user?.id, dispatchMutation]
  );

  const reopenChecklist = useCallback(
    (id: string) => {
      const target = checklistsRef.current.find((c) => c.id === id);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canFinish) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to reopen this checklist.'
        );
        return;
      }

      setChecklists((prev) =>
        prev.map((list) =>
          list.id === id
            ? {
                ...list,
                isCompleted: false,
                completedAt: null,
              }
            : list
        )
      );
      setActiveChecklistId(id);

      const reopenPayload = {
        ownerId: target?.ownerId,
        isCompleted: false,
        completedAt: null,
      };

      dispatchMutation({
        checklistId: id,
        op: {
          type: 'checklist:update',
          checklistId: id,
          payload: reopenPayload,
        },
        apiCall: () => apiUpdateChecklist(id, reopenPayload),
      });
    },
    [user?.id, dispatchMutation]
  );

  const reuseChecklist = useCallback(
    (id: string) => {
      const source = checklistsRef.current.find((list) => list.id === id);
      if (!source) return null;
      return createChecklist({
        title: source.title,
        initialPayment: source.initialPayment > 0 ? source.initialPayment : source.budget,
        paymentMethod: source.paymentMethod,
      });
    },
    [createChecklist]
  );

  const deleteChecklist = useCallback(
    (id: string) => {
      const target = checklistsRef.current.find((c) => c.id === id);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator) {
        Alert.alert(
          'Creator Only',
          'Only the creator of this checklist can delete it.'
        );
        return;
      }

      setChecklists((prev) => prev.filter((list) => list.id !== id));
      setActiveChecklistId((currentActive) => (currentActive === id ? null : currentActive));

      dispatchMutation({
        checklistId: id,
        op: {
          type: 'checklist:delete',
          checklistId: id,
        },
        apiCall: () => apiDeleteChecklist(id),
      });
    },
    [user?.id, dispatchMutation]
  );

  const addItem = useCallback(
    (
      checklistId: string,
      input: {
        name: string;
        quantity: number;
        weight?: string | null;
        weightKg: number | null;
        category?: string;
      }
    ) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddItems) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to add items to this checklist.'
        );
        return;
      }

      const trimmedName = input.name.trim();
      if (!trimmedName || !Number.isFinite(input.quantity) || input.quantity <= 0) {
        return;
      }

      const validWeightText =
        typeof input.weight === 'string' && input.weight.trim().length > 0
          ? input.weight.trim()
          : null;
      const validWeight =
        input.weightKg !== null && Number.isFinite(input.weightKg) && input.weightKg > 0
          ? roundNumber(input.weightKg)
          : null;
      const category = input.category?.trim() || PRODUCT_CATEGORIES[0];
      const itemId = generateId();
      const createdAt = Date.now();

      const newItem: ChecklistItem = {
        id: itemId,
        name: trimmedName,
        category,
        quantity: roundNumber(input.quantity),
        weight: validWeightText,
        weightKg: validWeight,
        isPurchased: false,
        price: null,
        createdAt,
        purchasedAt: null,
        addedBy: actorFromUser(user),
      };

      setChecklists((prev) =>
        prev.map((list) =>
          list.id === checklistId ? { ...list, items: [newItem, ...list.items] } : list
        )
      );

      const addItemPayload = {
        ownerId: target?.ownerId,
        id: itemId,
        name: trimmedName,
        quantity: newItem.quantity,
        weight: validWeightText,
        weightKg: validWeight,
        category,
        createdAt,
      };

      dispatchMutation({
        checklistId,
        op: {
          type: 'item:add',
          checklistId,
          itemId,
          payload: addItemPayload,
        },
        apiCall: () => apiAddItem(checklistId, addItemPayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user, dispatchMutation]
  );

  const updateItem = useCallback(
    (
      checklistId: string,
      itemId: string,
      updates: {
        name: string;
        category?: string;
        quantity: number;
        weight?: string | null;
        weightKg: number | null;
        price?: number | null;
        isPurchased?: boolean;
        inBill?: boolean;
      }
    ) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddItems) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to edit items in this checklist.'
        );
        return;
      }

      const trimmedName = updates.name.trim();
      if (!trimmedName || !Number.isFinite(updates.quantity) || updates.quantity <= 0) {
        return;
      }

      const validWeightText =
        typeof updates.weight === 'string' && updates.weight.trim().length > 0
          ? updates.weight.trim()
          : null;
      const validWeight =
        updates.weightKg !== null && Number.isFinite(updates.weightKg) && updates.weightKg > 0
          ? roundNumber(updates.weightKg)
          : null;
      const nextQty = roundNumber(updates.quantity);

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) => {
              if (item.id !== itemId) return item;
              const nextPurchased = updates.isPurchased ?? item.isPurchased;
              const nextInBill = nextPurchased ? (updates.inBill ?? item.inBill ?? false) : false;
              const nextPrice = nextPurchased && !nextInBill ? (updates.price ?? item.price) : null;
              return {
                ...item,
                name: trimmedName,
                category: updates.category?.trim() || item.category || PRODUCT_CATEGORIES[0],
                quantity: nextQty,
                weight: validWeightText,
                weightKg: validWeight,
                isPurchased: nextPurchased,
                inBill: nextInBill,
                price: nextPrice,
                purchasedAt: nextPurchased ? (item.purchasedAt ?? Date.now()) : null,
              };
            }),
          };
        })
      );

      const updateItemPayload = {
        ownerId: target?.ownerId,
        name: trimmedName,
        category: updates.category,
        quantity: nextQty,
        weight: validWeightText,
        weightKg: validWeight,
        isPurchased: updates.isPurchased,
        inBill: updates.inBill,
        price: updates.price,
      };

      dispatchMutation({
        checklistId,
        op: {
          type: 'item:update',
          checklistId,
          itemId,
          payload: updateItemPayload,
        },
        apiCall: () => apiUpdateItem(checklistId, itemId, updateItemPayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const incrementQuantity = useCallback(
    (checklistId: string, itemId: string, delta = 1) => {
      const targetList = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(targetList, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddItems) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to modify quantities in this checklist.'
        );
        return;
      }

      const targetItem = targetList?.items.find((i) => i.id === itemId);
      if (!targetItem) return;
      const nextQty = roundNumber(targetItem.quantity + delta);
      if (nextQty <= 0) return;

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) =>
              item.id === itemId ? { ...item, quantity: nextQty } : item
            ),
          };
        })
      );

      const incrementPayload = {
        ownerId: targetList?.ownerId,
        quantity: nextQty,
      };

      dispatchMutation({
        checklistId,
        op: {
          type: 'item:update',
          checklistId,
          itemId,
          payload: incrementPayload,
        },
        apiCall: () => apiUpdateItem(checklistId, itemId, incrementPayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const deleteItem = useCallback(
    (checklistId: string, itemId: string) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddItems) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to delete items in this checklist.'
        );
        return;
      }

      setChecklists((prev) =>
        prev.map((list) =>
          list.id === checklistId
            ? { ...list, items: list.items.filter((item) => item.id !== itemId) }
            : list
        )
      );

      dispatchMutation({
        checklistId,
        op: {
          type: 'item:delete',
          checklistId,
          itemId,
          ownerId: target?.ownerId,
        },
        apiCall: () => apiDeleteItem(checklistId, itemId, target?.ownerId),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const markAsPurchased = useCallback(
    (checklistId: string, itemId: string, price: number | null, inBill = false) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canPurchase) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to mark items purchased in this checklist.'
        );
        return;
      }

      if (!inBill && (price === null || !Number.isFinite(price) || price < 0)) return;
      const roundedPrice = inBill || price === null ? null : roundCurrency(price);
      const purchasedAt = Date.now();

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) =>
              item.id === itemId
                ? {
                    ...item,
                    isPurchased: true,
                    inBill,
                    price: roundedPrice,
                    purchasedAt: item.purchasedAt ?? purchasedAt,
                  }
                : item
            ),
          };
        })
      );

      const purchasePayload = {
        ownerId: target?.ownerId,
        isPurchased: true,
        inBill,
        price: roundedPrice,
        purchasedAt,
      };

      dispatchMutation({
        checklistId,
        op: {
          type: 'item:update',
          checklistId,
          itemId,
          payload: purchasePayload,
        },
        apiCall: () => apiUpdateItem(checklistId, itemId, purchasePayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const markAsUnpurchased = useCallback(
    (checklistId: string, itemId: string) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canPurchase) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to update purchase status in this checklist.'
        );
        return;
      }

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) =>
              item.id === itemId
                ? {
                    ...item,
                    isPurchased: false,
                    inBill: false,
                    price: null,
                    purchasedAt: null,
                  }
                : item
            ),
          };
        })
      );

      const unpurchasePayload = {
        ownerId: target?.ownerId,
        isPurchased: false,
        inBill: false,
        price: null,
        purchasedAt: null,
      };

      dispatchMutation({
        checklistId,
        op: {
          type: 'item:update',
          checklistId,
          itemId,
          payload: unpurchasePayload,
        },
        apiCall: () => apiUpdateItem(checklistId, itemId, unpurchasePayload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const bulkIncrementQuantity = useCallback(
    (checklistId: string, itemIds: string[], delta = 1) => {
      const targetList = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(targetList, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddItems) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to modify quantities in this checklist.'
        );
        return;
      }

      const idSet = new Set(itemIds);
      const updates: { itemId: string; nextQty: number }[] = [];
      for (const item of targetList?.items ?? []) {
        if (!idSet.has(item.id)) continue;
        const nextQty = roundNumber(item.quantity + delta);
        if (nextQty > 0) {
          updates.push({ itemId: item.id, nextQty });
        }
      }
      if (updates.length === 0) return;

      const qtyMap = new Map(updates.map((u) => [u.itemId, u.nextQty]));
      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) =>
              qtyMap.has(item.id) ? { ...item, quantity: qtyMap.get(item.id)! } : item
            ),
          };
        })
      );

      runBulkSequential(
        checklistId,
        updates.map(({ itemId, nextQty }) => {
          const payload = { ownerId: targetList?.ownerId, quantity: nextQty };
          return {
            op: {
              type: 'item:update',
              checklistId,
              itemId,
              payload,
            },
            apiCall: () => apiUpdateItem(checklistId, itemId, payload),
          };
        })
      );
    },
    [user?.id, runBulkSequential]
  );

  const bulkDeleteItems = useCallback(
    (checklistId: string, itemIds: string[]) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canAddItems) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to delete items in this checklist.'
        );
        return;
      }

      const idSet = new Set(itemIds);
      const existingIds = (target?.items ?? []).filter((i) => idSet.has(i.id)).map((i) => i.id);
      if (existingIds.length === 0) return;

      setChecklists((prev) =>
        prev.map((list) =>
          list.id === checklistId
            ? { ...list, items: list.items.filter((item) => !idSet.has(item.id)) }
            : list
        )
      );

      runBulkSequential(
        checklistId,
        existingIds.map((itemId) => ({
          op: {
            type: 'item:delete',
            checklistId,
            itemId,
            ownerId: target?.ownerId,
          },
          apiCall: () => apiDeleteItem(checklistId, itemId, target?.ownerId),
        }))
      );
    },
    [user?.id, runBulkSequential]
  );

  const bulkMarkAsInBill = useCallback(
    (checklistId: string, itemIds: string[]) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canPurchase) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to mark items purchased in this checklist.'
        );
        return;
      }

      const idSet = new Set(itemIds);
      const targetItems = (target?.items ?? []).filter((i) => idSet.has(i.id));
      if (targetItems.length === 0) return;

      const purchasedAt = Date.now();
      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) =>
              idSet.has(item.id)
                ? {
                    ...item,
                    isPurchased: true,
                    inBill: true,
                    price: null,
                    purchasedAt: item.purchasedAt ?? purchasedAt,
                  }
                : item
            ),
          };
        })
      );

      runBulkSequential(
        checklistId,
        targetItems.map((item) => {
          const payload = {
            ownerId: target?.ownerId,
            isPurchased: true,
            inBill: true,
            price: null,
            purchasedAt: item.purchasedAt ?? purchasedAt,
          };
          return {
            op: {
              type: 'item:update',
              checklistId,
              itemId: item.id,
              payload,
            },
            apiCall: () => apiUpdateItem(checklistId, item.id, payload),
          };
        })
      );
    },
    [user?.id, runBulkSequential]
  );

  const bulkMarkAsUnpurchased = useCallback(
    (checklistId: string, itemIds: string[]) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator && !perms.canDoAll && !perms.canPurchase) {
        Alert.alert(
          'Permission Restricted',
          'You do not have permission to update purchase status in this checklist.'
        );
        return;
      }

      const idSet = new Set(itemIds);
      const targetItems = (target?.items ?? []).filter((i) => idSet.has(i.id) && i.isPurchased);
      if (targetItems.length === 0) return;

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          return {
            ...list,
            items: list.items.map((item) =>
              idSet.has(item.id)
                ? {
                    ...item,
                    isPurchased: false,
                    inBill: false,
                    price: null,
                    purchasedAt: null,
                  }
                : item
            ),
          };
        })
      );

      runBulkSequential(
        checklistId,
        targetItems.map((item) => {
          const payload = {
            ownerId: target?.ownerId,
            isPurchased: false,
            inBill: false,
            price: null,
            purchasedAt: null,
          };
          return {
            op: {
              type: 'item:update',
              checklistId,
              itemId: item.id,
              payload,
            },
            apiCall: () => apiUpdateItem(checklistId, item.id, payload),
          };
        })
      );
    },
    [user?.id, runBulkSequential]
  );

  const addChecklistMember = useCallback(
    (
      checklistId: string,
      memberUser: UserPreview,
      permissions: ChecklistMemberPermissions
    ) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator) {
        Alert.alert('Creator Only', 'Only the checklist creator can add group members.');
        return;
      }

      const normalizedPerms = normalizeChecklistMemberPermissions(permissions);
      const nextMember: ChecklistMember = {
        userId: memberUser.id,
        userCode: memberUser.userCode,
        name: memberUser.name,
        shopName: memberUser.shopName || '',
        profilePhoto: memberUser.profilePhoto ?? null,
        permissions: normalizedPerms,
        addedAt: Date.now(),
      };

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          const existing = Array.isArray(list.members) ? list.members : [];
          const filtered = existing.filter((m) => m.userId !== memberUser.id);
          return {
            ...list,
            members: [...filtered, nextMember],
          };
        })
      );

      const payload = {
        memberUserId: memberUser.id,
        permissions: normalizedPerms,
      };

      dispatchMutation({
        checklistId,
        op: {
          type: 'checklist:member:add',
          checklistId,
          memberUserId: memberUser.id,
          payload,
        },
        apiCall: () => apiAddChecklistMember(checklistId, payload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const updateChecklistMemberPermissions = useCallback(
    (
      checklistId: string,
      memberUserId: string,
      permissions: ChecklistMemberPermissions
    ) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      if (!perms.isCreator) {
        Alert.alert('Creator Only', 'Only the checklist creator can edit member permissions.');
        return;
      }

      const normalizedPerms = normalizeChecklistMemberPermissions(permissions);

      setChecklists((prev) =>
        prev.map((list) => {
          if (list.id !== checklistId) return list;
          const existing = Array.isArray(list.members) ? list.members : [];
          return {
            ...list,
            members: existing.map((m) =>
              m.userId === memberUserId ? { ...m, permissions: normalizedPerms } : m
            ),
          };
        })
      );

      const payload = { permissions: normalizedPerms };

      dispatchMutation({
        checklistId,
        op: {
          type: 'checklist:member:update',
          checklistId,
          memberUserId,
          payload,
        },
        apiCall: () => apiUpdateChecklistMember(checklistId, memberUserId, payload),
        onSuccess: (res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const removeChecklistMember = useCallback(
    (checklistId: string, memberUserId: string) => {
      const target = checklistsRef.current.find((c) => c.id === checklistId);
      const perms = getChecklistPermissions(target, user?.id);
      const isSelfLeave = Boolean(user?.id && memberUserId === user.id);

      if (!perms.isCreator && !isSelfLeave) {
        Alert.alert('Creator Only', 'Only the checklist creator can remove group members.');
        return;
      }

      if (!perms.isCreator && isSelfLeave) {
        setChecklists((prev) => prev.filter((list) => list.id !== checklistId));
        setActiveChecklistId((currentActive) =>
          currentActive === checklistId ? null : currentActive
        );
      } else {
        setChecklists((prev) =>
          prev.map((list) => {
            if (list.id !== checklistId) return list;
            const existing = Array.isArray(list.members) ? list.members : [];
            return {
              ...list,
              members: existing.filter((m) => m.userId !== memberUserId),
            };
          })
        );
      }

      dispatchMutation({
        checklistId,
        op: {
          type: 'checklist:member:remove',
          checklistId,
          memberUserId,
        },
        apiCall: () => apiRemoveChecklistMember(checklistId, memberUserId),
        onSuccess: (res) => {
          if (!perms.isCreator && isSelfLeave) return;
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        },
      });
    },
    [user?.id, dispatchMutation]
  );

  const activeChecklist = useMemo(
    () =>
      checklists.find((list) => list.id === activeChecklistId && !list.isCompleted) ??
      checklists.find((list) => !list.isCompleted) ??
      null,
    [checklists, activeChecklistId]
  );

  const resolvedActiveChecklistId = activeChecklist?.id ?? null;

  const contextValue = useMemo<ChecklistContextValue>(
    () => ({
      checklists,
      activeChecklistId: resolvedActiveChecklistId,
      activeChecklist,
      isLoaded,
      isSyncing,
      refreshChecklists,
      createChecklist,
      updateChecklistDetails,
      addPaymentToChecklist,
      selectChecklist,
      completeChecklist,
      reopenChecklist,
      reuseChecklist,
      deleteChecklist,
      addItem,
      updateItem,
      incrementQuantity,
      deleteItem,
      markAsPurchased,
      markAsUnpurchased,
      bulkIncrementQuantity,
      bulkDeleteItems,
      bulkMarkAsInBill,
      bulkMarkAsUnpurchased,
      addChecklistMember,
      updateChecklistMemberPermissions,
      removeChecklistMember,
    }),
    [
      checklists,
      resolvedActiveChecklistId,
      activeChecklist,
      isLoaded,
      isSyncing,
      refreshChecklists,
      createChecklist,
      updateChecklistDetails,
      addPaymentToChecklist,
      selectChecklist,
      completeChecklist,
      reopenChecklist,
      reuseChecklist,
      deleteChecklist,
      addItem,
      updateItem,
      incrementQuantity,
      deleteItem,
      markAsPurchased,
      markAsUnpurchased,
      bulkIncrementQuantity,
      bulkDeleteItems,
      bulkMarkAsInBill,
      bulkMarkAsUnpurchased,
      addChecklistMember,
      updateChecklistMemberPermissions,
      removeChecklistMember,
    ]
  );

  return <ChecklistContext.Provider value={contextValue}>{children}</ChecklistContext.Provider>;
}

export function useChecklistContext(): ChecklistContextValue {
  const ctx = useContext(ChecklistContext);
  if (!ctx) {
    throw new Error('useChecklistContext must be used inside a ChecklistProvider');
  }
  return ctx;
}
