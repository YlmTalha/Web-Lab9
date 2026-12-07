# Assignment 11 – Reading List with users, JWT and roles

Web Programming – Fall 2026 · Talha Yılmaz (230408032)

The Reading List app is now multi-user. People register and log in, the API recognises them through a JSON Web Token sent in the `Authorization: Bearer` header, every user works only with their own books, and changing or deleting authors is reserved for administrators.

Earlier assignments in this repository: `assignment9-final` (in-memory API) and `assignment10-final` (MongoDB). The commits for this assignment come after `assignment10-final`.

## How to install and run

Requirements: Node.js (current LTS), npm, Docker Desktop.

**1. Database** (repository root)

```bash
docker compose up -d      # MongoDB 8.0.4 on 127.0.0.1:27017
```

**2. Server** (port 3000)

```bash
cd server
cp .env.example .env      # then fill in the values below
npm install
npm run seed              # empties users, authors, books; creates ali, ayse, admin (@example.com) + 8 books
npm run seed-admin        # creates or replaces the administrator from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev               # node --env-file=.env --watch server.js
```

Run `seed-admin` after `seed`, because `seed` recreates `admin@example.com` with `SEED_PASSWORD`.

| Variable | Default / example | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |
| `JWT_SECRET` | – (required) | Signs the tokens; **at least 32 characters**, otherwise the server exits before listening. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `1h` | Token lifetime (`15m`, `10s`, …) |
| `SEED_PASSWORD` | – | Password of every account created by `npm run seed` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | – | Administrator created by `npm run seed-admin` |

No password or secret is in the source code; `.env` is in `.gitignore`.

**3. Client** (port 5173)

```bash
cd client
cp .env.example .env      # VITE_API_URL=http://localhost:3000
npm install
npm run dev
```

Open http://localhost:5173 and sign in as `ali@example.com` / `ayse@example.com` (password = `SEED_PASSWORD`) or as the administrator.

## File organization

```
├─ compose.yaml
├─ server/
│  ├─ models/
│  │  ├─ User.js           email (unique, lower case), passwordHash (select: false), role (user | admin)
│  │  ├─ Book.js           + owner (ref User); unique index (owner, title, author)
│  │  ├─ Author.js
│  │  └─ toJSON.js         shared transform: _id → id, removes __v and passwordHash
│  ├─ middleware/
│  │  ├─ logger.js         requestLogger
│  │  ├─ validateId.js     validateId
│  │  └─ auth.js           signToken, requireAuth, requireRole
│  ├─ server.js            routes, error translation, 404 fallback, error middleware
│  ├─ seed.js              npm run seed
│  ├─ seed-admin.js        npm run seed-admin
│  └─ .env.example
├─ client/src/
│  ├─ api/request.js       adds the Bearer token, calls the unauthorized handler on a 401
│  ├─ api/auth.js          register, login, getMe
│  ├─ api/books.js, api/authors.js
│  ├─ AuthContext.jsx      user, token, login, register, logout (session in localStorage)
│  ├─ ProtectedRoute.jsx   redirects to /login and back to the requested page
│  ├─ pages/LoginPage.jsx  sign in / create account
│  ├─ pages/BooksPage.jsx  the list, signed-in user, log out, admin-only author buttons
│  └─ components/
└─ docs/a11-evidence.sh    runs the evidence requests → docs/evidence-a11.md
```

## Middleware order

