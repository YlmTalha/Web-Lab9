// server.js — Reading List REST API (Express 5 + MongoDB/Mongoose, ES modules)
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book, { GENRES } from './models/Book.js';
import { requestLogger } from './middleware/logger.js';

// Configuration comes from environment variables, with safe defaults
const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const JWT_SECRET = process.env.JWT_SECRET;

// The token secret must exist and be long enough, otherwise tokens could be guessed or forged.
// Checked before anything else, so the server never starts without it.
// (Token anahtarı olmalı ve yeterince uzun olmalı; yoksa token'lar tahmin edilebilir/sahtesi üretilebilir.
//  Her şeyden önce kontrol edilir, böylece server onsuz hiç başlamaz.)
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env (see .env.example).');
  process.exit(1);
}

const app = express();

// Request logger: first, so it also measures requests that fail later (ilk sırada; sonradan hata veren istekleri de ölçer)
app.use(requestLogger);

// CORS: only the client's exact origin; expose the headers the client must read
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));

// Parse JSON bodies — must be registered BEFORE the routes
app.use(express.json());

/* ---------- helpers ---------- */

// Fields a client may send; everything else (including id) is ignored
const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
const AUTHOR_FIELDS = ['name', 'born'];
const pick = (body, fields) =>
  Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// A malformed id is a 400 (returns false); a valid id that matches nothing is a 404 later
function checkId(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    res.status(400).json({ error: `Invalid id "${req.params.id}": must be a 24-character hex ObjectId` });
    return false;
  }
  return true;
}

// Translates database errors in ONE place. Returns true when a response was sent.
function sendDbError(err, res) {
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) =>
      e.name === 'CastError' ? `${e.path} has an invalid value` : e.message
    );
    res.status(400).json({ error: 'Validation failed', details });
    return true;
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: `${err.path} has an invalid value` });
    return true;
  }
  if (err?.code === 11000) {
    res.status(409).json({ error: 'A record with the same unique fields already exists', details: [JSON.stringify(err.keyValue)] });
    return true;
  }
  return false; // a real server error: the caller passes it on with next(err)
}

// A book must reference an existing author. Sends 400 and returns false otherwise.
async function checkAuthorExists(authorId, res) {
  if (authorId === undefined) return true; // "required" is checked by the schema
  if (!mongoose.isObjectIdOrHexString(authorId) || !(await Author.exists({ _id: authorId }))) {
    res.status(400).json({ error: `author "${authorId}" is not the id of an existing author` });
    return false;
  }
  return true;
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Validates the query options of GET /api/books and builds the filter
function parseListQuery(query) {
  const allowed = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
  for (const key of allowed) {
    if (Array.isArray(query[key])) return { error: `query parameter "${key}" must not be repeated` };
  }
  const { genre, read, author, tag, q, sort = 'createdAt', order = 'asc', limit = '10', page = '1' } = query;
  const filter = {};

  if (genre !== undefined) {
    if (!GENRES.includes(genre)) return { error: `genre must be one of: ${GENRES.join(', ')}` };
    filter.genre = genre;
  }
  if (read !== undefined) {
    if (read !== 'true' && read !== 'false') return { error: 'read must be true or false' };
    filter.read = read === 'true';
  }
  if (author !== undefined) {
    if (!mongoose.isObjectIdOrHexString(author)) return { error: 'author must be a valid author id' };
    filter.author = author;
  }
  if (tag !== undefined) filter.tags = tag.trim().toLowerCase();
  if (q !== undefined && q.trim() !== '') {
    if (q.length > 100) return { error: 'q must be at most 100 characters' };
    filter.title = { $regex: escapeRegex(q.trim()), $options: 'i' };
  }
  if (!['title', 'year', 'rating', 'createdAt'].includes(sort)) {
    return { error: 'sort must be one of: title, year, rating, createdAt' };
  }
  if (order !== 'asc' && order !== 'desc') return { error: 'order must be asc or desc' };
  if (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 50) {
    return { error: 'limit must be an integer from 1 to 50' };
  }
  if (!/^\d+$/.test(page) || Number(page) < 1) return { error: 'page must be a positive integer' };

  const dir = order === 'desc' ? -1 : 1;
  return {
    filter,
    sort: { [sort]: dir, _id: dir }, // _id as a tie-breaker keeps paging stable
    limit: Number(limit),
    skip: (Number(page) - 1) * Number(limit),
  };
}

/* ---------- authors ---------- */

app.get('/api/authors', async (req, res) => {
  const authors = await Author.find().collation({ locale: 'en', strength: 2 }).sort({ name: 1 });
  res.json(authors);
});

app.get('/api/authors/:id', async (req, res) => {
  if (!checkId(req, res)) return;
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: `Author ${req.params.id} not found` });
  res.json(author);
});

