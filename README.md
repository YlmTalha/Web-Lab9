# Assignment 10 – Reading List with MongoDB (Express + Mongoose + React)

Web Programming – Fall 2026 · Talha Yılmaz (230408032)

The Reading List app from Assignment 9, now with a real database: books and authors are stored in MongoDB (run locally with Docker Compose) and accessed through Mongoose. Every book references an author (`populate`), and tags are embedded in the book.

Assignment 9 ends at the git tag `assignment9-final`; the commits for this assignment come after it.

## How to install and run

Requirements: Node.js (current LTS), npm, Docker Desktop.

**1. Database** (from the repository root)

```bash
docker compose up -d      # MongoDB 8 on 127.0.0.1:27017, data in the named volume "mongo-data"
docker compose ps         # STATUS should be "Up"
```

> The image is pinned to `mongo:8.0.4`. Newer 8.x images exit at startup on the Linux kernel that Docker Desktop currently uses (6.19+, MongoDB issue SERVER-121912).

**2. Server** (port 3000)

```bash
cd server
cp .env.example .env      # PORT, CLIENT_ORIGIN, MONGODB_URI
npm install
npm run seed              # empties both collections, inserts 5 authors and 8 books
npm run dev               # node --env-file=.env --watch server.js   (or: npm start)
```

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the API listens on |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |

The server connects to MongoDB **before** it listens. If the database is not reachable it prints a clear message and exits with code 1 (after `serverSelectionTimeoutMS: 3000`).

**3. Client** (port 5173)

```bash
cd client
cp .env.example .env      # VITE_API_URL=http://localhost:3000
npm install
npm run dev
```

## File organization

```
├─ compose.yaml            MongoDB service (mongo:8.0.4, 127.0.0.1 only, named volume)
├─ server/
│  ├─ models/
│  │  ├─ Author.js         name (unique, case-insensitive), born
│  │  ├─ Book.js           title, author (ref), year, genre, read, rating, tags; unique (title, author)
│  │  └─ toJSON.js         shared toJSON transform: _id → id, hides __v
│  ├─ server.js            connection, routes, error translation helper, 404 fallback, error middleware
│  ├─ seed.js              npm run seed
│  └─ .env.example
├─ client/src/
│  ├─ api/request.js       shared request helper (errors + details, 204, headers)
│  ├─ api/books.js         book requests, reads X-Total-Count
│  ├─ api/authors.js       author requests
│  ├─ components/          BookControls, BookForm, BookList, AuthorPanel, Pagination, StatsPanel, ErrorMessage
│  └─ App.jsx
├─ docs/curl-evidence.sh   runs the evidence requests and writes docs/evidence.md
└─ README.md
```

## API summary

| Method and path | Success | Errors |
|---|---|---|
| `GET /api/authors` (sorted by name) | 200 | – |
| `GET /api/authors/:id` | 200 | 400, 404 |
| `POST /api/authors` | 201 + `Location` | 400, 409 |
| `PATCH /api/authors/:id` | 200 | 400, 404, 409 |
| `DELETE /api/authors/:id` | 204 | 400, 404, 409 (author still has books) |
| `GET /api/books` (genre, read, author, tag, q, sort, order, limit, page) | 200 + `X-Total-Count` | 400 |
| `GET /api/books/:id` (author populated) | 200 | 400, 404 |
| `POST /api/books` | 201 + `Location` | 400, 409 |
| `PUT /api/books/:id` | 200 | 400, 404, 409 |
| `PATCH /api/books/:id` | 200 | 400, 404, 409 |
| `DELETE /api/books/:id` | 204 | 400, 404 |
| `GET /api/stats` | 200 | – |

Errors always look like `{ "error": "..." }`; a validation failure also has `"details": [ ... ]` with one message per failing field. All database errors go through one helper, `sendDbError()`: `ValidationError` → 400, `CastError` → 400, duplicate key `11000` → 409, anything else → error middleware → 500.

**Sorting by rating:** MongoDB treats `null` as smaller than any number. So with `sort=rating&order=asc` the books without a rating come **first**, and with `order=desc` they come **last**. I kept the database's order instead of re-sorting in JavaScript, because re-sorting would break paging (each page is cut by the database).

## Testing evidence

EVIDENCE_PLACEHOLDER

## Reasoning questions

