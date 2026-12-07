#!/usr/bin/env bash
# docs/a11-evidence.sh — runs the Assignment 11 evidence requests and writes docs/evidence-a11.md
# (Assignment 11 kanıt isteklerini çalıştırır ve docs/evidence-a11.md dosyasına yazar)
# Usage: server running and freshly seeded (npm run seed), then from the repository root:
#   bash docs/a11-evidence.sh
cd "$(dirname "$0")/.." || exit 1
B=http://localhost:3000/api
OUT=docs/evidence-a11.md
ENV=server/.env
getenv() { grep -E "^$1=" "$ENV" | tail -1 | cut -d= -f2-; }
SEED_PASSWORD=$(getenv SEED_PASSWORD)
ADMIN_EMAIL=$(getenv ADMIN_EMAIL)
ADMIN_PASSWORD=$(getenv ADMIN_PASSWORD)
J='Content-Type: application/json'
# reads one value from JSON on stdin, e.g. json ".token" (stdin'deki JSON'dan bir değer okur)
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(eval('('+s+')'+process.argv[1]))}catch{console.log('')}})" "$1"; }
mask() { sed -e "s/$SEED_PASSWORD/<SEED_PASSWORD>/g" -e "s/$ADMIN_PASSWORD/<ADMIN_PASSWORD>/g" -E -e 's/(Bearer )[A-Za-z0-9._-]{20,}/\1<token>/g'; }
# Stop early when the API is not reachable (API'ye ulaşılamıyorsa baştan dur)
if [ "$(curl -s -o /dev/null -w '%{http_code}' "$B/me")" = "000" ]; then
  echo "The API at $B is not reachable. Start it first: cd server && npm run dev"
  exit 1
fi
if [ -z "$SEED_PASSWORD" ] || [ -z "$ADMIN_PASSWORD" ]; then
  echo "SEED_PASSWORD and ADMIN_PASSWORD must be set in server/.env"
  exit 1
fi
: > "$OUT"

