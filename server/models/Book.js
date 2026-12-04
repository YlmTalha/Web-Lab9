// models/Book.js — the Book resource (author is referenced, tags are embedded)
import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
const currentYear = () => new Date().getFullYear();

const bookSchema = new mongoose.Schema(
  {
    // The user who owns the book; always set by the server from the token, never from the body
    // (Kitabın sahibi; her zaman server tarafından token'dan alınır, asla gövdeden değil)
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'owner is required'],
    },
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minLength: [1, 'title must be 1 to 100 characters'],
      maxLength: [100, 'title must be 1 to 100 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [1000, 'year must be between 1000 and the current year'],
      validate: {
        validator: (v) => Number.isInteger(v) && v <= currentYear(),
        message: 'year must be an integer between 1000 and the current year',
      },
    },
    genre: {
      type: String,
      enum: { values: GENRES, message: `genre must be one of: ${GENRES.join(', ')}` },
      default: 'other',
    },
    read: { type: Boolean, default: false },
    rating: {
      type: Number,
      default: null,
      min: [1, 'rating must be an integer from 1 to 5, or null'],
      max: [5, 'rating must be an integer from 1 to 5, or null'],
      validate: [
        {
          validator: (v) => v === null || Number.isInteger(v),
          message: 'rating must be an integer from 1 to 5, or null',
        },
        {
          // custom rule: a rating is only allowed when the book is read
          validator: function (v) {
            return v === null || this.read === true;
          },
          message: 'rating is only allowed when read is true',
        },
      ],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minLength: [1, 'each tag must be 1 to 20 characters'],
          maxLength: [20, 'each tag must be 1 to 20 characters'],
        },
      ],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 5,
        message: 'a book can have at most 5 tags',
      },
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  }
);

// Unique per owner: the same title (case-insensitive, via collation) + author may exist for two
// different users, but not twice for the same user. The 409 comes from this index (code 11000).
// (Sahip başına benzersiz: aynı başlık + yazar iki farklı kullanıcıda olabilir, aynı kullanıcıda iki kez olamaz.)
bookSchema.index({ owner: 1, title: 1, author: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export default mongoose.model('Book', bookSchema);
