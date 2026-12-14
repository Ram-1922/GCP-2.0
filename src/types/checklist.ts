export type PaymentMethod = 'cash' | 'gpay';

export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'gpay', label: 'GPay' },
] as const;

export const PRODUCT_CATEGORIES = [
  'Big Market',
  'Veggies',
  'Shopping',
  'Maligai',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface ActorSummary {
  id: string;
  userCode?: string;
  name: string;
  shopName?: string;
  profilePhoto?: string | null;
}

export interface PaymentEntry {
  id: string;
  amount: number;
  paymentMethod: PaymentMethod;
  timestamp: number;
  note?: string;
  addedBy?: ActorSummary | null;
}

export interface ChecklistItem {
  id: string;
  name: string;
  quantity: number;
  weight?: string | null;
  weightKg: number | null;
  category: string;
  isPurchased: boolean;
  inBill?: boolean;
  price: number | null;
  createdAt: number;
  purchasedAt: number | null;
  addedBy?: ActorSummary | null;
}

export interface ChecklistMemberPermissions {
  canDoAll: boolean;
  canAddItems: boolean;
  canPurchase: boolean;
  canAddPayment: boolean;
  canFinish: boolean;
  canViewHistory: boolean;
}

export interface ChecklistMember {
  userId: string;
  userCode: string;
  name: string;
  shopName: string;
  profilePhoto?: string | null;
  permissions: ChecklistMemberPermissions;
  addedAt: number;
}

export interface Checklist {
  id: string;
  ownerId?: string;
  createdBy?: ActorSummary | null;
  title: string;
  category?: string;
  initialPayment: number;
  budget: number;
  paymentMethod: PaymentMethod;
  payments: PaymentEntry[];
  members?: ChecklistMember[];
  createdAt: number;
  completedAt: number | null;
  isCompleted: boolean;
  items: ChecklistItem[];
  categoryInBillTotals?: Record<string, number>;
}

export type SortOption =
  | 'newest'
  | 'oldest'
  | 'name-asc'
  | 'name-desc'
  | 'pending-first'
  | 'purchased-first';

export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name-asc', label: 'Name (A-Z)' },
  { value: 'name-desc', label: 'Name (Z-A)' },
  { value: 'pending-first', label: 'Pending First' },
  { value: 'purchased-first', label: 'Purchased First' },
] as const;

export type StatusFilter = 'all' | 'pending' | 'purchased';
export type CategoryFilter = 'all' | ProductCategory;

export interface ChecklistStats {
  totalItems: number;
  purchasedCount: number;
  pendingCount: number;
  totalSpent: number;
  overallBudget: number;
  remainingAmount: number;
  totalKg: number;
}

export interface UserProfile {
  id: string;
  userCode: string;
  name: string;
  shopName: string;
  email: string;
  emailVerified: boolean;
  countryCode: string;
  phoneNumber: string;
  fullPhone: string;
  phoneVerified: boolean;
  profilePhoto: string | null;
  createdAt: number;
}

export interface UserPreview {
  id: string;
  userCode: string;
  name: string;
  shopName: string;
  email: string;
  profilePhoto: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
}

export type ConnectionStatus = 'pending' | 'approved' | 'rejected';

export interface ConnectionRecord {
  id: string;
  status: ConnectionStatus;
  requester: UserPreview;
  recipient: UserPreview;
  createdAt: number;
  updatedAt: number;
}

export interface ConnectedMemberRecord {
  id: string;
  connectionId: string;
  user: UserPreview;
  connectedAt: number;
}
