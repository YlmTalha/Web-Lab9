// models/Author.js — the Author resource
import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

const currentYear = () => new Date().getFullYear();

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minLength: [1, 'name must be 1 to 100 characters'],
      maxLength: [100, 'name must be 1 to 100 characters'],
    },
    born: {
      type: Number,
      min: [1000, 'born must be between 1000 and the current year'],
      validate: {
        validator: (v) => v === undefined || v === null || (Number.isInteger(v) && v <= currentYear()),
        message: 'born must be an integer between 1000 and the current year',
      },
    },
  },
  {
    timestamps: true, // createdAt and updatedAt
    strict: true, // unknown fields in a body are ignored
    toJSON: { transform: toJSONTransform },
  }
);

// No two authors with the same name (case-insensitive thanks to the collation)
authorSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export default mongoose.model('Author', authorSchema);
