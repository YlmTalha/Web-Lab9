**1. Stats before any change (200)**

```
$ curl --include http://localhost:3000/api/stats

```

**2. List with three query parameters, X-Total-Count header (200)**

```
$ curl --include http://localhost:3000/api/books?genre=fantasy&sort=year&order=desc

```

**3. One book with the populated author (200)**

```
$ curl --include http://localhost:3000/api/books/

```

**4. Create a book (201 + Location)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"The Silmarillion","author":"","year":1977,"genre":"fantasy","tags":["Myth"," Elves "]}

```

**5. Invalid body with details (400)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"","author":"","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}

```

**6. Rating for a book that is not read (400)**

```
$ curl --include -X PATCH http://localhost:3000/api/books/ -H Content-Type: application/json -d {"rating":5}

```

**7. Malformed id (400)**

```
$ curl --include http://localhost:3000/api/books/123

```

**8. Well-formed id that does not exist (404)**

```
$ curl --include http://localhost:3000/api/books/64b000000000000000000000

```

**9. Author id that does not exist (400)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"Ghost Book","author":"64b000000000000000000000","year":2000}

```

**10. Duplicate book, title in a different case (409 from the unique index)**

```
$ curl --include -X POST http://localhost:3000/api/books -H Content-Type: application/json -d {"title":"DUNE","author":"","year":1965}

```

**11. Delete an author who still has books (409)**

```
$ curl --include -X DELETE http://localhost:3000/api/authors/

```

**12. PATCH: only read and rating change (200)**

```
$ curl --include -X PATCH http://localhost:3000/api/books/ -H Content-Type: application/json -d {"read":true,"rating":4}

```

**13. Stats after the changes (200)**

```
$ curl --include http://localhost:3000/api/stats

```

**14. Delete a book (204)**

```
$ curl --include -X DELETE http://localhost:3000/api/books/

```

**15. Same delete repeated (404)**

```
$ curl --include -X DELETE http://localhost:3000/api/books/

```

### mongosh

```
$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
{
  _id: ObjectId('6b0dd1a7c4d8efd928b27822'),
  title: 'The Fellowship of the Ring',
  author: ObjectId('6b0dd1a7c4d8efd928b2781b'),
  year: 1954,
  genre: 'fantasy',
  read: true,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-11-30T19:42:31.673Z'),
  updatedAt: ISODate('2026-11-30T19:42:31.673Z'),
  __v: 0
}

$ docker compose exec mongo mongosh readinglist --quiet --eval "db.authors.findOne()"
{
  _id: ObjectId('6b0dd1a7c4d8efd928b2781a'),
  name: 'Frank Herbert',
  born: 1920,
  createdAt: ISODate('2026-11-30T19:42:31.667Z'),
  updatedAt: ISODate('2026-11-30T19:42:31.667Z'),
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
