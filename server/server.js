// server.js — Reading List REST API (Express 5 + MongoDB/Mongoose, ES modules)
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import Author from './models/Author.js';
import Book, { GENRES } from './models/Book.js';
import User from './models/User.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';
import { signToken, requireAuth, requireRole } from './middleware/auth.js';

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
    // keyValue shows the collation key, not the text, so name the fields from keyPattern instead
    // (keyValue metni değil collation anahtarını gösterir; bu yüzden alanları keyPattern'den adlandırıyoruz)
    const fields = Object.keys(err.keyPattern ?? {}).join(' + ');
    res.status(409).json({ error: 'A record with the same unique fields already exists', details: [`duplicate value for: ${fields}`] });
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

/* ---------- authentication (public routes) ---------- */

const BCRYPT_COST = 12; // cost factor: each +1 doubles the work (maliyet: her +1 işi iki katına çıkarır)

// A hash of a random password, compared when the e-mail is unknown, so an unknown e-mail
// takes as long as a wrong password and the timing does not reveal which e-mails exist.
// (Bilinmeyen e-postada karşılaştırılan sahte hash; böylece yanıt süresi hangi e-postaların kayıtlı
//  olduğunu ele vermez.)
const DUMMY_HASH = await bcrypt.hash(crypto.randomUUID(), BCRYPT_COST);

// Checks the two credential fields; returns an error message or null (iki alanı kontrol eder)
function checkCredentials(body, { forRegister }) {
  if (!isObject(body) || typeof body.email !== 'string' || typeof body.password !== 'string') {
    return 'email and password are required and must be strings';
  }
  if (forRegister) {
    // bcrypt only uses the first 72 BYTES; a longer password would be silently cut
    // (bcrypt sadece ilk 72 BAYTI kullanır; daha uzun şifre sessizce kesilirdi)
    if (body.password.length < 8 || Buffer.byteLength(body.password, 'utf8') > 72) {
      return 'password must be at least 8 characters and at most 72 bytes';
    }
  }
  return null;
}

// POST /api/auth/register — creates a normal user. Any "role" in the body is ignored.
// (normal bir kullanıcı oluşturur; gövdedeki "role" yok sayılır)
app.post('/api/auth/register', async (req, res, next) => {
  const problem = checkCredentials(req.body, { forRegister: true });
  if (problem) return res.status(400).json({ error: problem });
  try {
    const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_COST);
    // Only email and passwordHash are passed: role always gets its default "user"
    // (Sadece email ve passwordHash veriliyor: role her zaman varsayılan "user" olur)
    const user = await new User({ email: req.body.email, passwordHash }).save();
    res.status(201).location('/api/me').json(user); // toJSON removes the hash (toJSON hash'i siler)
  } catch (err) {
    if (!sendDbError(err, res)) next(err); // duplicate e-mail → 11000 → 409
  }
});

