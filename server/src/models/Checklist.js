import mongoose from 'mongoose';

const paymentEntrySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['cash', 'gpay'], default: 'cash' },
    timestamp: { type: Number, required: true },
    note: { type: String, default: 'Payment' },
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

export function serializeChecklist(doc) {
  if (!doc) return null;
  const categoryTotalsObj = {};
  if (doc.categoryInBillTotals instanceof Map) {
    for (const [k, v] of doc.categoryInBillTotals.entries()) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        categoryTotalsObj[String(k)] = Math.round(v * 100) / 100;
      }
    }
  } else if (doc.categoryInBillTotals && typeof doc.categoryInBillTotals === 'object') {
    for (const [k, v] of Object.entries(doc.categoryInBillTotals)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        categoryTotalsObj[String(k)] = Math.round(v * 100) / 100;
      }
    }
  }

  return {
    id: doc.clientId,
    ownerId: String(doc.ownerId),
    title: doc.title,
    initialPayment: doc.initialPayment,
    budget: doc.budget,
    paymentMethod: doc.paymentMethod,
    payments: Array.isArray(doc.payments) ? doc.payments : [],
    createdAt: doc.createdAt,
    completedAt: doc.completedAt ?? null,
    isCompleted: Boolean(doc.isCompleted),
    items: Array.isArray(doc.items) ? doc.items : [],
    categoryInBillTotals: categoryTotalsObj,
  };
}

checklistSchema.methods.toClientJSON = function toClientJSON() {
  return serializeChecklist(this);
};

export const ChecklistModel =
  mongoose.models.Checklist || mongoose.model('Checklist', checklistSchema);
