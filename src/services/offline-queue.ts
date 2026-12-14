import AsyncStorage from '@react-native-async-storage/async-storage';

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
  deleteConnection,
  isNetworkFailureError,
  respondToConnectionInvite,
  updateUserProfile,
} from '@/services/api';
import { ConnectionStatus } from '@/types/checklist';

const OFFLINE_QUEUE_PREFIX = '@purchase_app/offline_queue_v1_';

export type OfflineQueueOp =
  | {
      opId: string;
      createdAt: number;
      type: 'checklist:create';
      checklistId: string;
      payload: Parameters<typeof apiCreateChecklist>[0];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'checklist:update';
      checklistId: string;
      payload: Parameters<typeof apiUpdateChecklist>[1];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'checklist:delete';
      checklistId: string;
    }
  | {
      opId: string;
      createdAt: number;
      type: 'payment:add';
      checklistId: string;
      paymentId: string;
      payload: Parameters<typeof apiAddPayment>[1];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'item:add';
      checklistId: string;
      itemId: string;
      payload: Parameters<typeof apiAddItem>[1];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'item:update';
      checklistId: string;
      itemId: string;
      payload: Parameters<typeof apiUpdateItem>[2];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'item:delete';
      checklistId: string;
      itemId: string;
      ownerId?: string | null;
    }
  | {
      opId: string;
      createdAt: number;
      type: 'checklist:member:add';
      checklistId: string;
      memberUserId: string;
      payload: Parameters<typeof apiAddChecklistMember>[1];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'checklist:member:update';
      checklistId: string;
      memberUserId: string;
      payload: Parameters<typeof apiUpdateChecklistMember>[2];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'checklist:member:remove';
      checklistId: string;
      memberUserId: string;
    }
  | {
      opId: string;
      createdAt: number;
      type: 'profile:update';
      payload: Parameters<typeof updateUserProfile>[0];
    }
  | {
      opId: string;
      createdAt: number;
      type: 'connection:respond';
      connectionId: string;
      status: ConnectionStatus;
    }
  | {
      opId: string;
      createdAt: number;
      type: 'connection:delete';
      connectionId: string;
    };

export type OfflineQueueOpInput =
  | Omit<Extract<OfflineQueueOp, { type: 'checklist:create' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'checklist:update' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'checklist:delete' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'payment:add' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'item:add' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'item:update' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'item:delete' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'checklist:member:add' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'checklist:member:update' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'checklist:member:remove' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'profile:update' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'connection:respond' }>, 'opId' | 'createdAt'>
  | Omit<Extract<OfflineQueueOp, { type: 'connection:delete' }>, 'opId' | 'createdAt'>;

type QueueListener = (ops: OfflineQueueOp[]) => void;

const userLocks = new Map<string, Promise<unknown>>();
const memoryQueues = new Map<string, OfflineQueueOp[]>();
const listenersByUser = new Map<string, Set<QueueListener>>();
const inFlightOpIdByUser = new Map<string, string | null>();
const activeFlushByUser = new Map<string, Promise<ProcessOfflineQueueResult>>();

function queueKey(userId: string): string {
  return `${OFFLINE_QUEUE_PREFIX}${userId}`;
}

function generateOpId(): string {
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function withQueueLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = userLocks.get(userId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  userLocks.set(
    userId,
    next.catch(() => undefined)
  );
  return next;
}

function notifyListeners(userId: string, ops: OfflineQueueOp[]) {
  const set = listenersByUser.get(userId);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(ops);
    } catch {
      // ignore listener error
    }
  }
}

async function readQueueUnsafe(userId: string): Promise<OfflineQueueOp[]> {
  if (memoryQueues.has(userId)) {
    return memoryQueues.get(userId) ?? [];
  }
  try {
    const raw = await AsyncStorage.getItem(queueKey(userId));
    if (!raw) {
      memoryQueues.set(userId, []);
      return [];
    }
    const parsed = JSON.parse(raw);
    const ops = Array.isArray(parsed) ? (parsed as OfflineQueueOp[]) : [];
    memoryQueues.set(userId, ops);
    return ops;
  } catch {
    memoryQueues.set(userId, []);
    return [];
  }
}