# run "<title>" curl-args...  — passwords and tokens are masked in the printed command
# (şifreler ve token'lar yazdırılan komutta gizlenir)
run() {
  local title=$1; shift
  { echo "**$title**"; echo; echo '```'
    printf '$ curl --include'; for a in "$@"; do case "$a" in *[\ \"\{\&\?]*) printf " '%s'" "$a";; *) printf ' %s' "$a";; esac; done | mask; echo
    curl -s --include "$@" | tr -d '\r' | grep -v -E '^(Date|Connection|Keep-Alive|X-Powered-By|ETag|Vary):' | mask
    echo; echo '```'; echo; } >> "$OUT"
}
login() { curl -s -X POST "$B/auth/login" -H "$J" -d "{\"email\":\"$1\",\"password\":\"$2\"}" | json ".token"; }

NEW="student$(date +%s)@example.com"
run "1. Register (201) — the response contains no hash" -X POST "$B/auth/register" -H "$J" -d "{\"email\":\"$NEW\",\"password\":\"$SEED_PASSWORD\"}"
run "2. Register with an extra \"role\": \"admin\" — still a normal user (201)" -X POST "$B/auth/register" -H "$J" -d "{\"email\":\"sneaky$(date +%s)@example.com\",\"password\":\"$SEED_PASSWORD\",\"role\":\"admin\"}"
run "3. Duplicate e-mail (409, from the unique index)" -X POST "$B/auth/register" -H "$J" -d "{\"email\":\"ALI@example.com\",\"password\":\"$SEED_PASSWORD\"}"
run "4. Invalid e-mail (400)" -X POST "$B/auth/register" -H "$J" -d "{\"email\":\"not-an-email\",\"password\":\"$SEED_PASSWORD\"}"
run "5. Too-short password (400)" -X POST "$B/auth/register" -H "$J" -d '{"email":"short@example.com","password":"123"}'
run "6. Login (200)" -X POST "$B/auth/login" -H "$J" -d "{\"email\":\"ali@example.com\",\"password\":\"$SEED_PASSWORD\"}"
run "7. Wrong password (401)" -X POST "$B/auth/login" -H "$J" -d '{"email":"ali@example.com","password":"wrong-password"}'
run "8. Unknown e-mail (401) — looks exactly like 7" -X POST "$B/auth/login" -H "$J" -d '{"email":"nobody@example.com","password":"wrong-password"}'

ALI=$(login ali@example.com "$SEED_PASSWORD")
AYSE=$(login ayse@example.com "$SEED_PASSWORD")
ADMIN=$(login "$ADMIN_EMAIL" "$ADMIN_PASSWORD")
AYSE_ID=$(curl -s "$B/me" -H "Authorization: Bearer $AYSE" | json ".id")

run "9. GET /api/me with a token (200)" "$B/me" -H "Authorization: Bearer $ALI"
run "10. GET /api/me without a token (401)" "$B/me"

# Tampered: the payload is changed to role "admin" but the old signature is kept
# (Değiştirilmiş: payload rolü "admin" yapıldı ama eski imza korundu)
TAMPERED=$(node -e '
const [h,p,s]=process.argv[1].split(".");
const payload=JSON.parse(Buffer.from(p,"base64url"));
payload.role="admin";
console.log([h,Buffer.from(JSON.stringify(payload)).toString("base64url"),s].join("."));' "$ALI")
run "11. Tampered token — role changed to admin, signature unchanged (401)" "$B/me" -H "Authorization: Bearer $TAMPERED"

# Expired: signed with the real secret but with an "exp" one minute in the past
# (Süresi dolmuş: gerçek anahtarla imzalandı ama "exp" bir dakika önce)
EXPIRED=$(cd server && node --env-file=.env -e '
import("jsonwebtoken").then(({default: jwt}) => {
  const p = JSON.parse(Buffer.from(process.argv[1].split(".")[1], "base64url"));
  console.log(jwt.sign({ sub: p.sub, role: p.role, exp: Math.floor(Date.now()/1000) - 60 }, process.env.JWT_SECRET, { algorithm: "HS256" }));
});' "$ALI")
run "12. Expired token (401)" "$B/me" -H "Authorization: Bearer $EXPIRED"

AYSE_BOOK=$(curl -s "$B/books" -H "Authorization: Bearer $AYSE" | json "[0].id")
run "13. Ali asks for one of Ayşe's books (404, same as a missing book)" "$B/books/$AYSE_BOOK" -H "Authorization: Bearer $ALI"

AUTHOR=$(curl -s "$B/authors" -H "Authorization: Bearer $ALI" | json "[0].id")
run "14. Ali creates a book with \"owner\": Ayşe's id — the owner is still Ali (201)" -X POST "$B/books" -H "Authorization: Bearer $ALI" -H "$J" -d "{\"title\":\"Owner Test\",\"author\":\"$AUTHOR\",\"year\":2020,\"owner\":\"$AYSE_ID\"}"

run "15. A normal user deletes an author (403)" -X DELETE "$B/authors/$AUTHOR" -H "Authorization: Bearer $ALI"
run "16. The administrator deletes an author who still has books (409)" -X DELETE "$B/authors/$AUTHOR" -H "Authorization: Bearer $ADMIN"
TMP_AUTHOR=$(curl -s -X POST "$B/authors" -H "Authorization: Bearer $ALI" -H "$J" -d "{\"name\":\"Temporary Author $(date +%s)\"}" | json ".id")
run "17. The administrator deletes an author without books (204)" -X DELETE "$B/authors/$TMP_AUTHOR" -H "Authorization: Bearer $ADMIN"

run "18. GET /api/stats for Ali (200)" "$B/stats" -H "Authorization: Bearer $ALI"
run "19. GET /api/stats for Ayşe (200) — different numbers" "$B/stats" -H "Authorization: Bearer $AYSE"

run "20. Preflight for a request with an Authorization header (204)" -X OPTIONS "$B/books" -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: GET" -H "Access-Control-Request-Headers: authorization"

{ echo '### mongosh (inside the container)'; echo; echo '```'
  echo '$ docker compose exec mongo mongosh readinglist --quiet --eval "db.users.findOne()"'
  docker compose exec -T mongo mongosh readinglist --quiet --eval 'db.users.findOne()'
  echo; echo '$ docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"'
  docker compose exec -T mongo mongosh readinglist --quiet --eval 'db.books.findOne()'
  echo '```'; } >> "$OUT"
echo "Written $OUT ($(grep -c '^HTTP/1.1' "$OUT") responses)"
