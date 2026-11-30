// seed.js — empties both collections and inserts sample data. Safe to run again and again.
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.init(), Book.init()]); // make sure the unique indexes exist

  await Promise.all([Book.deleteMany({}), Author.deleteMany({})]);

  const [herbert, tolkien, hawking, harari, rothfuss] = await Author.create([
    { name: 'Frank Herbert', born: 1920 },
    { name: 'J.R.R. Tolkien', born: 1892 },
    { name: 'Stephen Hawking', born: 1942 },
    { name: 'Yuval Noah Harari', born: 1976 },
    { name: 'Patrick Rothfuss', born: 1973 },
  ]);

  await Book.create([
    { title: 'Dune', author: herbert._id, year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'space'] },
    { title: 'Dune Messiah', author: herbert._id, year: 1969, genre: 'fiction', read: false },
    { title: 'The Hobbit', author: tolkien._id, year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['classic', 'adventure'] },
    { title: 'The Fellowship of the Ring', author: tolkien._id, year: 1954, genre: 'fantasy', read: true },
    { title: 'A Brief History of Time', author: hawking._id, year: 1988, genre: 'science', read: false, tags: ['physics'] },
    { title: 'The Universe in a Nutshell', author: hawking._id, year: 2001, genre: 'science', read: true, rating: 3 },
    { title: 'Sapiens', author: harari._id, year: 2011, genre: 'history', read: true, rating: 4, tags: ['humanity'] },
    { title: 'The Name of the Wind', author: rothfuss._id, year: 2007, genre: 'fantasy', read: false },
  ]);

  console.log(`Seeded ${await Author.countDocuments()} authors and ${await Book.countDocuments()} books`);
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect(); // always disconnect so the script ends
}
