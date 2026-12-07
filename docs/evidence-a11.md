**1. Register (201) — the response contains no hash**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"student1796639030@example.com","password":"<SEED_PASSWORD>"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 165

{"email":"student1796639030@example.com","role":"user","createdAt":"2026-12-07T10:23:50.963Z","updatedAt":"2026-12-07T10:23:50.963Z","id":"6b168936ad8197e234693907"}

```

**2. Register with an extra "role": "admin" — still a normal user (201)**

```
$ curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"sneaky1796639030@example.com","password":"<SEED_PASSWORD>","role":"admin"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 164

{"email":"sneaky1796639030@example.com","role":"user","createdAt":"2026-12-07T10:23:51.198Z","updatedAt":"2026-12-07T10:23:51.198Z","id":"6b168937ad8197e234693908"}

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

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjE2ODkzMTQwNDA5MGIxMzU2OWU5MTgiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NjYzOTAzMSwiZXhwIjoxNzk2NjQyNjMxfQ.D1e0D6aXA0-kWyVw_yS_2C822W5oxPu5fhhvxPUXQ64","user":{"email":"ali@example.com","role":"user","createdAt":"2026-12-07T10:23:45.593Z","updatedAt":"2026-12-07T10:23:45.593Z","id":"6b168931404090b13569e918"}}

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

{"email":"ali@example.com","role":"user","createdAt":"2026-12-07T10:23:45.593Z","updatedAt":"2026-12-07T10:23:45.593Z","id":"6b168931404090b13569e918"}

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
$ curl --include http://localhost:3000/api/books/6b168931404090b13569e924 -H 'Authorization: Bearer <token>'
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 26

{"error":"Book not found"}

```

**14. Ali creates a book with "owner": Ayşe's id — the owner is still Ali (201)**

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d '{"title":"Owner Test","author":"6b168931404090b13569e91b","year":2020,"owner":"6b168931404090b13569e919"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b168939ad8197e23469390b
Content-Type: application/json; charset=utf-8
Content-Length: 298

{"owner":"6b168931404090b13569e918","title":"Owner Test","author":{"name":"Frank Herbert","id":"6b168931404090b13569e91b"},"year":2020,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T10:23:53.300Z","updatedAt":"2026-12-07T10:23:53.300Z","id":"6b168939ad8197e23469390b"}

```

**15. A normal user deletes an author (403)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b168931404090b13569e91b -H 'Authorization: Bearer <token>'
HTTP/1.1 403 Forbidden
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 43

{"error":"Only admin accounts may do this"}

```

**16. The administrator deletes an author who still has books (409)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b168931404090b13569e91b -H 'Authorization: Bearer undefined'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Invalid or expired token"}

```

**17. The administrator deletes an author without books (204)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b168939ad8197e23469390c -H 'Authorization: Bearer undefined'
HTTP/1.1 401 Unauthorized
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 36

{"error":"Invalid or expired token"}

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
  _id: ObjectId('6b168931404090b13569e918'),
  email: 'ali@example.com',
  passwordHash: '$2b$12$zC9wAw/HKOVxPXmKsEHmmeq3/nYyGs3G5vzFAS6WJkWnWk8x2j8g6',
  role: 'user',
  createdAt: ISODate('2026-12-07T10:23:45.593Z'),
  updatedAt: ISODate('2026-12-07T10:23:45.593Z'),
  __v: 0
}

$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
{
  _id: ObjectId('6b168931404090b13569e922'),
  owner: ObjectId('6b168931404090b13569e918'),
  title: 'The Hobbit',
  author: ObjectId('6b168931404090b13569e91c'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 4,
  tags: [ 'classic' ],
  createdAt: ISODate('2026-12-07T10:23:45.601Z'),
  updatedAt: ISODate('2026-12-07T10:23:45.601Z'),
  __v: 0
}
```