| # | Middleware | Why here |
|---|---|---|
| 1 | `requestLogger` | First, so every request is measured, also the ones that fail later. Logs only method, URL, status and time — never the body or the `Authorization` header. |
| 2 | `cors({ origin: CLIENT_ORIGIN })` | Before authentication, so the browser's `OPTIONS` preflight (which never carries a token) gets its CORS answer instead of a 401. |
| 3 | `express.json()` | Before the routes that read `req.body`. |
| 4 | `POST /api/auth/register`, `POST /api/auth/login` | Public routes, registered before the protection line. |
| 5 | `app.use(['/api/me', '/api/books', '/api/authors', '/api/stats'], requireAuth)` | Protects whole path prefixes, so a route added later under them is protected automatically. |
| 6 | `requireRole('admin')` | Route level, on `PATCH`/`DELETE /api/authors/:id`; runs after `requireAuth` because it needs `req.user`. |
| 7 | `validateId` | Route level, on every route with `:id`: a malformed id is a 400 before the database is asked. |
| 8 | 404 fallback for `/api` | After all routes, so only unmatched paths reach it. |
| 9 | Error middleware (4 parameters) | Last: malformed JSON → 400, everything else → 500 without details. |

## Authorization rules

| Route | Rule | Failure |
|---|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Public | 400, 409 / 400, 401 |
| `GET /api/me` | Authenticated | 401 |
| `/api/books…` | Authenticated, owner only — every query contains `owner: req.user._id` | 404 (another user's book looks exactly like a missing one) |
| `GET /api/stats` | Authenticated, only the caller's books (`$match` on the owner) | 401 |
| `GET/POST /api/authors` | Authenticated | 401 |
| `PATCH/DELETE /api/authors/:id` | Administrator only | 403 |

The owner of a book is always taken from the token; an `owner` in a request body is ignored (request 14).

## Testing evidence

Produced with `bash docs/a11-evidence.sh` against a freshly seeded database. Passwords in the printed commands are replaced by `<SEED_PASSWORD>` / `<ADMIN_PASSWORD>` and tokens in headers by `<token>`; `Date`, `Connection`, `X-Powered-By`, `ETag` and `Vary` headers are removed.

**How the special tokens were produced**

- *Tampered token (request 11):* the script decodes the payload of Ali's real token, changes `"role": "user"` to `"admin"`, encodes it again and keeps the **old signature**. The signature no longer matches the payload, so `jwt.verify` throws `JsonWebTokenError` (invalid signature) → 401.
- *Expired token (request 12):* the script signs a token with the real `JWT_SECRET` but with `exp` one minute in the past. `jwt.verify` throws `TokenExpiredError` → 401. (Another way is `JWT_EXPIRES_IN=5s` and waiting.)

**1. Register (201) — the response contains no hash**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"student1796639177@example.com","password":"<SEED_PASSWORD>"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 165

{"email":"student1796639177@example.com","role":"user","createdAt":"2026-12-07T10:26:17.324Z","updatedAt":"2026-12-07T10:26:17.324Z","id":"6b1689c9afe0787e13a7c3b6"}

```

**2. Register with an extra "role": "admin" — still a normal user (201)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"sneaky1796639177@example.com","password":"<SEED_PASSWORD>","role":"admin"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 164

{"email":"sneaky1796639177@example.com","role":"user","createdAt":"2026-12-07T10:26:17.557Z","updatedAt":"2026-12-07T10:26:17.557Z","id":"6b1689c9afe0787e13a7c3b7"}

```

**3. Duplicate e-mail (409, from the unique index)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"ALI@example.com","password":"<SEED_PASSWORD>"}'
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 104

{"error":"A record with the same unique fields already exists","details":["duplicate value for: email"]}

```

**4. Invalid e-mail (400)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"<SEED_PASSWORD>"}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 80

{"error":"Validation failed","details":["email must be a valid e-mail address"]}

```

**5. Too-short password (400)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"short@example.com","password":"123"}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 71

{"error":"password must be at least 8 characters and at most 72 bytes"}

```

**6. Login (200)**

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"ali@example.com","password":"<SEED_PASSWORD>"}'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 362

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjE2ODk4ZjhkNWNmMGQ3YzFiN2Y4YjIiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NjYzOTE3OCwiZXhwIjoxNzk2NjQyNzc4fQ.L6K771cq0h4Kd_EgKPOO7phJT82prP_iTskQ59yemQc","user":{"email":"ali@example.com","role":"user","createdAt":"2026-12-07T10:25:19.074Z","updatedAt":"2026-12-07T10:25:19.074Z","id":"6b16898f8d5cf0d7c1b7f8b2"}}

```

