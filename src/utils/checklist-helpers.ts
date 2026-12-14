import {
  CategoryFilter,
  Checklist,
  ChecklistItem,
  ChecklistMemberPermissions,
  PRODUCT_CATEGORIES,
  PaymentMethod,
  SortOption,
  StatusFilter,
} from '@/types/checklist';

export const DEFAULT_MEMBER_PERMISSIONS: ChecklistMemberPermissions = {
  canDoAll: false,
  canAddItems: true,
  canPurchase: true,
  canAddPayment: false,
  canFinish: false,
  canViewHistory: true,
};

export interface ResolvedChecklistPermissions extends ChecklistMemberPermissions {
  isCreator: boolean;
  canManageGroup: boolean;
  canDeleteChecklist: boolean;
}

export function normalizeChecklistMemberPermissions(
  raw?: Partial<ChecklistMemberPermissions> | null
): ChecklistMemberPermissions {
  const p = raw && typeof raw === 'object' ? raw : {};
  const canDoAll = Boolean(p.canDoAll);
  return {
    canDoAll,
    canAddItems: canDoAll ? true : p.canAddItems !== false,
    canPurchase: canDoAll ? true : p.canPurchase !== false,
    canAddPayment: canDoAll ? true : Boolean(p.canAddPayment),
    canFinish: canDoAll ? true : Boolean(p.canFinish),
    canViewHistory: canDoAll ? true : p.canViewHistory !== false,
  };
}

export function getChecklistPermissions(
  checklist: Checklist | null | undefined,
  userId: string | null | undefined
): ResolvedChecklistPermissions {
  if (!checklist) {
    return {
      isCreator: false,
      canDoAll: false,
      canAddItems: false,
      canPurchase: false,
      canAddPayment: false,
      canFinish: false,
      canViewHistory: false,
      canManageGroup: false,
      canDeleteChecklist: false,
    };
  }

  const isCreator =
    !checklist.ownerId || !userId || String(checklist.ownerId) === String(userId);

  if (isCreator) {
    return {
      isCreator: true,
      canDoAll: true,
      canAddItems: true,
      canPurchase: true,
      canAddPayment: true,
      canFinish: true,
      canViewHistory: true,
      canManageGroup: true,
      canDeleteChecklist: true,
    };
  }

  const members = Array.isArray(checklist.members) ? checklist.members : [];
  const member = members.find((m) => String(m.userId) === String(userId));
  if (!member) {
    return {
      isCreator: false,
      canDoAll: false,
      canAddItems: false,
      canPurchase: false,
      canAddPayment: false,
      canFinish: false,
      canViewHistory: false,
      canManageGroup: false,
      canDeleteChecklist: false,
    };
  }

  const normalized = normalizeChecklistMemberPermissions(member.permissions);
  return {
    isCreator: false,
    ...normalized,
    canManageGroup: false,
    canDeleteChecklist: false,
  };
}

export function summarizeMemberPermissions(perms: ChecklistMemberPermissions): string {
  if (perms.canDoAll) return 'Full Access';
  const labels: string[] = [];
  if (perms.canAddItems) labels.push('Add Items');
  if (perms.canPurchase) labels.push('Purchase');
  if (perms.canAddPayment) labels.push('Payments');
  if (perms.canFinish) labels.push('Finish');
  if (perms.canViewHistory) labels.push('History');
  return labels.length > 0 ? labels.join(' • ') : 'View Only';
}

export function roundNumber(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatQuantity(value: number | null | undefined): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Number.isInteger(safe) ? String(safe) : String(roundNumber(safe));
}

export function formatWeightKg(value: number | null | undefined): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const rounded = roundNumber(safe);
  return `${rounded} kg`;
}

export function formatItemWeight(item: Pick<ChecklistItem, 'weight' | 'weightKg'>): string | null {
  if (typeof item.weight === 'string' && item.weight.trim().length > 0) {
    return item.weight.trim();
  }
  if (typeof item.weightKg === 'number' && Number.isFinite(item.weightKg) && item.weightKg > 0) {
    return formatWeightKg(item.weightKg);
  }
  return null;
}

export function formatPrice(value: number | null | undefined): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return safe.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPaymentMethod(method: PaymentMethod | string | null | undefined): string {
  return method === 'gpay' ? 'GPay' : 'Cash';
}

