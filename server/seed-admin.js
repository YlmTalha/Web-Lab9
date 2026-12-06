// seed-admin.js — creates (or replaces) the administrator from ADMIN_EMAIL and ADMIN_PASSWORD
// (ADMIN_EMAIL ve ADMIN_PASSWORD'den yöneticiyi oluşturur ya da günceller)
// Administrators are created only by this script, never through the API.
// (Yöneticiler sadece bu script ile oluşturulur, asla API üzerinden değil.)
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env.');
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
  console.error('ADMIN_PASSWORD must be at least 8 characters and at most 72 bytes.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  await User.init();
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  // upsert: update the account if the e-mail exists, otherwise create it; runValidators checks the e-mail format
  // (upsert: e-posta varsa günceller, yoksa oluşturur; runValidators e-posta formatını kontrol eder)
  const admin = await User.findOneAndUpdate(
    { email: ADMIN_EMAIL.trim().toLowerCase() },
    { passwordHash, role: 'admin' },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Administrator ready: ${admin.email}`);
} catch (err) {
  console.error('Could not create the administrator:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