**7. Wrong password (401)**

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"ali@example.com","password":"wrong-password"}'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37

{"error":"Invalid email or password"}

```

**8. Unknown e-mail (401) — looks exactly like 7**

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password"}'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37

{"error":"Invalid email or password"}

```

**9. GET /api/me with a token (200)**

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer <token>'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 151

{"email":"ali@example.com","role":"user","createdAt":"2026-12-07T10:25:19.074Z","updatedAt":"2026-12-07T10:25:19.074Z","id":"6b16898f8d5cf0d7c1b7f8b2"}

```

**10. GET /api/me without a token (401)**

```
$ curl --include http://localhost:3000/api/me
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35

{"error":"Authentication required"}

```

**11. Tampered token — role changed to admin, signature unchanged (401)**

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer <token>'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Invalid or expired token"}

```

**12. Expired token (401)**

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer <token>'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Invalid or expired token"}

```

**13. Ali asks for one of Ayşe's books (404, same as a missing book)**

```
$ curl --include http://localhost:3000/api/books/6b16898f8d5cf0d7c1b7f8be -H 'Authorization: Bearer <token>'
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 26

{"error":"Book not found"}

```

**14. Ali creates a book with "owner": Ayşe's id — the owner is still Ali (201)**

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d '{"title":"Owner Test","author":"6b16898f8d5cf0d7c1b7f8b5","year":2020,"owner":"6b16898f8d5cf0d7c1b7f8b3"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b1689cbafe0787e13a7c3ba
Content-Type: application/json; charset=utf-8
Content-Length: 298

{"owner":"6b16898f8d5cf0d7c1b7f8b2","title":"Owner Test","author":{"name":"Frank Herbert","id":"6b16898f8d5cf0d7c1b7f8b5"},"year":2020,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T10:26:19.705Z","updatedAt":"2026-12-07T10:26:19.705Z","id":"6b1689cbafe0787e13a7c3ba"}

```

**15. A normal user deletes an author (403)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b16898f8d5cf0d7c1b7f8b5 -H 'Authorization: Bearer <token>'
HTTP/1.1 403 Forbidden
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 43

{"error":"Only admin accounts may do this"}

```

**16. The administrator deletes an author who still has books (409)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b16898f8d5cf0d7c1b7f8b5 -H 'Authorization: Bearer <token>'
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 72

{"error":"Frank Herbert still has 4 book(s); delete or move them first"}

```

**17. The administrator deletes an author without books (204)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b1689cbafe0787e13a7c3bb -H 'Authorization: Bearer <token>'
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location


```

**18. GET /api/stats for Ali (200)**

```
$ curl --include http://localhost:3000/api/stats -H 'Authorization: Bearer <token>'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 109

{"total":5,"read":2,"unread":3,"averageRating":4.5,"byGenre":{"fantasy":1,"fiction":2,"other":1,"science":1}}

```

**19. GET /api/stats for Ayşe (200) — different numbers**

```
$ curl --include http://localhost:3000/api/stats -H 'Authorization: Bearer <token>'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 111

{"total":4,"read":3,"unread":1,"averageRating":3.5,"byGenre":{"fantasy":1,"fiction":1,"history":1,"science":1}}

```

**20. Preflight for a request with an Authorization header (204)**

```
$ curl --include -X OPTIONS http://localhost:3000/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Length: 0


```

### mongosh (inside the container)

```
$ docker compose exec mongo mongosh readinglist --quiet --eval "db.users.findOne()"
{
  _id: ObjectId('6b16898f8d5cf0d7c1b7f8b3'),
  email: 'ayse@example.com',
  passwordHash: '$2b$12$jdK3W5H3yGQNr.VfZjQnDu28ZrHLoXZCrbMhCMvkvl2fJ4BwyRPPu',
  role: 'user',
  createdAt: ISODate('2026-12-07T10:25:19.074Z'),
  updatedAt: ISODate('2026-12-07T10:25:19.074Z'),
  __v: 0
}

