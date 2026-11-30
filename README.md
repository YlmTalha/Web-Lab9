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

Generated with `bash docs/curl-evidence.sh` (server running, database freshly seeded). Headers such as `Date`, `Connection` and `X-Powered-By` were removed to keep the output short.

**1. Stats before any change (200)**

```
$ curl --include http://localhost:3000/api/stats
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 109

{"total":8,"read":5,"unread":3,"averageRating":4,"byGenre":{"fantasy":3,"fiction":2,"history":1,"science":2}}

```

**2. List with three query parameters, X-Total-Count header (200)**

```
$ curl --include http://localhost:3000/api/books?genre=fantasy&sort=year&order=desc
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 3
Content-Type: application/json; charset=utf-8
Content-Length: 846

[{"title":"The Name of the Wind","author":{"name":"Patrick Rothfuss","id":"6b0dd229bcba79f692352855"},"year":2007,"genre":"fantasy","read":false,"rating":null,"tags":[],"createdAt":"2026-11-30T19:44:41.354Z","updatedAt":"2026-11-30T19:44:41.354Z","id":"6b0dd229bcba79f69235285d"},{"title":"The Fellowship of the Ring","author":{"name":"J.R.R. Tolkien","id":"6b0dd229bcba79f692352852"},"year":1954,"genre":"fantasy","read":true,"rating":null,"tags":[],"createdAt":"2026-11-30T19:44:41.354Z","updatedAt":"2026-11-30T19:44:41.354Z","id":"6b0dd229bcba79f692352859"},{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b0dd229bcba79f692352852"},"year":1937,"genre":"fantasy","read":true,"rating":4,"tags":["classic","adventure"],"createdAt":"2026-11-30T19:44:41.354Z","updatedAt":"2026-11-30T19:44:41.354Z","id":"6b0dd229bcba79f692352858"}]

```

**3. One book with the populated author (200)**

```
$ curl --include http://localhost:3000/api/books/6b0dd229bcba79f692352856
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 272

{"title":"Dune","author":{"name":"Frank Herbert","id":"6b0dd229bcba79f692352851"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["classic","space"],"createdAt":"2026-11-30T19:44:41.354Z","updatedAt":"2026-11-30T19:44:41.354Z","id":"6b0dd229bcba79f692352856"}

```

**4. Create a book (201 + Location)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"The Silmarillion","author":"6b0dd229bcba79f692352852","year":1977,"genre":"fantasy","tags":["Myth"," Elves "]}
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b0dd22b2f4eea1f9abfe6e1
Content-Type: application/json; charset=utf-8
Content-Length: 286

{"title":"The Silmarillion","author":{"name":"J.R.R. Tolkien","id":"6b0dd229bcba79f692352852"},"year":1977,"genre":"fantasy","read":false,"rating":null,"tags":["myth","elves"],"createdAt":"2026-11-30T19:44:43.885Z","updatedAt":"2026-11-30T19:44:43.885Z","id":"6b0dd22b2f4eea1f9abfe6e1"}

```

**5. Invalid body with details (400)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"","author":"6b0dd229bcba79f692352852","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 233

{"error":"Validation failed","details":["title is required","year must be an integer between 1000 and the current year","genre must be one of: fiction, non-fiction, science, history, fantasy, other","a book can have at most 5 tags"]}

```

**6. Rating for a book that is not read (400)**

```
$ curl --include -X PATCH http://localhost:3000/api/books/6b0dd22b2f4eea1f9abfe6e1 -H Content-Type: application/json -d {"rating":5}
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 84

{"error":"Validation failed","details":["rating is only allowed when read is true"]}

```

**7. Malformed id (400)**

```
$ curl --include http://localhost:3000/api/books/123
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 67

{"error":"Invalid id \"123\": must be a 24-character hex ObjectId"}

```

**8. Well-formed id that does not exist (404)**

```
$ curl --include http://localhost:3000/api/books/64b000000000000000000000
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 51

{"error":"Book 64b000000000000000000000 not found"}

```

**9. Author id that does not exist (400)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"Ghost Book","author":"64b000000000000000000000","year":2000}
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 83

{"error":"author \"64b000000000000000000000\" is not the id of an existing author"}

```

**10. Duplicate book, title in a different case (409 from the unique index)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"DUNE","author":"6b0dd229bcba79f692352851","year":1965}
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 146

{"error":"A record with the same unique fields already exists","details":["{\"title\":\"2f5143310108\",\"author\":\"6b0dd229bcba79f692352851\"}"]}

```

**11. Delete an author who still has books (409)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b0dd229bcba79f692352851
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 72

{"error":"Frank Herbert still has 2 book(s); delete or move them first"}

```

**12. PATCH: only read and rating change (200)**

```
$ curl --include -X PATCH http://localhost:3000/api/books/6b0dd22b2f4eea1f9abfe6e1 -H Content-Type: application/json -d {"read":true,"rating":4}
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 282

{"title":"The Silmarillion","author":{"name":"J.R.R. Tolkien","id":"6b0dd229bcba79f692352852"},"year":1977,"genre":"fantasy","read":true,"rating":4,"tags":["myth","elves"],"createdAt":"2026-11-30T19:44:43.885Z","updatedAt":"2026-11-30T19:44:43.984Z","id":"6b0dd22b2f4eea1f9abfe6e1"}

```

**13. Stats after the changes (200)**

```
$ curl --include http://localhost:3000/api/stats
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 109

{"total":9,"read":6,"unread":3,"averageRating":4,"byGenre":{"fantasy":4,"fiction":2,"history":1,"science":2}}

```

**14. Delete a book (204)**

```
$ curl --include -X DELETE http://localhost:3000/api/books/6b0dd22b2f4eea1f9abfe6e1
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location


```

**15. Same delete repeated (404)**

```
$ curl --include -X DELETE http://localhost:3000/api/books/6b0dd22b2f4eea1f9abfe6e1
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 51

{"error":"Book 6b0dd22b2f4eea1f9abfe6e1 not found"}

```

### mongosh (inside the container)

```
$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
{
  _id: ObjectId('6b0dd229bcba79f692352859'),
  title: 'The Fellowship of the Ring',
  author: ObjectId('6b0dd229bcba79f692352852'),
  year: 1954,
  genre: 'fantasy',
  read: true,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-11-30T19:44:41.354Z'),
  updatedAt: ISODate('2026-11-30T19:44:41.354Z'),
  __v: 0
}

$ docker compose exec mongo mongosh readinglist --quiet --eval "db.authors.findOne()"
{
  _id: ObjectId('6b0dd229bcba79f692352851'),
  name: 'Frank Herbert',
  born: 1920,
  createdAt: ISODate('2026-11-30T19:44:41.349Z'),
  updatedAt: ISODate('2026-11-30T19:44:41.349Z'),
  __v: 0
}

$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.getIndexes()"
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
```

**What the mongosh output shows**

- `db.books.findOne()`: in the database the book stores only the author's **ObjectId** (`author: ObjectId('...')`), not the name. The API turns it into `{ "id", "name" }` with `populate`. The document also has `_id`, `__v`, `createdAt` and `updatedAt`; the toJSON transform hides `_id`/`__v` and exposes `id`.
- `db.authors.findOne()`: an author document with `name`, `born` and the timestamps.
- `db.books.getIndexes()`: besides `_id_` there is `title_1_author_1` with `unique: true` and a collation with `strength: 2`, which makes the title comparison case-insensitive. This index is what produces the 409 in request 10.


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
