**1. Register (201) — the response contains no hash**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"student1796638971@example.com","password":"<SEED_PASSWORD>"}'

```

**2. Register with an extra "role": "admin" — still a normal user (201)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"sneaky1796638971@example.com","password":"<SEED_PASSWORD>","role":"admin"}'

```

**3. Duplicate e-mail (409, from the unique index)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"ALI@example.com","password":"<SEED_PASSWORD>"}'

```

**4. Invalid e-mail (400)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"<SEED_PASSWORD>"}'

```

**5. Too-short password (400)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"short@example.com","password":"123"}'

```

**6. Login (200)**

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"ali@example.com","password":"<SEED_PASSWORD>"}'

```

**7. Wrong password (401)**

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"ali@example.com","password":"wrong-password"}'

```

**8. Unknown e-mail (401) — looks exactly like 7**

```
$ curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password"}'

```

**9. GET /api/me with a token (200)**

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer '

```

**10. GET /api/me without a token (401)**

```
$ curl --include http://localhost:3000/api/me

```

**11. Tampered token — role changed to admin, signature unchanged (401)**

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer '

```

**12. Expired token (401)**

```
$ curl --include http://localhost:3000/api/me -H 'Authorization: Bearer '

```

**13. Ali asks for one of Ayşe's books (404, same as a missing book)**

```
$ curl --include http://localhost:3000/api/books/ -H 'Authorization: Bearer '

```

**14. Ali creates a book with "owner": Ayşe's id — the owner is still Ali (201)**

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Authorization: Bearer ' -H 'Content-Type: application/json' -d '{"title":"Owner Test","author":"","year":2020,"owner":""}'

```

**15. A normal user deletes an author (403)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/ -H 'Authorization: Bearer '

```

**16. The administrator deletes an author who still has books (409)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/ -H 'Authorization: Bearer '

```

**17. The administrator deletes an author without books (204)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/ -H 'Authorization: Bearer '

```

**18. GET /api/stats for Ali (200)**

```
$ curl --include http://localhost:3000/api/stats -H 'Authorization: Bearer '

```

**19. GET /api/stats for Ayşe (200) — different numbers**

```
$ curl --include http://localhost:3000/api/stats -H 'Authorization: Bearer '

```

**20. Preflight for a request with an Authorization header (204)**

```
$ curl --include -X OPTIONS http://localhost:3000/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'

```

### mongosh (inside the container)

```
$ docker compose exec mongo mongosh readinglist --quiet --eval "db.users.findOne()"
{
  _id: ObjectId('6b1688f9e8c4eb864d1a675b'),
  email: 'ayse@example.com',
  passwordHash: '$2b$12$eRwLhNQ/kkJye0/eOo4RGug9wX5wsPDKskdbMMZx/FblAoNiBc2mS',
  role: 'user',
  createdAt: ISODate('2026-12-07T10:22:49.086Z'),
  updatedAt: ISODate('2026-12-07T10:22:49.086Z'),
  __v: 0
}

$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
{
  _id: ObjectId('6b1688f9e8c4eb864d1a6763'),
  owner: ObjectId('6b1688f9e8c4eb864d1a675a'),
  title: 'Dune Messiah',
  author: ObjectId('6b1688f9e8c4eb864d1a675d'),
  year: 1969,
  genre: 'fiction',
  read: false,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-12-07T10:22:49.095Z'),
  updatedAt: ISODate('2026-12-07T10:22:49.095Z'),
  __v: 0
}
```