$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
{
  _id: ObjectId('6b16898f8d5cf0d7c1b7f8bb'),
  owner: ObjectId('6b16898f8d5cf0d7c1b7f8b2'),
  title: 'Dune Messiah',
  author: ObjectId('6b16898f8d5cf0d7c1b7f8b5'),
  year: 1969,
  genre: 'fiction',
  read: false,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-12-07T10:25:19.088Z'),
  updatedAt: ISODate('2026-12-07T10:25:19.088Z'),
  __v: 0
}
```

**What the mongosh output shows**

- `db.users.findOne()`: a user stores `email`, `passwordHash` (a bcrypt hash starting with `$2b$12$` = algorithm 2b, cost 12, then the salt and the hash), `role` and the timestamps. **No password is stored**, and the hash never appears in any API response above.
- `db.books.findOne()`: the book stores `owner` and `author` as **ObjectIds** (references). The API shows the author populated as `{ id, name }` and the owner as an id string.

### Preflight in the browser

After signing in, the client calls `GET /api/books` with an `Authorization: Bearer …` header. That header is not a "simple" header, so the Network tab first shows an **OPTIONS** request to `http://localhost:3000/api/books?...` with status **204**. Its response headers are `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE` and `Access-Control-Allow-Headers: authorization` — the last one is what allows the token header. Then the real `GET` follows with status 200 and `X-Total-Count` (readable because it is listed in `Access-Control-Expose-Headers`). Request 20 above shows the same preflight with curl.

## Reasoning questions

**1. Order (experiment).** I ran a copy of the server with `cors` registered after `requireAuth` (on port 3001) and opened the client against it. The browser was still signed in, so the page immediately sent its three requests — and the server log shows that the first thing to fail was the **preflight**: `OPTIONS /api/books`, `OPTIONS /api/stats` and `OPTIONS /api/authors` all answered **401**. A preflight never carries the `Authorization` header, so `requireAuth` rejected it before `cors` could answer, and the 401 had no `Access-Control-Allow-*` headers. The browser console therefore reported the requests as blocked by CORS policy and the real `GET` requests were never sent. With `cors` first, the preflight gets its 204 and only the real request is checked for a token.

**2. Hashing.** SHA-256 is designed to be fast, so an attacker with a stolen database can try billions of guesses per second; bcrypt is deliberately slow, adds a random salt to every hash and has a cost factor that can be raised later. On my computer hashing took **62 ms at cost 10, 254 ms at cost 12 and 933 ms at cost 14** — every +1 doubles the work. For an attacker cost 14 means about 15× fewer guesses per second than cost 10; for my login route it means every login waits almost a second. I chose 12 (~250 ms, as the log shows for each login) as a balance.

**3. Tampering (experiment).** I changed the role in the payload of a valid token to `admin` without changing the signature and sent it (request 11): the API answered **401 "Invalid or expired token"**. The signature is an HMAC of the header and payload with the secret, so any change to the payload makes it wrong and `jwt.verify` rejects the token. `jwt.decode` would have returned `{ role: "admin" }` without checking anything, because it only base64-decodes the payload — anybody can create such a token, so it must never be used to decide who someone is.

**4. Status codes.** **401:** `GET /api/me` without a token (request 10) — we do not know who the caller is; 403 would claim we know them but refuse, and 404 would hide that a login is needed. **403:** Ali deleting an author (request 15) — we know he is a normal user and the rule forbids it; 401 would wrongly suggest that logging in again helps, and 404 would be false because the author exists. **404:** Ali asking for Ayşe's book (request 13) — to Ali that book does not exist; 403 would confirm that a book with this id exists and belongs to someone else.

