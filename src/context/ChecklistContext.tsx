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
import { Alert } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import {
  apiAddItem,
  apiAddPayment,
  apiCreateChecklist,
  apiDeleteChecklist,
  apiDeleteItem,
  apiUpdateChecklist,
  apiUpdateItem,
  bulkSyncOwnChecklists,
  fetchWorkspaceChecklists,
} from '@/services/api';
import {
  ActorSummary,
  Checklist,
  ChecklistItem,
  PRODUCT_CATEGORIES,
  PaymentEntry,
  PaymentMethod,
  UserProfile,
} from '@/types/checklist';
import { roundCurrency, roundNumber } from '@/utils/checklist-helpers';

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
  ownChecklists: Checklist[];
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
    createdAt,
    completedAt: typeof safeRaw.completedAt === 'number' ? safeRaw.completedAt : null,
    isCompleted: Boolean(safeRaw.isCompleted),
    items,
    categoryInBillTotals,
  };
}

export function ChecklistProvider({ children }: PropsWithChildren) {
  const { user, isAuthenticated, activeWorkspaceOwnerId, activePermissions } = useAuth();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [remoteOwnChecklists, setRemoteOwnChecklists] = useState<Checklist[]>([]);
  const [activeChecklistId, setActiveChecklistId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncedOwnerRef = useRef<string | null>(null);
  const checklistsRef = useRef<Checklist[]>(checklists);
  checklistsRef.current = checklists;
  const ownChecklistsCountRef = useRef(0);

  const storageKey = user ? `${STORAGE_KEY_V2}_${user.id}` : STORAGE_KEY_V2;

  const refreshChecklists = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    setIsSyncing(true);
    try {
      const targetOwnerId = activeWorkspaceOwnerId;
      const remote = await fetchWorkspaceChecklists(targetOwnerId);
      const normalized = remote.checklists.map((c) => normalizeChecklist(c));
      setChecklists(normalized);

      if (!targetOwnerId) {
        setRemoteOwnChecklists(normalized);
        ownChecklistsCountRef.current = normalized.length;
        AsyncStorage.setItem(
          storageKey,
          JSON.stringify({
            checklists: normalized,
            activeChecklistId: normalized.find((c) => !c.isCompleted)?.id ?? null,
          })
        ).catch(() => {});
      }

      setActiveChecklistId((prev) => {
        if (prev && normalized.some((c) => c.id === prev && !c.isCompleted)) return prev;
        return normalized.find((c) => !c.isCompleted)?.id ?? null;
      });
    } catch (error) {
      console.warn('Failed to fetch workspace checklists:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [isAuthenticated, user, activeWorkspaceOwnerId, storageKey]);

  useEffect(() => {
    let isMounted = true;

    async function loadWorkspace() {
      if (!isAuthenticated || !user) {
        if (isMounted) {
          setChecklists([]);
          setRemoteOwnChecklists([]);
          ownChecklistsCountRef.current = 0;
          setActiveChecklistId(null);
          setIsLoaded(true);
        }
        return;
      }

      setIsLoaded(false);
      try {
        // Load own cached lists first for instant startup and legacy migration
        let localOwn: Checklist[] = [];
        const rawUserCache = await AsyncStorage.getItem(storageKey);
        if (rawUserCache) {
          const parsed = JSON.parse(rawUserCache) as Partial<StoredState> | null;
          if (parsed && Array.isArray(parsed.checklists)) {
            localOwn = parsed.checklists.map((c) => normalizeChecklist(c));
          }
        } else {
          // Check un-scoped v2/v1 local lists once for initial migration into MongoDB Atlas
          const rawLegacyV2 = await AsyncStorage.getItem(STORAGE_KEY_V2);
          if (rawLegacyV2) {
            const parsed = JSON.parse(rawLegacyV2) as Partial<StoredState> | null;
            if (parsed && Array.isArray(parsed.checklists)) {
              localOwn = parsed.checklists.map((c) => normalizeChecklist(c));
            }
          } else {
            const rawV1 = await AsyncStorage.getItem(LEGACY_STORAGE_KEY_V1);
            if (rawV1) {
              const parsedItems = JSON.parse(rawV1);
              if (Array.isArray(parsedItems) && parsedItems.length > 0) {
                localOwn = [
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

        if (!activeWorkspaceOwnerId && isMounted && localOwn.length > 0) {
          setChecklists(localOwn);
          setRemoteOwnChecklists(localOwn);
          ownChecklistsCountRef.current = localOwn.length;
        }

        // Sync local lists to MongoDB Atlas once per user session if needed
        if (!activeWorkspaceOwnerId && syncedOwnerRef.current !== user.id) {
          syncedOwnerRef.current = user.id;
          if (localOwn.length > 0) {
            const synced = await bulkSyncOwnChecklists(localOwn);
            const normalizedOwn = synced.checklists.map((c) => normalizeChecklist(c));
            if (isMounted) {
              setRemoteOwnChecklists(normalizedOwn);
              ownChecklistsCountRef.current = normalizedOwn.length;
              setChecklists(normalizedOwn);
              setActiveChecklistId(normalizedOwn.find((c) => !c.isCompleted)?.id ?? null);
            }
            return;
          }
        }

        // Fetch active workspace (Own or Connector) from MongoDB Atlas
        const remote = await fetchWorkspaceChecklists(activeWorkspaceOwnerId);
        const normalized = remote.checklists.map((c) => normalizeChecklist(c));

        if (!activeWorkspaceOwnerId && isMounted) {
          setRemoteOwnChecklists(normalized);
          ownChecklistsCountRef.current = normalized.length;
        }

        // Also keep ownChecklists populated even when switching to a connector
        if (activeWorkspaceOwnerId && ownChecklistsCountRef.current === 0) {
          fetchWorkspaceChecklists(null)
            .then((ownRes) => {
              if (isMounted) {
                const ownNormalized = ownRes.checklists.map((c) => normalizeChecklist(c));
                setRemoteOwnChecklists(ownNormalized);
                ownChecklistsCountRef.current = ownNormalized.length;
              }
            })
            .catch(() => {});
        }

        if (isMounted) {
          setChecklists(normalized);
          setActiveChecklistId(normalized.find((c) => !c.isCompleted)?.id ?? null);
        }
      } catch (error) {
        console.warn('Failed to load checklists from Atlas:', error);
      } finally {
        if (isMounted) {
          setIsLoaded(true);
        }
      }
    }

    loadWorkspace();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, user, activeWorkspaceOwnerId, storageKey]);

  // Debounced AsyncStorage persistence prevents blocking the JS thread during rapid edits.
  useEffect(() => {
    if (!isLoaded || !user || activeWorkspaceOwnerId) return;
    const timer = setTimeout(() => {
      const payload: StoredState = {
        checklists,
        activeChecklistId,
      };
      AsyncStorage.setItem(storageKey, JSON.stringify(payload)).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [checklists, activeChecklistId, isLoaded, user, activeWorkspaceOwnerId, storageKey]);

  const showPermissionOrSyncError = useCallback((err: unknown) => {
    const message = err instanceof Error ? err.message : 'Unable to sync change with the server.';
    Alert.alert('Action Not Allowed', message);
  }, []);

  const createChecklist = useCallback(
    (input: CreateChecklistInput) => {
      if (!activePermissions.canDoAll && !activePermissions.canCreateChecklist) {
        Alert.alert('Permission Restricted', 'You do not have permission to create checklists in this workspace.');
        return '';
      }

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
        ownerId: activeWorkspaceOwnerId ?? user?.id,
        createdBy: actor,
        title: trimmedTitle,
        initialPayment,
        budget: initialPayment,
        paymentMethod: method,
        payments: initialPayments,
        createdAt: now,
        completedAt: null,
        isCompleted: false,
        items: [],
      };

      setChecklists((prev) => [newChecklist, ...prev]);
      setActiveChecklistId(newId);

      apiCreateChecklist({
        workspaceOwnerId: activeWorkspaceOwnerId,
        id: newId,
        title: trimmedTitle,
        initialPayment,
        budget: initialPayment,
        paymentMethod: method,
        payments: initialPayments,
        createdAt: now,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === newId ? synced : c)));
        })
        .catch((err) => {
          setChecklists((prev) => prev.filter((c) => c.id !== newId));
          showPermissionOrSyncError(err);
        });

      return newId;
    },
    [activePermissions, activeWorkspaceOwnerId, user, showPermissionOrSyncError]
  );

  const updateChecklistDetails = useCallback(
    (id: string, updates: UpdateChecklistDetailsInput) => {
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

      apiUpdateChecklist(id, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        title: trimmedTitle,
        paymentMethod: nextMethod,
      }).catch((err) => {
        showPermissionOrSyncError(err);
        refreshChecklists();
      });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const addPaymentToChecklist = useCallback(
    (id: string, amount: number, paymentMethod?: PaymentMethod) => {
      if (!Number.isFinite(amount) || amount <= 0) return;

      const addedAmount = roundCurrency(amount);
      const now = Date.now();
      const target = checklistsRef.current.find((c) => c.id === id);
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

      apiAddPayment(id, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        id: entryId,
        amount: addedAmount,
        paymentMethod: method,
        timestamp: now,
        note,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === id ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activeWorkspaceOwnerId, user, refreshChecklists, showPermissionOrSyncError]
  );

  const selectChecklist = useCallback((id: string) => {
    setActiveChecklistId(id);
  }, []);

  const completeChecklist = useCallback(
    (id: string, categoryInBillTotals?: Record<string, number>) => {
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

      apiUpdateChecklist(id, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        isCompleted: true,
        completedAt,
        categoryInBillTotals: categoryInBillTotals !== undefined ? sanitizedTotals : undefined,
      }).catch((err) => {
        showPermissionOrSyncError(err);
        refreshChecklists();
      });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const reopenChecklist = useCallback(
    (id: string) => {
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

      apiUpdateChecklist(id, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        isCompleted: false,
        completedAt: null,
      }).catch((err) => {
        showPermissionOrSyncError(err);
        refreshChecklists();
      });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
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
      setChecklists((prev) => prev.filter((list) => list.id !== id));
      setActiveChecklistId((currentActive) => (currentActive === id ? null : currentActive));

      apiDeleteChecklist(id, activeWorkspaceOwnerId).catch((err) => {
        showPermissionOrSyncError(err);
        refreshChecklists();
      });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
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
      if (!activePermissions.canDoAll && !activePermissions.canAddItems) {
        Alert.alert('Permission Restricted', 'You can only purchase items and cannot add new items here.');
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

      apiAddItem(checklistId, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        id: itemId,
        name: trimmedName,
        quantity: newItem.quantity,
        weight: validWeightText,
        weightKg: validWeight,
        category,
        createdAt,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activePermissions, activeWorkspaceOwnerId, user, refreshChecklists, showPermissionOrSyncError]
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

      apiUpdateItem(checklistId, itemId, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        name: trimmedName,
        category: updates.category,
        quantity: nextQty,
        weight: validWeightText,
        weightKg: validWeight,
        isPurchased: updates.isPurchased,
        inBill: updates.inBill,
        price: updates.price,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const incrementQuantity = useCallback(
    (checklistId: string, itemId: string, delta = 1) => {
      const targetList = checklistsRef.current.find((c) => c.id === checklistId);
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

      apiUpdateItem(checklistId, itemId, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        quantity: nextQty,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const deleteItem = useCallback(
    (checklistId: string, itemId: string) => {
      setChecklists((prev) =>
        prev.map((list) =>
          list.id === checklistId
            ? { ...list, items: list.items.filter((item) => item.id !== itemId) }
            : list
        )
      );

      apiDeleteItem(checklistId, itemId, activeWorkspaceOwnerId)
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const markAsPurchased = useCallback(
    (checklistId: string, itemId: string, price: number | null, inBill = false) => {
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

      apiUpdateItem(checklistId, itemId, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        isPurchased: true,
        inBill,
        price: roundedPrice,
        purchasedAt,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const markAsUnpurchased = useCallback(
    (checklistId: string, itemId: string) => {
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

      apiUpdateItem(checklistId, itemId, {
        workspaceOwnerId: activeWorkspaceOwnerId,
        isPurchased: false,
        inBill: false,
        price: null,
        purchasedAt: null,
      })
        .then((res) => {
          const synced = normalizeChecklist(res.checklist);
          setChecklists((prev) => prev.map((c) => (c.id === checklistId ? synced : c)));
        })
        .catch((err) => {
          showPermissionOrSyncError(err);
          refreshChecklists();
        });
    },
    [activeWorkspaceOwnerId, refreshChecklists, showPermissionOrSyncError]
  );

  const activeChecklist = useMemo(
    () =>
      checklists.find((list) => list.id === activeChecklistId && !list.isCompleted) ??
      checklists.find((list) => !list.isCompleted) ??
      null,
    [checklists, activeChecklistId]
  );

  const ownChecklists = useMemo(
    () => (!activeWorkspaceOwnerId ? checklists : remoteOwnChecklists),
    [activeWorkspaceOwnerId, checklists, remoteOwnChecklists]
  );

  const resolvedActiveChecklistId = activeChecklist?.id ?? null;

  const contextValue = useMemo<ChecklistContextValue>(
    () => ({
      checklists,
      ownChecklists,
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
    }),
    [
      checklists,
      ownChecklists,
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
