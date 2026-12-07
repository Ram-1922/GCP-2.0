import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    userCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    shopName: {
      type: String,
      default: '',
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    countryCode: {
      type: String,
      required: true,
      default: '+91',
      trim: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },
    fullPhone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    profilePhoto: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    userCode: this.userCode,
    name: this.name,
    shopName: this.shopName || '',
    email: this.email,
    emailVerified: Boolean(this.emailVerified),
    countryCode: this.countryCode,
    phoneNumber: this.phoneNumber,
    fullPhone: this.fullPhone,
    phoneVerified: Boolean(this.phoneVerified),
    profilePhoto: this.profilePhoto || null,
    createdAt: this.createdAt ? new Date(this.createdAt).getTime() : Date.now(),
  };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