async function writeQueueUnsafe(userId: string, ops: OfflineQueueOp[]): Promise<void> {
  memoryQueues.set(userId, ops);
  await AsyncStorage.setItem(queueKey(userId), JSON.stringify(ops)).catch(() => {});
  notifyListeners(userId, ops);
}

export async function loadOfflineQueue(userId: string): Promise<OfflineQueueOp[]> {
  if (!userId) return [];
  return withQueueLock(userId, async () => [...(await readQueueUnsafe(userId))]);
}

export function getCachedOfflineQueueCount(userId: string | null | undefined): number {
  if (!userId) return 0;
  return memoryQueues.get(userId)?.length ?? 0;
}

export function hasPendingChecklistOps(
  userId: string | null | undefined,
  checklistId: string
): boolean {
  if (!userId || !checklistId) return false;
  const ops = memoryQueues.get(userId);
  if (!ops || ops.length === 0) return false;
  return ops.some((op) => 'checklistId' in op && op.checklistId === checklistId);
}

export function subscribeOfflineQueue(
  userId: string,
  listener: QueueListener
): () => void {
  let set = listenersByUser.get(userId);
  if (!set) {
    set = new Set();
    listenersByUser.set(userId, set);
  }
  set.add(listener);

  loadOfflineQueue(userId)
    .then((ops) => {
      if (listenersByUser.get(userId)?.has(listener)) {
        listener(ops);
      }
    })
    .catch(() => {});

  return () => {
    const currentSet = listenersByUser.get(userId);
    if (!currentSet) return;
    currentSet.delete(listener);
    if (currentSet.size === 0) {
      listenersByUser.delete(userId);
    }
  };
}

