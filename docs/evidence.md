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

### mongosh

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