export function formatShortDate(timestamp: number | null | undefined): string {
  const safeTs = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : Date.now();
  return new Date(safeTs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(timestamp: number | null | undefined): string {
  const safeTs = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : Date.now();
  return new Date(safeTs).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toLocalDateKey(timestamp: number | null | undefined): string {
  const safeTs = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : Date.now();
  const d = new Date(safeTs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateKeyFromParts(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export interface InBillCategoryGroup {
  category: string;
  count: number;
  items: ChecklistItem[];
}

export function getInBillCategorySummary(checklist: Checklist): InBillCategoryGroup[] {
  const items = Array.isArray(checklist?.items) ? checklist.items : [];
  const grouped = new Map<string, ChecklistItem[]>();

  for (const item of items) {
    if (!item || !item.isPurchased || !item.inBill) continue;
    const cat = item.category?.trim() || 'General';
    const existing = grouped.get(cat);
    if (existing) {
      existing.push(item);
    } else {
      grouped.set(cat, [item]);
    }
  }

  const ordered: InBillCategoryGroup[] = [];
  for (const knownCat of PRODUCT_CATEGORIES) {
    const list = grouped.get(knownCat);
    if (list && list.length > 0) {
      ordered.push({ category: knownCat, count: list.length, items: list });
      grouped.delete(knownCat);
    }
  }
  for (const [extraCat, list] of grouped.entries()) {
    if (list.length > 0) {
      ordered.push({ category: extraCat, count: list.length, items: list });
    }
  }
  return ordered;
}

export function getChecklistStats(checklist: Checklist) {
  let purchasedCount = 0;
  let directItemsSpent = 0;
  let totalKg = 0;
  const items = Array.isArray(checklist?.items) ? checklist.items : [];

  for (const item of items) {
    if (!item) continue;
    if (typeof item.weightKg === 'number' && Number.isFinite(item.weightKg)) {
      totalKg += item.weightKg;
    }
    if (item.isPurchased) {
      purchasedCount += 1;
      if (!item.inBill && typeof item.price === 'number' && Number.isFinite(item.price)) {
        directItemsSpent += item.price;
      }
    }
  }

  let categoryInBillSpent = 0;
  if (checklist?.categoryInBillTotals && typeof checklist.categoryInBillTotals === 'object') {
    for (const val of Object.values(checklist.categoryInBillTotals)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        categoryInBillSpent += val;
      }
    }
  }

  const roundedSpent = roundCurrency(directItemsSpent + categoryInBillSpent);
  const rawBudget = checklist?.budget ?? checklist?.initialPayment ?? 0;
  const overallBudget = roundCurrency(
    typeof rawBudget === 'number' && Number.isFinite(rawBudget) ? rawBudget : 0
  );
  const remainingAmount = roundCurrency(overallBudget - roundedSpent);

  return {
    totalItems: items.length,
    purchasedCount,
    pendingCount: items.length - purchasedCount,
    totalSpent: roundedSpent,
    directItemsSpent: roundCurrency(directItemsSpent),
    categoryInBillSpent: roundCurrency(categoryInBillSpent),
    overallBudget,
    remainingAmount,
    totalKg: roundNumber(totalKg),
  };
}

export function filterAndSortItems(
  items: ChecklistItem[],
  searchQuery: string,
  sortOption: SortOption,
  statusFilter: StatusFilter,
  categoryFilter: CategoryFilter = 'all'
): ChecklistItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (statusFilter === 'pending' && item.isPurchased) return false;
    if (statusFilter === 'purchased' && !item.isPurchased) return false;
    if (categoryFilter !== 'all') {
      const itemCat = (item.category ?? '').trim().toLowerCase();
      if (itemCat !== categoryFilter.toLowerCase()) return false;
    }
    if (normalizedQuery) {
      const nameMatch = item.name.toLowerCase().includes(normalizedQuery);
      const categoryMatch = (item.category ?? '').toLowerCase().includes(normalizedQuery);
      const weightMatch = (item.weight ?? '').toLowerCase().includes(normalizedQuery);
      if (!nameMatch && !categoryMatch && !weightMatch) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sortOption) {
      case 'newest':
        return b.createdAt - a.createdAt;
      case 'oldest':
        return a.createdAt - b.createdAt;
      case 'name-asc':
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      case 'name-desc':
        return b.name.localeCompare(a.name, undefined, { sensitivity: 'base' });
      case 'pending-first':
        if (a.isPurchased !== b.isPurchased) return a.isPurchased ? 1 : -1;
        return b.createdAt - a.createdAt;
      case 'purchased-first':
        if (a.isPurchased !== b.isPurchased) return a.isPurchased ? -1 : 1;
        return b.createdAt - a.createdAt;
      default:
        return 0;
    }
  });
}