export async function enqueueOfflineOp(
  userId: string,
  input: OfflineQueueOpInput
): Promise<OfflineQueueOp[]> {
  if (!userId) return [];

  return withQueueLock(userId, async () => {
    const current = [...(await readQueueUnsafe(userId))];
    const inFlightId = inFlightOpIdByUser.get(userId) ?? null;
    const nextOp = {
      ...input,
      opId: generateOpId(),
      createdAt: Date.now(),
    } as OfflineQueueOp;

    // Compact/coalesce safe pending operations (never mutating an in-flight op).
    if (nextOp.type === 'checklist:delete') {
      const hasPendingCreate = current.some(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'checklist:create' &&
          op.checklistId === nextOp.checklistId
      );

      const filtered = current.filter((op) => {
        if (op.opId === inFlightId) return true;
        if ('checklistId' in op && op.checklistId === nextOp.checklistId) {
          return false;
        }
        return true;
      });

      if (!hasPendingCreate) {
        filtered.push(nextOp);
      }
      await writeQueueUnsafe(userId, filtered);
      return filtered;
    }

    if (nextOp.type === 'item:delete') {
      const hasPendingAdd = current.some(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'item:add' &&
          op.checklistId === nextOp.checklistId &&
          op.itemId === nextOp.itemId
      );

      const filtered = current.filter((op) => {
        if (op.opId === inFlightId) return true;
        if (
          (op.type === 'item:add' || op.type === 'item:update') &&
          op.checklistId === nextOp.checklistId &&
          op.itemId === nextOp.itemId
        ) {
          return false;
        }
        return true;
      });

      if (!hasPendingAdd) {
        filtered.push(nextOp);
      }
      await writeQueueUnsafe(userId, filtered);
      return filtered;
    }

    if (nextOp.type === 'item:update') {
      const idx = current.findIndex(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'item:update' &&
          op.checklistId === nextOp.checklistId &&
          op.itemId === nextOp.itemId
      );
      if (idx !== -1) {
        const existing = current[idx] as Extract<OfflineQueueOp, { type: 'item:update' }>;
        current[idx] = {
          ...existing,
          createdAt: nextOp.createdAt,
          payload: {
            ...existing.payload,
            ...nextOp.payload,
          },
        };
        await writeQueueUnsafe(userId, current);
        return current;
      }
    }

    if (nextOp.type === 'checklist:update') {
      const idx = current.findIndex(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'checklist:update' &&
          op.checklistId === nextOp.checklistId
      );
      if (idx !== -1) {
        const existing = current[idx] as Extract<OfflineQueueOp, { type: 'checklist:update' }>;
        current[idx] = {
          ...existing,
          createdAt: nextOp.createdAt,
          payload: {
            ...existing.payload,
            ...nextOp.payload,
          },
        };
        await writeQueueUnsafe(userId, current);
        return current;
      }
    }

    if (nextOp.type === 'checklist:member:remove') {
      const hasPendingMemberAdd = current.some(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'checklist:member:add' &&
          op.checklistId === nextOp.checklistId &&
          op.memberUserId === nextOp.memberUserId
      );
      const filtered = current.filter((op) => {
        if (op.opId === inFlightId) return true;
        if (
          (op.type === 'checklist:member:add' || op.type === 'checklist:member:update') &&
          op.checklistId === nextOp.checklistId &&
          op.memberUserId === nextOp.memberUserId
        ) {
          return false;
        }
        return true;
      });
      if (!hasPendingMemberAdd) {
        filtered.push(nextOp);
      }
      await writeQueueUnsafe(userId, filtered);
      return filtered;
    }

    if (nextOp.type === 'checklist:member:update') {
      const idx = current.findIndex(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'checklist:member:update' &&
          op.checklistId === nextOp.checklistId &&
          op.memberUserId === nextOp.memberUserId
      );
      if (idx !== -1) {
        current[idx] = nextOp;
        await writeQueueUnsafe(userId, current);
        return current;
      }
    }

    if (nextOp.type === 'profile:update') {
      const idx = current.findIndex(
        (op) => op.opId !== inFlightId && op.type === 'profile:update'
      );
      if (idx !== -1) {
        const existing = current[idx] as Extract<OfflineQueueOp, { type: 'profile:update' }>;
        current[idx] = {
          ...existing,
          createdAt: nextOp.createdAt,
          payload: {
            ...existing.payload,
            ...nextOp.payload,
          },
        };
        await writeQueueUnsafe(userId, current);
        return current;
      }
    }

    if (nextOp.type === 'connection:respond') {
      const idx = current.findIndex(
        (op) =>
          op.opId !== inFlightId &&
          op.type === 'connection:respond' &&
          op.connectionId === nextOp.connectionId
      );
      if (idx !== -1) {
        current[idx] = nextOp;
        await writeQueueUnsafe(userId, current);
        return current;
      }
    }

    current.push(nextOp);
    await writeQueueUnsafe(userId, current);
    return current;
  });
}

async function executeOfflineOp(op: OfflineQueueOp): Promise<void> {
  switch (op.type) {
    case 'checklist:create':
      await apiCreateChecklist(op.payload);
      return;
    case 'checklist:update':
      await apiUpdateChecklist(op.checklistId, op.payload);
      return;
    case 'checklist:delete':
      await apiDeleteChecklist(op.checklistId);
      return;
    case 'payment:add':
      await apiAddPayment(op.checklistId, op.payload);
      return;
    case 'item:add':
      await apiAddItem(op.checklistId, op.payload);
      return;
    case 'item:update':
      await apiUpdateItem(op.checklistId, op.itemId, op.payload);
      return;
    case 'item:delete':
      await apiDeleteItem(op.checklistId, op.itemId, op.ownerId);
      return;
    case 'checklist:member:add':
      await apiAddChecklistMember(op.checklistId, op.payload);
      return;
    case 'checklist:member:update':
      await apiUpdateChecklistMember(op.checklistId, op.memberUserId, op.payload);
      return;
    case 'checklist:member:remove':
      await apiRemoveChecklistMember(op.checklistId, op.memberUserId);
      return;
    case 'profile:update':
      await updateUserProfile(op.payload);
      return;
    case 'connection:respond':
      await respondToConnectionInvite(op.connectionId, op.status);
      return;
    case 'connection:delete':
      await deleteConnection(op.connectionId);
      return;
  }
}

