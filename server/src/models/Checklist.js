import mongoose from 'mongoose';

const actorSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    userCode: { type: String, default: '' },
    name: { type: String, default: 'User' },
    shopName: { type: String, default: '' },
  },
  { _id: false }
);

const checklistMemberPermissionsSchema = new mongoose.Schema(
  {
    canDoAll: { type: Boolean, default: false },
    canAddItems: { type: Boolean, default: true },
    canPurchase: { type: Boolean, default: true },
    canAddPayment: { type: Boolean, default: false },
    canFinish: { type: Boolean, default: false },
    canViewHistory: { type: Boolean, default: true },
  },
  { _id: false }
);

const checklistMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userCode: { type: String, default: '' },
    name: { type: String, default: 'User' },
    shopName: { type: String, default: '' },
    profilePhoto: { type: String, default: null },
    permissions: {
      type: checklistMemberPermissionsSchema,
      default: () => ({}),
    },
    addedAt: {
      type: Number,
      default: () => Date.now(),
    },
  },
  { _id: false }
);

const paymentEntrySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['cash', 'gpay'], default: 'cash' },
    timestamp: { type: Number, required: true },
    note: { type: String, default: 'Payment' },
    addedBy: { type: actorSchema, default: null },
  },
  { _id: false }
);

const checklistItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, default: 1 },
    weight: { type: String, default: null },
    weightKg: { type: Number, default: null },
    category: { type: String, default: '' },
    isPurchased: { type: Boolean, default: false },
    inBill: { type: Boolean, default: false },
    price: { type: Number, default: null },
    createdAt: { type: Number, required: true },
    purchasedAt: { type: Number, default: null },
    addedBy: { type: actorSchema, default: null },
  },
  { _id: false }
);

const checklistSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    createdBy: {
      type: actorSchema,
      default: null,
    },
    clientId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    initialPayment: {
      type: Number,
      default: 0,
    },
    budget: {
      type: Number,
      default: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'gpay'],
      default: 'cash',
    },
    payments: {
      type: [paymentEntrySchema],
      default: [],
    },
    members: {
      type: [checklistMemberSchema],
      default: [],
    },
    createdAt: {
      type: Number,
      required: true,
    },
    completedAt: {
      type: Number,
      default: null,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    items: {
      type: [checklistItemSchema],
      default: [],
    },
    categoryInBillTotals: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  {
    timestamps: false,
  }
);

checklistSchema.index({ ownerId: 1, clientId: 1 }, { unique: true });
checklistSchema.index({ ownerId: 1, createdAt: -1 });
checklistSchema.index({ 'members.userId': 1, createdAt: -1 });

export function normalizeMemberPermissions(raw) {
  const perms = raw && typeof raw === 'object' ? raw : {};
  const canDoAll = Boolean(perms.canDoAll);
  return {
    canDoAll,
    canAddItems: canDoAll ? true : perms.canAddItems !== false,
    canPurchase: canDoAll ? true : perms.canPurchase !== false,
    canAddPayment: canDoAll ? true : Boolean(perms.canAddPayment),
    canFinish: canDoAll ? true : Boolean(perms.canFinish),
    canViewHistory: canDoAll ? true : perms.canViewHistory !== false,
  };
}

export function serializeChecklist(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const categoryTotalsObj = {};
  if (plain.categoryInBillTotals instanceof Map) {
    for (const [k, v] of plain.categoryInBillTotals.entries()) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        categoryTotalsObj[String(k)] = Math.round(v * 100) / 100;
      }
    }
  } else if (plain.categoryInBillTotals && typeof plain.categoryInBillTotals === 'object') {
    for (const [k, v] of Object.entries(plain.categoryInBillTotals)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        categoryTotalsObj[String(k)] = Math.round(v * 100) / 100;
      }
    }
  }

  const members = Array.isArray(plain.members)
    ? plain.members
        .filter((m) => m && m.userId)
        .map((m) => ({
          userId: String(m.userId),
          userCode: m.userCode || '',
          name: m.name || 'User',
          shopName: m.shopName || '',
          profilePhoto: m.profilePhoto ?? null,
          permissions: normalizeMemberPermissions(m.permissions),
          addedAt: typeof m.addedAt === 'number' ? m.addedAt : Date.now(),
        }))
    : [];

  return {
    id: plain.clientId,
    ownerId: String(plain.ownerId),
    createdBy: plain.createdBy ?? null,
    title: plain.title,
    initialPayment: plain.initialPayment,
    budget: plain.budget,
    paymentMethod: plain.paymentMethod,
    payments: Array.isArray(plain.payments) ? plain.payments : [],
    members,
    createdAt: plain.createdAt,
    completedAt: plain.completedAt ?? null,
    isCompleted: Boolean(plain.isCompleted),
    items: Array.isArray(plain.items) ? plain.items : [],
    categoryInBillTotals: categoryTotalsObj,
  };
}

checklistSchema.methods.toClientJSON = function toClientJSON() {
  return serializeChecklist(this);
};

export const ChecklistModel =
  mongoose.models.Checklist || mongoose.model('Checklist', checklistSchema);
