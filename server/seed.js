// seed.js — empties books, authors and users, then inserts sample data. Safe to run again and again.
// (kitapları, yazarları ve kullanıcıları boşaltır, sonra örnek veri ekler. Tekrar tekrar çalıştırılabilir.)
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const SEED_PASSWORD = process.env.SEED_PASSWORD;

// The password comes from the environment, never from the source code
// (Şifre ortam değişkeninden gelir, asla kaynak koddan değil)
if (!SEED_PASSWORD || SEED_PASSWORD.length < 8) {
  console.error('SEED_PASSWORD is missing or shorter than 8 characters. Set it in server/.env.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  // syncIndexes builds the current indexes and drops old ones (güncel index'leri kurar, eskileri siler)
  await Promise.all([Author.syncIndexes(), Book.syncIndexes(), User.syncIndexes()]);
  await Promise.all([Book.deleteMany({}), Author.deleteMany({}), User.deleteMany({})]);

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
  const [ali, ayse] = await User.create([
    { email: 'ali@example.com', passwordHash },
    { email: 'ayse@example.com', passwordHash },
    { email: 'admin@example.com', passwordHash, role: 'admin' },
  ]);

  const [herbert, tolkien, hawking, harari, rothfuss] = await Author.create([
    { name: 'Frank Herbert', born: 1920 },
    { name: 'J.R.R. Tolkien', born: 1892 },
    { name: 'Stephen Hawking', born: 1942 },
    { name: 'Yuval Noah Harari', born: 1976 },
    { name: 'Patrick Rothfuss', born: 1973 },
  ]);

  await Book.create([
    // Ali's books (Ali'nin kitapları)
    { owner: ali._id, title: 'Dune', author: herbert._id, year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'space'] },
    { owner: ali._id, title: 'Dune Messiah', author: herbert._id, year: 1969, genre: 'fiction' },
    { owner: ali._id, title: 'The Hobbit', author: tolkien._id, year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['classic'] },
    { owner: ali._id, title: 'A Brief History of Time', author: hawking._id, year: 1988, genre: 'science', tags: ['physics'] },
    // Ayşe's books — Dune again, allowed because the index is per owner (aynı kitap, sahip başına index olduğu için izinli)
    { owner: ayse._id, title: 'Dune', author: herbert._id, year: 1965, genre: 'fiction', read: true },
    { owner: ayse._id, title: 'Sapiens', author: harari._id, year: 2011, genre: 'history', read: true, rating: 4, tags: ['humanity'] },
    { owner: ayse._id, title: 'The Name of the Wind', author: rothfuss._id, year: 2007, genre: 'fantasy' },
    { owner: ayse._id, title: 'The Universe in a Nutshell', author: hawking._id, year: 2001, genre: 'science', read: true, rating: 3 },
  ]);

  console.log(
    `Seeded ${await User.countDocuments()} users (ali, ayse, admin @example.com), ` +
      `${await Author.countDocuments()} authors and ${await Book.countDocuments()} books`
  );
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect(); // always disconnect so the script ends (script bitsin diye her zaman bağlantıyı kapat)
}
