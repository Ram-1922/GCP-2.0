import mongoose from 'mongoose';

const otpCodeSchema = new mongoose.Schema(
  {
    emailKey: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['register', 'verify_email', 'login', 'forgot_password'],
      required: true,
    },
    salt: {
      type: String,
      required: true,
    },
    codeHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    timestamps: true,
  }
);

otpCodeSchema.index({ emailKey: 1, purpose: 1, createdAt: -1 });

export const OtpCode = mongoose.models.OtpCode || mongoose.model('OtpCode', otpCodeSchema);