app.post('/api/authors', async (req, res, next) => {
  try {
    const author = await new Author(pick(req.body ?? {}, AUTHOR_FIELDS)).save();
    res.status(201).location(`/api/authors/${author.id}`).json(author);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

app.patch('/api/authors/:id', async (req, res, next) => {
  if (!checkId(req, res)) return;
  if (!isObject(req.body)) return res.status(400).json({ error: 'Request body must be a JSON object' });
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: `Author ${req.params.id} not found` });
    author.set(pick(req.body, AUTHOR_FIELDS)); // find → change → save
    await author.save();
    res.json(author);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

app.delete('/api/authors/:id', async (req, res) => {
  if (!checkId(req, res)) return;
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: `Author ${req.params.id} not found` });
  // Referential integrity: MongoDB does not check this for us
  const bookCount = await Book.countDocuments({ author: author._id });
  if (bookCount > 0) {
    return res.status(409).json({ error: `${author.name} still has ${bookCount} book(s); delete or move them first` });
  }
  await author.deleteOne();
  res.status(204).end();
});

/* ---------- books ---------- */

app.get('/api/books', async (req, res) => {
  const parsed = parseListQuery(req.query);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  // The page and the total count run at the same time
  const [books, total] = await Promise.all([
    Book.find(parsed.filter).sort(parsed.sort).skip(parsed.skip).limit(parsed.limit).populate('author', 'name'),
    Book.countDocuments(parsed.filter),
  ]);
  res.set('X-Total-Count', String(total)).json(books);
});

app.get('/api/books/:id', async (req, res) => {
  if (!checkId(req, res)) return;
  const book = await Book.findById(req.params.id).populate('author', 'name');
  if (!book) return res.status(404).json({ error: `Book ${req.params.id} not found` });
  res.json(book);
});

app.post('/api/books', async (req, res, next) => {
  const data = pick(req.body ?? {}, BOOK_FIELDS);
  try {
    if (!(await checkAuthorExists(data.author, res))) return;
    const book = await new Book(data).save();
    await book.populate('author', 'name');
    res.status(201).location(`/api/books/${book.id}`).json(book);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

// PUT: complete body; optional fields that are omitted go back to their defaults
app.put('/api/books/:id', async (req, res, next) => {
  if (!checkId(req, res)) return;
  if (!isObject(req.body)) return res.status(400).json({ error: 'Request body must be a JSON object' });
  const data = pick(req.body, BOOK_FIELDS);
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: `Book ${req.params.id} not found` });
    if (!(await checkAuthorExists(data.author, res))) return;
    book.set({
      title: data.title,
      author: data.author,
      year: data.year,
      genre: data.genre ?? 'other',
      read: data.read ?? false,
      rating: data.rating ?? null,
      tags: data.tags ?? [],
    });
    await book.save(); // the whole book is validated by Mongoose
    await book.populate('author', 'name');
    res.json(book);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

// PATCH: only the fields sent change; the merged book is validated on save()
app.patch('/api/books/:id', async (req, res, next) => {
  if (!checkId(req, res)) return;
  if (!isObject(req.body)) return res.status(400).json({ error: 'Request body must be a JSON object' });
  const changes = pick(req.body, BOOK_FIELDS);
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: `Book ${req.params.id} not found` });
    if (!(await checkAuthorExists(changes.author, res))) return;
    book.set(changes);
    await book.save();
    await book.populate('author', 'name');
    res.json(book);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

app.delete('/api/books/:id', async (req, res) => {
  if (!checkId(req, res)) return;
  const deleted = await Book.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: `Book ${req.params.id} not found` });
  res.status(204).end();
});

/* ---------- statistics (aggregation pipeline, computed on every request) ---------- */

app.get('/api/stats', async (req, res) => {
  const [totals, genres] = await Promise.all([
    Book.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          read: { $sum: { $cond: ['$read', 1, 0] } },
          averageRating: { $avg: '$rating' }, // $avg ignores null ratings
        },
      },
    ]),
    Book.aggregate([{ $group: { _id: '$genre', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);

  const t = totals[0] ?? { total: 0, read: 0, averageRating: null };
  res.json({
    total: t.total,
    read: t.read,
    unread: t.total - t.read,
    averageRating: t.averageRating === null ? null : Math.round(t.averageRating * 10) / 10,
    byGenre: Object.fromEntries(genres.map((g) => [g._id, g.count])),
  });
});

/* ---------- 404 fallback and error handling ---------- */

// Anything under /api that matched no route (Express 5 style, no '*')
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error-handling middleware (4 parameters) — registered after all routes
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

/* ---------- start: connect first, then listen ---------- */

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.init(), Book.init()]); // unique indexes are ready before requests
  app.listen(PORT, () => {
    console.log(`Reading List API on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
  });
} catch (err) {
  console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${err.message}`);
  console.error('Is the database running? Try: docker compose up -d');
  process.exit(1);
}
