// models/User.js — the User resource (kullanıcı kaynağı)
import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const ROLES = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true, // stored in lower case, so the comparison is case-insensitive (küçük harfle saklanır)
      maxLength: [254, 'email must be at most 254 characters'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email must be a valid e-mail address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // not loaded unless a query asks for it with .select('+passwordHash') (istenmedikçe yüklenmez)
    },
    role: {
      type: String,
      enum: { values: ROLES, message: 'role must be user or admin' },
      default: 'user',
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  }
);

// The 409 for a duplicate e-mail comes from this unique index (code 11000)
// (Aynı e-posta için 409 bu unique index'ten gelir — kod 11000)
userSchema.index({ email: 1 }, { unique: true });

export default mongoose.model('User', userSchema);