export interface ProcessOfflineQueueResult {
  processed: number;
  droppedErrors: number;
  remaining: number;
  stoppedByNetwork: boolean;
  syncedChecklists: boolean;
  syncedProfile: boolean;
  syncedConnections: boolean;
}

export function processOfflineQueue(
  userId: string,
  options?: {
    onProgress?: (remaining: number) => void;
    onRejectedOp?: (op: OfflineQueueOp, error: unknown) => void;
  }
): Promise<ProcessOfflineQueueResult> {
  if (!userId) {
    return Promise.resolve({
      processed: 0,
      droppedErrors: 0,
      remaining: 0,
      stoppedByNetwork: false,
      syncedChecklists: false,
      syncedProfile: false,
      syncedConnections: false,
    });
  }

  const existingFlush = activeFlushByUser.get(userId);
  if (existingFlush) {
    return existingFlush;
  }

  const flushPromise = (async (): Promise<ProcessOfflineQueueResult> => {
    let processed = 0;
    let droppedErrors = 0;
    let stoppedByNetwork = false;
    let syncedChecklists = false;
    let syncedProfile = false;
    let syncedConnections = false;

    try {
      while (true) {
        const head = await withQueueLock(userId, async () => {
          const ops = await readQueueUnsafe(userId);
          const first = ops[0] ?? null;
          inFlightOpIdByUser.set(userId, first?.opId ?? null);
          return first;
        });

        if (!head) {
          break;
        }

        try {
          await executeOfflineOp(head);
          processed += 1;
          if (
            head.type.startsWith('checklist:') ||
            head.type.startsWith('item:') ||
            head.type.startsWith('payment:')
          ) {
            syncedChecklists = true;
          } else if (head.type === 'profile:update') {
            syncedProfile = true;
          } else if (head.type.startsWith('connection:')) {
            syncedConnections = true;
          }
        } catch (err) {
          if (isNetworkFailureError(err)) {
            stoppedByNetwork = true;
            await withQueueLock(userId, async () => {
              inFlightOpIdByUser.set(userId, null);
            });
            break;
          }

          // Permanent rejection (400/401/403/404): drop this op so queue does not deadlock.
          droppedErrors += 1;
          options?.onRejectedOp?.(head, err);
        }

        const remainingCount = await withQueueLock(userId, async () => {
          inFlightOpIdByUser.set(userId, null);
          const ops = await readQueueUnsafe(userId);
          const next = ops.filter((op) => op.opId !== head.opId);
          await writeQueueUnsafe(userId, next);
          return next.length;
        });

        options?.onProgress?.(remainingCount);
      }

      const finalOps = await loadOfflineQueue(userId);
      return {
        processed,
        droppedErrors,
        remaining: finalOps.length,
        stoppedByNetwork,
        syncedChecklists,
        syncedProfile,
        syncedConnections,
      };
    } finally {
      inFlightOpIdByUser.set(userId, null);
      activeFlushByUser.delete(userId);
    }
  })();

  activeFlushByUser.set(userId, flushPromise);
  return flushPromise;
}

export async function clearOfflineQueue(userId: string): Promise<void> {
  if (!userId) return;
  await withQueueLock(userId, async () => {
    await writeQueueUnsafe(userId, []);
  });
}
