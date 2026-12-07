import mongoose from 'mongoose';

const connectionSchema = new mongoose.Schema(
  {
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    checklistAccessMode: {
      type: String,
      enum: ['all', 'specific'],
      default: 'all',
    },
    allowedChecklistIds: {
      type: [String],
      default: [],
    },
    permissions: {
      canDoAll: { type: Boolean, default: false },
      canCreateChecklist: { type: Boolean, default: false },
      canAddItems: { type: Boolean, default: false },
      canPurchase: { type: Boolean, default: true },
      canViewHistory: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

connectionSchema.index({ requesterId: 1, recipientId: 1 }, { unique: true });

export const Connection =
  mongoose.models.Connection || mongoose.model('Connection', connectionSchema);
