#!/usr/bin/env bash
# docs/curl-evidence.sh — runs the requests for the README evidence and writes docs/evidence.md
# Usage (server running, database seeded): bash docs/curl-evidence.sh
B=http://localhost:3000/api
OUT="$(dirname "$0")/evidence.md"
: > "$OUT"
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(eval('('+s+')'+process.argv[1])))" "$1"; }

run() { # run "<title>" curl-args...
  local title=$1; shift
  { echo "**$title**"; echo; echo '```'; echo "\$ curl --include $*"
    curl -s --include "$@" | tr -d '\r' | grep -v -E '^(Date|Connection|Keep-Alive|X-Powered-By|ETag|Vary):'
    echo; echo '```'; echo; } >> "$OUT"
}

TOLKIEN=$(curl -s "$B/authors" | json ".find(a=>a.name.startsWith('J.R.R')).id")
HERBERT=$(curl -s "$B/authors" | json ".find(a=>a.name==='Frank Herbert').id")
DUNE=$(curl -s "$B/books?q=dune&sort=year" | json "[0].id")
H='Content-Type: application/json'

run "1. Stats before any change (200)" "$B/stats"
run "2. List with three query parameters, X-Total-Count header (200)" "$B/books?genre=fantasy&sort=year&order=desc"
run "3. One book with the populated author (200)" "$B/books/$DUNE"
run "4. Create a book (201 + Location)" -X POST "$B/books" -H "$H" -d "{\"title\":\"The Silmarillion\",\"author\":\"$TOLKIEN\",\"year\":1977,\"genre\":\"fantasy\",\"tags\":[\"Myth\",\" Elves \"]}"
NEW=$(curl -s "$B/books?q=silmarillion" | json "[0].id")
run "5. Invalid body with details (400)" -X POST "$B/books" -H "$H" -d "{\"title\":\"\",\"author\":\"$TOLKIEN\",\"year\":3000,\"genre\":\"poetry\",\"tags\":[\"a\",\"b\",\"c\",\"d\",\"e\",\"f\"]}"
run "6. Rating for a book that is not read (400)" -X PATCH "$B/books/$NEW" -H "$H" -d '{"rating":5}'
run "7. Malformed id (400)" "$B/books/123"
run "8. Well-formed id that does not exist (404)" "$B/books/64b000000000000000000000"
run "9. Author id that does not exist (400)" -X POST "$B/books" -H "$H" -d '{"title":"Ghost Book","author":"64b000000000000000000000","year":2000}'
run "10. Duplicate book, title in a different case (409 from the unique index)" -X POST "$B/books" -H "$H" -d "{\"title\":\"DUNE\",\"author\":\"$HERBERT\",\"year\":1965}"
run "11. Delete an author who still has books (409)" -X DELETE "$B/authors/$HERBERT"
run "12. PATCH: only read and rating change (200)" -X PATCH "$B/books/$NEW" -H "$H" -d '{"read":true,"rating":4}'
run "13. Stats after the changes (200)" "$B/stats"
run "14. Delete a book (204)" -X DELETE "$B/books/$NEW"
run "15. Same delete repeated (404)" -X DELETE "$B/books/$NEW"

{ echo '### mongosh'; echo; echo '```'
  echo '$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"'
  docker compose exec -T mongo mongosh readinglist --quiet --eval 'db.books.findOne()'
  echo; echo '$ docker compose exec mongo mongosh readinglist --quiet --eval "db.authors.findOne()"'
  docker compose exec -T mongo mongosh readinglist --quiet --eval 'db.authors.findOne()'
  echo; echo '$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.getIndexes()"'
  docker compose exec -T mongo mongosh readinglist --quiet --eval 'db.books.getIndexes()'
  echo '```'; } >> "$OUT"
echo "Written $OUT"