**1. Persistence (experiment).** Restarting the server changed nothing: the books were still there, because they live in MongoDB, not in the Node process. `docker compose down` + `up -d` also kept the data: the container was removed and recreated, but `/data/db` is the named volume `mongo-data` from `compose.yaml`, which `down` does not delete. `docker compose down -v` also removed the volume, so after `up -d` the database was empty and the list returned `[]` with `X-Total-Count: 0` until I ran the seed again.

**2. unique (experiment).** Creating the same book twice gave a `MongoServerError` with `code: 11000` ("E11000 duplicate key error collection: readinglist.books index: title_1_author_1"). `unique` is not a validator: Mongoose only uses it to build a unique index, and the check is done by MongoDB itself when the document is written. My `sendDbError()` helper looks for `err.code === 11000` and answers 409.

**3. Update validators (experiment).** With `findByIdAndUpdate(id, { year: 3000 })` and no options, the update was saved without any error, so the database contained an invalid book. With `{ runValidators: true }` it failed with a `ValidationError`. Even then update validators only check the fields in the update and `this` is the query, not the document, so a rule that needs two fields (rating only when read is true) does not work. With find → change → `save()` the whole document is validated, so the rating rule works when only `read` or only `rating` is sent.

**4. Not found vs invalid.** A malformed id like `123` cannot be an ObjectId at all; Mongoose would throw a `CastError` when it tries to cast it. My routes check it first with `mongoose.isObjectIdOrHexString` and answer 400. A well-formed id like `64b000000000000000000000` is cast fine, the query just finds nothing and `findById` returns `null`, so the API answers 404.

**5. Embedding vs referencing.** Tags are small, belong only to one book and are always read together with it, so they are embedded. Authors are shared by many books, have their own fields and their own routes, and a name change must appear in every book, so they are referenced. If tags got their own data (a description, a colour, a page listing all tags) I would move them to their own collection and reference them.

**6. Integrity and populate (experiment).** After removing my check and deleting Frank Herbert, `GET /api/books/<Dune id>` returned the book with `"author": null`: the book still stores the old ObjectId, but `populate` finds no author with that id. The client shows "(unknown author)". For a list of ten books, Mongoose sends 2 queries: one for the books, then one `authors.find({ _id: { $in: [...] } })` with all distinct author ids, and puts the results into the books in JavaScript (seen with `mongoose.set('debug', true)`).

**7. Secrets and configuration.** The real connection string is only in `server/.env`, which is in `.gitignore` and never committed. `server/.env.example` is committed with placeholder values, and `server.js`/`seed.js` only contain the local default without a password. A classmate (or a hosted database like Atlas) changes `MONGODB_URI` in their own `.env` (or in the environment), without editing any code.

## Self-study notes

- **Case-insensitive uniqueness:** a unique index with a collation `{ locale: 'en', strength: 2 }` compares strings ignoring case, so "Dune" and "DUNE" by the same author are a duplicate (request 10). I used the same for author names. Tested by posting the same title in upper case and checking `db.books.getIndexes()` for the `collation` field.
- **Statistics with `$group`:** `GET /api/stats` uses two aggregation pipelines (run with `Promise.all`): one `$group` with `$sum`, `$cond` and `$avg` (`$avg` ignores `null` ratings), and one grouping by genre. The database does the counting, so the server does not load every book into memory.
- **`isValidObjectId` vs `isObjectIdOrHexString`:** `isValidObjectId` also returns true for any 12-character string and for numbers, because they can be cast to an ObjectId. `isObjectIdOrHexString` only accepts an ObjectId or a 24-character hex string, which is what a client should send, so I use it for the 400 check.
- **Query logging:** `mongoose.set('debug', true)` prints every command Mongoose sends. It shows that `populate` is a second `find` with `$in`, not a join.
- **`lean()`:** returns plain objects instead of Mongoose documents. They are faster, but `toJSON` (and its transform) is not applied, so `_id` and `__v` would leak to the client. I do not use `lean()` for responses.
- **MongoDB logs:** `docker compose logs mongo --tail 30` shows the server's JSON logs. That is how I found the kernel incompatibility that made the container restart.

## Challenges

- The `mongo:8` container kept restarting on my Mac. The logs showed a known incompatibility with Linux kernel 6.19+, so I pinned the image to `mongo:8.0.4`.
- Getting the rating rule to work for PATCH: it only works with find → change → `save()`, because the validator needs `this.read`.
- `X-Total-Count` could not be read by the browser at first: a cross-origin response only exposes simple headers, so the server lists it in `exposedHeaders` of the `cors` options.
- After deleting the last book on a page the list was empty; the client now goes back one page when a page is empty but the total is not 0.
