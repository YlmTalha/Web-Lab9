// middleware/auth.js — tokens, authentication (who are you?) and authorization (are you allowed?)
// (token'lar, kimlik doğrulama — kimsin? — ve yetkilendirme — buna iznin var mı?)
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

const ALGORITHM = 'HS256';

// Creates a signed token. The payload holds only the user id (sub) and the role: no e-mail, no hash.
// (İmzalı token üretir. İçinde sadece kullanıcı id'si (sub) ve rol var: e-posta yok, hash yok.)
export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h', // every token expires (her token'ın süresi dolar)
  });
}

// Sends a generic 401. WWW-Authenticate tells the client which scheme it must use (Bearer).
// (Genel bir 401 gönderir. WWW-Authenticate, istemciye hangi yöntemi kullanması gerektiğini söyler.)
function unauthorized(res, message = 'Authentication required') {
  res.set('WWW-Authenticate', 'Bearer');
  return res.status(401).json({ error: message });
}

// requireAuth: reads "Authorization: Bearer <token>", verifies it, loads the user, sets req.user.
// Client mistakes (no token, bad or expired token, deleted user) → 401.
// Anything else (for example the database is down) → next(err) → 500.
// (requireAuth: token'ı okur, doğrular, kullanıcıyı yükler, req.user'ı doldurur. İstemci hataları → 401;
//  diğer hatalar — örneğin veritabanı kapalı — next(err) ile 500'e gider.)
export async function requireAuth(req, res, next) {
  const header = req.get('Authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return unauthorized(res);

  let payload;
  try {
    // algorithms is pinned: a token signed with another algorithm (or "none") is rejected
    // (algoritma sabitlendi: başka bir algoritmayla — veya "none" ile — imzalanmış token reddedilir)
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: [ALGORITHM] });
  } catch (err) {
    // TokenExpiredError, JsonWebTokenError (bad signature, malformed), NotBeforeError
    if (err instanceof jwt.JsonWebTokenError) return unauthorized(res, 'Invalid or expired token');
    return next(err);
  }

  if (!mongoose.isObjectIdOrHexString(payload.sub)) return unauthorized(res, 'Invalid or expired token');
  try {
    const user = await User.findById(payload.sub);
    if (!user) return unauthorized(res, 'Invalid or expired token'); // the account was deleted (hesap silinmiş)
    req.user = user;
    next();
  } catch (err) {
    next(err); // a database error is not the client's fault → 500 (veritabanı hatası istemcinin suçu değil)
  }
}

// requireRole('admin') returns a middleware that allows only the given roles; runs after requireAuth.
// (requireRole('admin') sadece verilen rollere izin veren bir middleware döndürür; requireAuth'tan sonra çalışır.)
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Only ${roles.join(' or ')} accounts may do this` });
    }
    next();
  };
}