// POST /api/auth/login — checks the credentials and returns { token, user }
// (bilgileri kontrol eder ve { token, user } döner)
app.post('/api/auth/login', async (req, res) => {
  const problem = checkCredentials(req.body, { forRegister: false });
  if (problem) return res.status(400).json({ error: problem });

  const user = await User.findOne({ email: req.body.email.trim().toLowerCase() }).select('+passwordHash');
  // Always run one bcrypt comparison, with the dummy hash when the user does not exist
  // (Kullanıcı yoksa sahte hash ile de olsa her zaman bir bcrypt karşılaştırması yapılır)
  const ok = await bcrypt.compare(req.body.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    // Same status, same message and same header for an unknown e-mail and a wrong password
    // (Bilinmeyen e-posta ve yanlış şifre için aynı kod, aynı mesaj, aynı header)
    res.set('WWW-Authenticate', 'Bearer');
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.json({ token: signToken(user), user });
});

/* ---------- everything below needs a valid token ---------- */

// requireAuth is applied to path prefixes, so a route added later under these paths is protected
// automatically. Public routes (register, login) are registered above this line.
// (requireAuth yol önekleriyle uygulanır; bu yollara sonradan eklenen bir route da otomatik korunur.
//  Herkese açık route'lar bu satırın üstünde.)
app.use(['/api/me', '/api/books', '/api/authors', '/api/stats'], requireAuth);

// GET /api/me — the user the token belongs to (token'ın ait olduğu kullanıcı)
app.get('/api/me', (req, res) => {
  res.json(req.user);
});

/* ---------- authors ---------- */

app.get('/api/authors', async (req, res) => {
  const authors = await Author.find().collation({ locale: 'en', strength: 2 }).sort({ name: 1 });
  res.json(authors);
});

app.get('/api/authors/:id', validateId, async (req, res) => {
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

// Changing and deleting authors is for administrators only (yazar düzenleme/silme sadece yöneticiler için)
app.patch('/api/authors/:id', requireRole('admin'), validateId, async (req, res, next) => {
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

app.delete('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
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

// Every book query includes the owner, so a user only ever sees their own books
// (Her kitap sorgusu sahibi içerir; böylece kullanıcı sadece kendi kitaplarını görür)
const ownBook = (req) => ({ _id: req.params.id, owner: req.user._id });
const NOT_FOUND_BOOK = { error: 'Book not found' }; // same answer for "missing" and "someone else's" (yok ve başkasının için aynı cevap)

app.get('/api/books', async (req, res) => {
  const parsed = parseListQuery(req.query);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  parsed.filter.owner = req.user._id; // only my books (sadece benim kitaplarım)

  // The page and the total count run at the same time
  const [books, total] = await Promise.all([
    Book.find(parsed.filter).sort(parsed.sort).skip(parsed.skip).limit(parsed.limit).populate('author', 'name'),
    Book.countDocuments(parsed.filter),
  ]);
  res.set('X-Total-Count', String(total)).json(books);
});

app.get('/api/books/:id', validateId, async (req, res) => {
  const book = await Book.findOne(ownBook(req)).populate('author', 'name');
  if (!book) return res.status(404).json(NOT_FOUND_BOOK);
  res.json(book);
});

app.post('/api/books', async (req, res, next) => {
  const data = pick(req.body ?? {}, BOOK_FIELDS);
  try {
    if (!(await checkAuthorExists(data.author, res))) return;
    // The owner always comes from the token; an "owner" in the body was already dropped by pick()
    // (Sahip her zaman token'dan gelir; gövdedeki "owner" pick() tarafından zaten atıldı)
    const book = await new Book({ ...data, owner: req.user._id }).save();
    await book.populate('author', 'name');
    res.status(201).location(`/api/books/${book.id}`).json(book);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

// PUT: complete body; optional fields that are omitted go back to their defaults
app.put('/api/books/:id', validateId, async (req, res, next) => {
  if (!isObject(req.body)) return res.status(400).json({ error: 'Request body must be a JSON object' });
  const data = pick(req.body, BOOK_FIELDS);
  try {
    const book = await Book.findOne(ownBook(req));
    if (!book) return res.status(404).json(NOT_FOUND_BOOK);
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
app.patch('/api/books/:id', validateId, async (req, res, next) => {
  if (!isObject(req.body)) return res.status(400).json({ error: 'Request body must be a JSON object' });
  const changes = pick(req.body, BOOK_FIELDS);
  try {
    const book = await Book.findOne(ownBook(req));
    if (!book) return res.status(404).json(NOT_FOUND_BOOK);
    if (!(await checkAuthorExists(changes.author, res))) return;
    book.set(changes);
    await book.save();
    await book.populate('author', 'name');
    res.json(book);
  } catch (err) {
    if (!sendDbError(err, res)) next(err);
  }
});

app.delete('/api/books/:id', validateId, async (req, res) => {
  const deleted = await Book.findOneAndDelete(ownBook(req));
  if (!deleted) return res.status(404).json(NOT_FOUND_BOOK);
  res.status(204).end();
});

/* ---------- statistics (aggregation pipeline, computed on every request) ---------- */

// Statistics only from the caller's own books (istatistik sadece çağıranın kendi kitaplarından)
app.get('/api/stats', async (req, res) => {
  const mine = { $match: { owner: req.user._id } };
  const [totals, genres] = await Promise.all([
    Book.aggregate([
      mine,
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          read: { $sum: { $cond: ['$read', 1, 0] } },
          averageRating: { $avg: '$rating' }, // $avg ignores null ratings
        },
      },
    ]),
    Book.aggregate([mine, { $group: { _id: '$genre', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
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
  // syncIndexes also drops the old (title, author) index from Assignment 10, which would block
  // the same book for two users (eski (başlık, yazar) index'ini de siler; o kalsaydı aynı kitap iki kullanıcıda olamazdı)
  await Promise.all([Author.init(), Book.syncIndexes(), User.init()]); // indexes are ready before requests
  app.listen(PORT, () => {
    console.log(`Reading List API on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
  });
} catch (err) {
  console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${err.message}`);
  console.error('Is the database running? Try: docker compose up -d');
  process.exit(1);
}