**5. Login messages (experiment).** A wrong password and an unknown e-mail give the same status (401), the same body (`Invalid email or password`) and the same `WWW-Authenticate: Bearer` header (requests 7 and 8). Repeated several times they also took the same time — for example **214.8 ms and 214.5 ms** in the server log — because for an unknown e-mail the server still runs one bcrypt comparison against a dummy hash. What can still leak which e-mails exist is the **registration** route: registering an existing e-mail answers 409 (request 3). Rate limiting or a "check your e-mail" flow would be needed to hide that too.

**6. Logout (experiment).** I logged in, then logged out in the client and sent the old token with curl to `GET /api/me`: it still answered **200**. Logging out only deletes the token from the browser; the server is stateless and accepts every correctly signed token until it expires. To really invalidate it the server would need state: a deny-list of revoked token ids (`jti`) checked in `requireAuth`, a per-user "token version" stored in the database, or very short-lived access tokens with refresh tokens that can be revoked.

**7. Token storage.** The client keeps the token in `localStorage` (only `{ token, user }`, never the password). Any JavaScript running on the page can read it, so an **XSS** attack could steal it; that is why the client never inserts user text as HTML. In an `httpOnly` cookie JavaScript could not read the token at all, but the browser would send the cookie automatically with every request, which brings a new problem: **CSRF** (another site making requests with the user's cookie), so `SameSite` settings or CSRF tokens would be needed — and CORS would need `credentials: true`.

## Self-study notes

- **bcrypt and 72 bytes:** bcrypt only uses the first 72 bytes of its input; anything after that is silently ignored, so two long passwords with the same beginning would be equal. I reject passwords with `Buffer.byteLength(password, 'utf8') > 72` — bytes, not characters, because a Turkish letter like "ş" takes 2 bytes.
- **Removing the timing difference:** at start-up the server hashes a random UUID once (`DUMMY_HASH`). When the e-mail is unknown, login compares the password against this hash, so both failure cases do exactly one bcrypt comparison (request 7 vs 8, ~214 ms each).
- **A strong secret:** `crypto.randomBytes(32).toString('hex')` gives 64 hex characters from a cryptographically secure source. The server refuses to start with a secret shorter than 32 characters.
- **`jwt.verify` options and errors:** `algorithms: ['HS256']` pins the algorithm, so a token claiming `alg: none` or another algorithm is rejected. `TokenExpiredError` (expired), `NotBeforeError` and `JsonWebTokenError` (bad signature, malformed) all extend `JsonWebTokenError`; `requireAuth` turns those into a 401 and passes any other error to the error middleware.
- **`WWW-Authenticate`:** RFC 9110 says a 401 response must include it to tell the client which authentication scheme to use; here `Bearer`. A 403 does not need it, because authenticating again would not help.
- **Producing an expired token:** sign with `exp` in the past (what the evidence script does) or set `JWT_EXPIRES_IN=5s`, wait and send the token.
- **Refresh tokens (explained, not implemented):** a short-lived access token (minutes) is used for API calls, and a long-lived refresh token, stored server-side so it can be revoked, is exchanged for new access tokens. Stolen access tokens are only useful for a short time, and logging out can revoke the refresh token.

## Challenges

- The old unique index `(title, author)` from Assignment 10 was still in the database and blocked the same book for two users. Mongoose does not drop old indexes on its own, so the server and the seed call `Book.syncIndexes()`.
- `npm run seed` also recreates the admin with `SEED_PASSWORD`, so `seed-admin` has to run after it — otherwise the admin login failed with 401 in my first evidence run.
- Making sure the token is in the request helper before the first request of a reloaded page: the `AuthContext` state initializer reads `localStorage` and calls `setAuthToken` before the first render.
- Logging out automatically when a token expires, but not when a login with a wrong password returns 401: the request helper only calls the unauthorized handler when a token was actually sent.
